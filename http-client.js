// http-client.js — PUT + SSE transport for Nee2P.
//
// Exposes window.Nee2PWS with the same shape as the WebSocket client adapter,
// so nee2p-app.jsx doesn't care which transport it uses. Works through any HTTP
// proxy / CDN that doesn't pass the WebSocket Upgrade header.
//
// Protocol:
//   PUT   {basePath}r/slot-salts, then /r/claim with Argon2id credentials
//   PUT   {basePath}r/send   {token, type, ...payload}
//   GET   {basePath}r/stream?v=2  (bearer token in the Authorization header)
(function (g) {
  function createClient({ room, password, handlers = {} }) {
    const basePath = location.pathname.replace(/[^/]*$/, '');
    const origin = location.origin;
    const queue = [];                  // queued sends until we have a token
    let token = null;
    let stopped = false;
    let claimSent = false;
    let resume = null; // open tab only, discarded on leave


    function handlerName(type) {
      return 'on' + type.split('-').map(p => p ? p[0].toUpperCase() + p.slice(1) : '').join('');
    }

    function dispatch(m) {
      if (stopped || !m || typeof m.type !== 'string') return;
      const fn = handlers[handlerName(m.type)];
      if (typeof fn === 'function') fn(m);
      else if (handlers.onAny) handlers.onAny(m);
    }

    // fetch with hard timeout so a stuck network request can never deadlock
    // the serial send chain. AbortController cancels at the OS level.
    async function fetchWithTimeout(url, opts, timeoutMs) {
      const ctrl = new AbortController();
      const t = setTimeout(() => { try { ctrl.abort(); } catch {} }, timeoutMs);
      try {
        return await fetch(url, { ...opts, signal: ctrl.signal });
      } finally {
        clearTimeout(t);
      }
    }

    // Blob transfers are the one API call that pushes/pulls large bodies over
    // flaky mobile links. A single dropped packet mid-PUT used to fail the
    // whole attachment ("upload starts but the file never arrives") because
    // there was no retry: one network hiccup → TypeError/502 → give up.
    // Retry ONLY transient failures: network errors (fetch rejects / abort on
    // timeout) and 502/503/504 from the proxy layer. NEVER retry logical
    // rejections (413 too-large, 401 bad-token, 400) — those fail deterministically.
    // Body must be re-usable across attempts, so callers pass a Uint8Array
    // (fetch doesn't consume it) rather than a stream.
    async function fetchBlobWithRetry(url, opts, timeoutMs, attempts = 3) {
      let lastErr = null;
      for (let i = 0; i < attempts; i++) {
        try {
          const r = await fetchWithTimeout(url, opts, timeoutMs);
          if (r.status === 502 || r.status === 503 || r.status === 504) {
            lastErr = new Error('http-' + r.status);
            if (i < attempts - 1) { await new Promise(res => setTimeout(res, 1000 * (i + 1))); continue; }
            return r; // last attempt: let the caller surface the error
          }
          return r;
        } catch (e) {
          lastErr = e; // TypeError (network) or AbortError (timeout) — transient
          if (i < attempts - 1) { await new Promise(res => setTimeout(res, 1000 * (i + 1))); continue; }
          throw e;
        }
      }
      throw lastErr || new Error('retry-exhausted');
    }

    async function post(path, body) {
      try {
        const r = await fetchWithTimeout(origin + basePath + 'r/' + path, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          // 'same-origin' (not 'omit') so that tunnel-service bypass cookies
          // (e.g. pinggy's PinggyFreeValidationCookie) are sent with every
          // API request.  All our requests are same-origin by construction, so
          // this never leaks credentials to a third-party host.
          credentials: 'same-origin',
          cache: 'no-store',
        }, 12000);
        if (!r.ok) {
          let err;
          try { err = await r.json(); } catch { err = { ok: false }; }
          return { ...err, ok: false, status: r.status };
        }
        return await r.json();
      } catch (e) {
        return { ok: false, reason: e?.name === 'AbortError' ? 'timeout' : 'network' };
      }
    }

    // Batch outgoing payloads inside an 80ms window into one PUT request.
    // Yandex CDN throttles burst PUTs aggressively (3 in parallel → next 7
    // get TCP-reset), so coalescing 10 quick messages into a single round-
    // trip is dramatically faster than even a serial chain.
    const BATCH_WINDOW_MS = 80;
    const pendingItems = [];
    const cancelled = new Set();
    let batchTimer = null;
    let batchInFlight = false;

    function flushBatch() {
      batchTimer = null;
      if (stopped || batchInFlight || pendingItems.length === 0) return;
      // Keep bursts (including replay receipts) below the HTTP body cap.
      const items = pendingItems.splice(0, 8);
      batchInFlight = true;
      const body = items.length === 1
        ? { token, ...items[0] }
        : { token, items };
      const messages = items.filter(item => item.type === 'msg');
      const receipts = items.filter(item => item.type === 'receipt');
      // Only retry messages with stable IDs and idempotent receipts.
      // Replaying a whole batch would repeat toggles and handshake effects.
      async function deliver() {
        let out = await post('send', body);
        if (stopped || (!messages.length && !receipts.length)) return;
        if (!out?.ok && (!out?.status || [502, 503, 504].includes(out.status))) {
          await sleep(500);
          if (stopped) return;
          const retry = messages.filter(m => !cancelled.has(m.id)).concat(receipts);
          if (!retry.length) return;
          out = await post('send', { token, items: retry });
        }
        if (stopped) return;
        const stored = new Set(out?.ok ? (out.ids || [out.id]) : []);
        for (const { id } of messages) {
          if (cancelled.delete(id)) continue;
          const reason = out?.errors?.find(e => e.id === id)?.reason || out?.reason;
          dispatch(stored.has(id) ? { type: 'msg-stored', id }
            : { type: 'send-error', id, of: 'msg', reason: reason || 'unconfirmed' });
        }
      }
      deliver()
        .catch(() => messages.forEach(({id}) => dispatch({ type: 'send-error', of: 'msg', id })))
        .finally(() => {
          batchInFlight = false;
          if (pendingItems.length) scheduleFlush(0);
        });
    }
    function scheduleFlush(delay) {
      if (batchTimer) return;
      batchTimer = setTimeout(flushBatch, delay);
    }
    function enqueueSend(obj) {
      pendingItems.push(obj);
      // schedule flush — but if a batch is already in-flight, the .finally
      // above will trigger a follow-up immediately when it lands.
      if (!batchInFlight) scheduleFlush(BATCH_WINDOW_MS);
    }

    async function send(obj) {
      if (stopped) return;
      if (obj.type === 'delete') {
        cancelled.add(obj.id);
        if (cancelled.size > 512) cancelled.delete(cancelled.values().next().value);
      }
      // The first thing sent is always `claim` — that's how we get a token.
      if (obj.type === 'claim') {
        if (claimSent) return;
        claimSent = true;
        // No account names. Each slot has its own random salt, including
        // empty slots so this endpoint never discloses occupancy or group size.
        const challenge = await post('slot-salts', {room});
        if (stopped) return;
        const salts = challenge?.salts;
        const fail = reason => dispatch({type:'claim-result', ok:false, reason});
        if (!challenge?.ok || !Array.isArray(salts) || ![1,8].includes(salts.length)) {
          return fail(challenge?.reason || 'login-version');
        }
        const hashes = [];
        try {
          for (const salt of salts) {
            if (stopped) return;
            hashes.push(await g.Nee2PCrypto.loginHash(password, salt, 'nee2p.login.v2:' + room));
          }
        } catch { return fail('argon-required'); }
        if (stopped) return;
        password = null;
        const payload = { room, login:{salt:salts[0], hashes}, recovery:true };
        if (obj.ttlMs)     payload.ttlMs     = obj.ttlMs;
        // groupMax MUST ride along: the server defaults missing groupMax to 2,
        // so dropping it here silently turned every "4/6/8-slot" creation into
        // a 2-slot room (joiners then saw "2/2 all slots taken"). ttlMs was
        // whitelisted but groupMax was forgotten when this payload was built.
        if (obj.groupMax)  payload.groupMax  = obj.groupMax;
        if (obj.pubKey)    payload.pubKey    = obj.pubKey;
        if (obj.kemPubKey) payload.kemPubKey = obj.kemPubKey;
        const out = await post('claim', payload);
        if (stopped) return;
        if (!out || !out.ok) {
          dispatch({ type: 'claim-result', ok: false, reason: out?.reason || 'failed' });
          return;
        }
        token = out.sessionToken;
        if (out.recovery) {
          const slot = out.slot === 'A' ? 0 : out.slot === 'B' ? 1 : out.slot;
          const {login, ...fields} = payload;
          resume = { ...fields, passwordHash:hashes[slot], resume:true, createdAt:out.createdAt };
        }
        dispatch({
          type: 'room-state', exists: true,
          createdAt: out.createdAt, expiresAt: out.expiresAt, ttlMs: out.ttlMs,
          slots: out.slots, paired: out.paired,
          groupMax: out.groupMax,
        });
        // claim-result must carry its own `type` — dispatch() early-returns
        // anything without a string `.type`, so the rest-spread without the
        // explicit field silently dropped the handler call (bug exposed when
        // we destructured out token/batch and lost the `type` Cygnus injects).
        const { sessionToken: _t, batch: _b, ...rest } = out;
        dispatch({ type: 'claim-result', ...rest });
        if (out.paired && out.pairedAt) dispatch({ type: 'paired', pairedAt: out.pairedAt });
        // IMPORTANT ordering: deliver peer-pubkey BEFORE the history batch so
        // the app already has the session key when it starts decrypting. The
        // app awaits the peer-pubkey handler before processing onMsgBatch.
        if (!out.peers?.length && (out.peerPubKey || out.peerKemPubKey)) {
          dispatch({
            type: 'peer-pubkey',
            peer: out.slot === 'A' ? 'B' : 'A',
            pubKey: out.peerPubKey || null,
            kemPubKey: out.peerKemPubKey || null,
            epoch: typeof out.epoch === 'number' ? out.epoch : 0,
          });
        }
        if (out.batch && out.batch.length) dispatch({ type: 'msg-batch', items: out.batch });
        handlers.onOpen && handlers.onOpen();
        streamLoop();
        while (queue.length) enqueueSend(queue.shift());
        // Web Push is optional. Never delay the stream for service worker
        // readiness, a permission prompt or a push provider.
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          g.Nee2PPush?.enable(token, basePath).catch(() => {});
        }
        return;
      }
      if (!token) { queue.push(obj); return; }
      enqueueSend(obj);
    }

    // Fetch the SSE stream with a bearer header. Native EventSource would
    // require a session token in a URL that proxies may record.
    let activeStream = null;
    let immediate = false;
    function reconnect() {
      if (stopped || !token) return;
      clearTimeout(reconnectTimer);
      if (activeStream) {
        immediate = true;
        activeStream.abort();
      } else {
        streamLoop();
      }
    }
    let reconnectTimer = null;
    let lastConnStatus = null;
    let lostTimer = null;
    function emitConnStatus(state) {
      if (state === lastConnStatus) return;
      lastConnStatus = state;
      try { handlers.onConnectionStatus && handlers.onConnectionStatus(state); } catch {}
    }
    async function streamLoop() {
      if (stopped || !token || activeStream) return;
      const ctrl = new AbortController();
      activeStream = ctrl;
      let watchdog;
      // The relay sends a heartbeat every 20s. A half-open mobile connection
      // may stall indefinitely without reaching fetch's error handler.
      function armWatchdog() {
        clearTimeout(watchdog);
        watchdog = setTimeout(() => ctrl.abort(), 55000);
      }
      armWatchdog();
      try {
        const response = await fetch(origin + basePath + (resume ? 'r/stream?v=2' : 'r/stream?v=1'), {
          signal: ctrl.signal, credentials: 'same-origin', cache: 'no-store',
          headers: { Accept: 'text/event-stream', Authorization: 'Bearer ' + token },
        });
        if (stopped) return;
        if (response.status === 401) {
          if (resume) {
            const renewed = await post('claim', resume);
            if (stopped) return;
            if (renewed.ok && renewed.sessionToken) {
              token = renewed.sessionToken;
              immediate = true;
              return;
            }
            if (renewed.reason === 'session-replaced') {
              dispatch({type:'session-replaced'});
              close();
              return;
            }
            if (renewed.reason !== 'resume-unavailable') return;
          }
          dispatch({ type: 'room-expired' });
          close();
          return;
        }
        if (!response.ok || !response.headers.get('content-type')?.startsWith('text/event-stream')) {
          throw new Error('stream-unavailable');
        }
        let synced = false;
        function markSynced() {
          synced = true;
          clearTimeout(lostTimer);
          lostTimer = null;
          emitConnStatus('live');
        }
        if (!resume) markSynced();
        // Our relay emits exactly one data line per JSON event. Preserve
        // partial lines and split UTF-8 sequences across arbitrary chunks.
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let rest = '';
        while (!stopped) {
          const {value, done} = await reader.read();
          if (done || stopped) break;
          if (synced) armWatchdog();
          const lines = (rest + decoder.decode(value, {stream:true})).split('\n');
          rest = lines.pop();
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            try {
              const event = JSON.parse(line.slice(5));
              if (event.type === 'synced') markSynced();
              else dispatch(event);
            } catch {}
          }
        }
      } catch {
        // Network errors, aborted reads and a closed stream all reconnect.
      } finally {
        clearTimeout(watchdog);
        ctrl.abort();
        activeStream = null;
        if (!stopped) {
          if (!lostTimer) {
            emitConnStatus('reconnecting');
            lostTimer = setTimeout(() => emitConnStatus('lost'), 5000);
          }
          reconnectTimer = setTimeout(streamLoop, immediate ? 0 : 1500);
          immediate = false;
        }
      }
    }

    function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

    function close() {
      if (stopped) return;
      stopped = true;
      password = null;
      resume = null;
      window.removeEventListener('pagehide', unloadHandler);
      window.removeEventListener('pageshow', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', visibility);
      navigator.connection?.removeEventListener?.('change', networkChange);
      clearTimeout(batchTimer);
      clearTimeout(lostTimer);
      pendingItems.length = queue.length = 0;
      cancelled.clear();
      clearTimeout(reconnectTimer);
      activeStream?.abort();
      if (token) {
        // fire-and-forget leave so the relay marks us offline immediately.
        // sendBeacon would use POST, which Yandex CDN drops — fetch PUT works.
        // Token in body kept for back-compat; header is the new path (FIX 9).
        try {
          fetch(origin + basePath + 'r/send', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer ' + token,
            },
            body: JSON.stringify({ token, type: 'leave' }),
            keepalive: true,
          }).catch(() => {});
        } catch {}
      }
      handlers.onClose && handlers.onClose();
    }

    // Restore the stream in-place on wake. A BFCache navigation suspends
    // the tab rather than leaving the room.
    let hiddenAt = 0;
    const unloadHandler = event => { if (!event.persisted) close(); };
    const wake = event => {
      if (event.type !== 'pageshow' || event.persisted) reconnect();
    };
    const offline = () => {
      emitConnStatus('reconnecting');
      activeStream?.abort();
    };
    const visibility = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 2000) reconnect();
    };
    let network = navigator.connection?.type;
    function networkChange() {
      if (network === navigator.connection?.type) return;
      network = navigator.connection?.type;
      reconnect();
    }
    window.addEventListener('pagehide', unloadHandler);
    window.addEventListener('pageshow', wake);
    window.addEventListener('online', wake);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', visibility);
    navigator.connection?.addEventListener?.('change', networkChange);

    // HTTP has no "connect" handshake — but the caller (nee2p-app.jsx) waits for
    // onOpen before sending the initial `claim`. Defer to a macrotask (not a
    // microtask): nee2p-app assigns `wsRef.current = handle` in a .then() that
    // resolves AFTER the async Nee2PTransport.open() promise settles — a later
    // microtask than this callback. A Promise.resolve().then() here fired while
    // wsRef.current was still null, so onOpen's `wsRef.current && send(claim)`
    // short-circuited and the claim was never sent (HTTP-only pairing hung on
    // "creating…" forever). setTimeout(…,0) runs after all pending microtasks,
    // by which time the handle is assigned.
    setTimeout(() => {
      if (!stopped && handlers.onConnect) handlers.onConnect();
      if (!stopped && handlers.onOpen) handlers.onOpen();
    }, 0);

    // ── Encrypted blob upload / download ────────────────────
    //
    // Bypasses the 80ms batching queue (different shape, different cap, and we
    // want one request). Allow more time for large uploads.
    // Blob endpoints accept bearer authentication. Keep tokens out of URLs.
    async function uploadBlob(bytes, mime) {
      if (!token) throw new Error('not-claimed');
      const body = bytes instanceof Uint8Array ? bytes
        : (bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : new Uint8Array(bytes));
      const u = origin + basePath + 'r/blob';
      const r = await fetchBlobWithRetry(u, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/octet-stream',
          'Authorization': 'Bearer ' + token,
        },
        body,
        credentials: 'same-origin',
        cache: 'no-store',
      }, Math.max(60000, Math.ceil(body.length / 262144) * 1000));
      if (!r.ok) {
        let err;
        try { err = await r.json(); } catch { err = { ok: false, reason: 'http-' + r.status }; }
        throw new Error(err && err.reason ? err.reason : ('http-' + r.status));
      }
      return r.json();
    }

    async function downloadBlob(blobId) {
      if (!token) throw new Error('not-claimed');
      const u = origin + basePath + 'r/blob/' + encodeURIComponent(blobId);
      const r = await fetchBlobWithRetry(u, {
        method: 'GET',
        headers: { 'Authorization': 'Bearer ' + token },
        credentials: 'same-origin',
        cache: 'no-store',
      }, 60000);
      if (!r.ok) throw new Error('http-' + r.status);
      return r.arrayBuffer();
    }

    return {
      send,
      close, reconnect,
      isOpen: () => !!token && !stopped,
      enablePush: () => !stopped && token && g.Nee2PPush?.enable(token, basePath),
      uploadBlob,
      downloadBlob,
    };
  }

  g.Nee2PWS = { createClient };

  // Standalone peek — read-only probe asking the relay whether a room exists
  // and how many of its slots are currently online. Used by the Join screen to
  // surface "1/2 online · истекает через X" before the user finishes entering
  // their password. No claim, no session token, no side effects on the room.
  async function peekRoom(hash) {
    if (!/^[a-f0-9]{32}$/i.test(String(hash || ''))) return { ok: false, reason: 'bad-room' };
    const basePath = location.pathname.replace(/[^/]*$/, '');
    const origin = location.origin;
    const ctrl = new AbortController();
    const t = setTimeout(() => { try { ctrl.abort(); } catch {} }, 6000);
    try {
      const r = await fetch(origin + basePath + 'r/peek', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room: String(hash).toLowerCase() }),
        credentials: 'same-origin',
        cache: 'no-store',
        signal: ctrl.signal,
      });
      if (!r.ok) return { ok: false, reason: 'http-' + r.status };
      return await r.json();
    } catch (e) {
      return { ok: false, reason: e?.name === 'AbortError' ? 'timeout' : 'network' };
    } finally {
      clearTimeout(t);
    }
  }
  g.Nee2PPeek = { peekRoom };
})(typeof window !== 'undefined' ? window : globalThis);
