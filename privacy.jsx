// In-tab privacy controls. A screen lock deters casual access, not someone
// who controls this browser profile, its scripts or the operating system.
(function (g) {
  const Context = React.createContext(null);
  const prefKey = 'nee2p_privacy_v1', pinKey = 'nee2p_lock_v1', wipeKey = 'nee2p_wipe';
  const defaults = {typing:true, read:true, cover:true, idle:300};
  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; }
    catch { return fallback; }
  }
  const settings = () => ({...defaults,...load(prefKey,{})});
  const salt = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join('');
  const pinHash = (pin,s) => g.Nee2PCrypto.loginHash(pin,s,'nee2p.screen-lock.v1');
  const usePrivacy = () => React.useContext(Context);
  const tr = key => g.Nee2Pi18n.t('privacy.' + key);

  // Only inspect the public service-worker cache for this deployment.
  // A separate, trusted verifier compares the export with the signed ZIP.
  async function exportCache() {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration?.active) throw Error();
    const scope = registration.scope;
    const names = (await caches.keys()).filter(key =>
      key.startsWith('nee2p:'+scope+':') && key.endsWith('-'+g.NEE2P_VERSION));
    if (names.length !== 1) throw Error();
    const cache = await caches.open(names[0]);
    const files = new Map();
    for (const request of await cache.keys()) {
      const name = request.url.slice(scope.length);
      if (!request.url.startsWith(scope) || !/^[\w./-]*$/.test(name) || files.has(name)) throw Error();
      const response = await cache.match(request);
      if (!response?.ok) throw Error();
      const bytes = await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
      files.set(name,Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join(''));
    }
    if (!files.has('') || files.get('') !== files.get('index.html')) throw Error();
    files.delete('');
    const lines = [...files.keys()].sort().map(name=>files.get(name)+'  '+name+'\n');
    const url = URL.createObjectURL(new Blob(lines,{type:'text/plain'}));
    const link = document.createElement('a');
    link.download = 'nee2p-'+g.NEE2P_VERSION+'-cache.txt';
    link.href = url;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }

  function Root({children}) {
    g.Nee2Pi18n.useLang();
    const [prefs, setPrefs] = React.useState(settings);
    const [pin, setPin] = React.useState(() => load(pinKey,null));
    const [locked, setLocked] = React.useState(!!pin);
    const [started, setStarted] = React.useState(!pin);
    const [open, setOpen] = React.useState(false);
    const [wiping, setWiping] = React.useState(false);
    const [failed, setFailed] = React.useState(false);
    const last = React.useRef(Date.now());
    const lock = () => { setOpen(false); setLocked(true); };
    const edit = change => {
      const next = {...prefs,...change};
      localStorage.setItem(prefKey, JSON.stringify(next));
      setPrefs(next);
      last.current = Date.now();
    };
    React.useEffect(() => {
      const onStorage = event => {
        if (event.key === prefKey) setPrefs(settings());
        if (event.key === pinKey) {
          const record = load(pinKey,null);
          setPin(record);
          setOpen(false);
          if (record) setLocked(true);
          else { setStarted(true); setLocked(false); }
        }
        if (event.key === wipeKey && event.newValue) {
          setWiping(true);
          g.Nee2PPersist.disable().finally(()=>location.replace(location.pathname));
        }
      };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage',onStorage);
    }, []);
    React.useLayoutEffect(() => {
      const body = document.body;
      const cover = () => body.classList.toggle('privacy-cover',prefs.cover && (document.hidden || !document.hasFocus()));
      const check = () => {
        if (pin && !locked && Date.now() - last.current >= prefs.idle * 1000) { lock(); return true; }
        return false;
      };
      const wake = () => { check(); cover(); };
      const activity = e => {
        if (check()) { e.preventDefault(); e.stopPropagation(); }
        else last.current = Date.now();
      };
      if (!prefs.cover) body.classList.remove('privacy-cover');
      const timer = pin && !locked ? setInterval(check,1000) : null;
      for (const key of ['keydown','pointerdown','wheel','touchstart']) window.addEventListener(key,activity,true);
      for (const key of ['pageshow','focus','blur']) window.addEventListener(key,wake);
      document.addEventListener('visibilitychange',wake);
      return () => {
        clearInterval(timer);
        for (const key of ['keydown','pointerdown','wheel','touchstart']) window.removeEventListener(key,activity,true);
        for (const key of ['pageshow','focus','blur']) window.removeEventListener(key,wake);
        document.removeEventListener('visibilitychange',wake);
      };
    }, [prefs,pin,locked]);
    async function wipe() {
      if (!confirm(tr('wipeConfirm'))) return;
      setWiping(true); setFailed(false);
      try {
        localStorage.setItem(wipeKey,crypto.randomUUID());
        const ok = await g.Nee2PPersist.disable();
        if (!ok) throw Error('storage unavailable');
        for (const key of [pinKey,prefKey,'nee2p_lang','nee2p_admin_key',wipeKey]) localStorage.removeItem(key);
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            (await reg.getNotifications?.() || []).forEach(n=>n.close());
            const sub = await reg.pushManager?.getSubscription();
            if (sub) await sub.unsubscribe();
          }
        }
        location.replace(location.pathname);
      } catch { setFailed(true); }
    }
    const privacy = {prefs,locked,open,show:()=>setOpen(true)};
    return <Context.Provider value={privacy}>
      {!wiping && started && <div className="private-surface" inert={locked || open ? '' : undefined}>{children}</div>}
      {wiping ? <div className="privacy-layer"><div className="privacy-sheet">
        {failed ? <><p>{tr('wipeFailed')}</p><button onClick={wipe}>{tr('wipe')}</button></> : tr('wiping')}
      </div></div> : (locked || open) && <Panel key={locked ? 'locked':'options'} {...{pin,prefs,locked,edit,lock,wipe}}
        close={()=>setOpen(false)}
        unlock={()=>{ last.current=Date.now();setStarted(true);setLocked(false); }}
        savePin={record=>{
          if (record) localStorage.setItem(pinKey,JSON.stringify(record));
          else localStorage.removeItem(pinKey);
          setPin(record);last.current=Date.now();
        }}/>}
    </Context.Provider>;
  }

  function Panel({pin, prefs, locked, edit, lock, wipe, close, unlock, savePin}) {
    const [mode,setMode] = React.useState(locked ? 'unlock' : '');
    const [error,setError] = React.useState('');
    const [busy,setBusy] = React.useState(false);
    const dialog = React.useRef(null);
    React.useLayoutEffect(()=>{
      dialog.current.showModal();
      return ()=>dialog.current?.close();
    },[]);
    const change = value => { try {edit(value);} catch {setError(tr('storeError'));} };
    async function submit(e) {
      e.preventDefault();
      if (busy) return;
      const data = new FormData(e.currentTarget);
      const value = data.get('pin');
      if (mode==='set' && value!==data.get('repeat')) return setError(tr('mismatch'));
      if (mode!=='set' && Date.now() < (pin.wait || 0)) return setError(tr('wait'));
      e.currentTarget.reset();
      setBusy(true);setError('');
      try {
        const s = mode==='set' ? salt() : pin.salt;
        const hash = await pinHash(value,s);
        const current = load(pinKey,null);
        if (current?.hash !== pin?.hash) return setError(tr('storeError'));
        if (mode==='set') savePin({salt:s,hash});
        else if (hash !== pin.hash) {
          const failures = (current.failures || 0)+1;
          savePin({...current, failures, wait:Date.now()+(failures>=5?30000:0)});
          return setError(tr(failures>=5?'wait':'incorrect'));
        } else if (mode==='remove') savePin(null);
        else {
          if (pin.failures) savePin({salt:s,hash});
          unlock();
        }
        setMode('');
      } catch { setError(tr('storeError')); }
      finally { setBusy(false); }
    }
    return <dialog ref={dialog} className="privacy-sheet" aria-label={tr(locked?'locked':'title')}
      onCancel={e=>{e.preventDefault();if(!locked && !busy)close();}}>
      <header><h2>{tr(locked?'locked':'title')}</h2>
        {!locked && <button disabled={busy} aria-label={tr('close')} onClick={close}>×</button>}
      </header>
      {!mode ? <>
        <p>{tr('device')}</p>
        {['read','typing','cover'].map(key=><label className="privacy-row" key={key}>
          <span>{tr(key)}</span><input type="checkbox" checked={prefs[key]} onChange={e=>change({[key]:e.target.checked})}/>
        </label>)}
        <p>{tr('receipts')}</p>
        {pin && <label className="privacy-row">{tr('idle')}
          <select value={prefs.idle} onChange={e=>change({idle:Number(e.target.value)})}>
            {[30,60,300,900].map(n=><option value={n} key={n}>{n<60?'30 '+tr('sec'):n/60+' '+tr('min')}</option>)}
          </select>
        </label>}
        {pin && <button className="privacy-main" onClick={lock}>{tr('lock')}</button>}
        <button onClick={()=>setMode(pin?'remove':'set')}>{tr(pin?'remove':'set')}</button>
        <p>{tr('scope')}</p>
        <button onClick={async()=>{
          setError(''); setBusy(true);
          try { await exportCache(); } catch { setError(tr('noCache')); } finally { setBusy(false); }
        }} disabled={busy}>{tr('export')}</button>
        <p>{tr('cacheHint')}</p>
      </> : <form onSubmit={submit}>
        <p>{tr(mode==='set'?'newPin':'enter')}</p>
        <input autoFocus type="password" name="pin" aria-label="PIN" inputMode="numeric" required
          placeholder="PIN" pattern="[0-9]{6,12}" maxLength={12} autoComplete="off"/>
        {mode==='set' && <input type="password" name="repeat" aria-label={tr('repeat')}
          required inputMode="numeric" pattern="[0-9]{6,12}" maxLength={12} placeholder={tr('repeat')} autoComplete="off"/>}
        <button className="privacy-main" disabled={busy}>{tr(mode)}</button>
        {!locked && <button type="button" disabled={busy} onClick={()=>{setMode('');setError('');}}>{tr('back')}</button>}
      </form>}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="privacy-wipe" onClick={wipe}>{tr('wipe')}</button>
    </dialog>;
  }

  function Open({icon=false}) {
    const privacy = usePrivacy();
    return <button className="privacy-open" aria-label={tr('title')} title={tr('title')} onClick={privacy.show}>
      {icon ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>
      </svg> : tr('title')}
    </button>;
  }

  // The QR carries only the public fingerprint. Scanning is local and
  // never treats decoded data as a link, command or room invitation.
  function Verify({fp, verified, onVerify}) {
    const [result,setResult] = React.useState('');
    const payload = 'nee2p:fp:1:' + fp.hex;
    const qr = React.useRef(null);
    React.useEffect(()=>{
      const code = g.qrcode(0,'M');
      code.addData(payload);
      code.make();
      qr.current.src = code.createDataURL(5,20);
    },[payload]);
    async function scan(e) {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      let image;
      try {
        if (file.size > 16*1024*1024 || !['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error();
        image = await createImageBitmap(file);
        const scale = Math.min(1,1440/Math.max(image.width,image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width*scale);
        canvas.height = Math.round(image.height*scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
        const match = g.jsQR(pixels.data,canvas.width,canvas.height);
        if (!match) throw Error();
        if (match.data !== payload) { onVerify(false);setResult('wrongQr');return; }
        onVerify(true);setResult('');
      } catch { setResult('badQr'); }
      finally { image?.close(); }
    }
    return <section className="verify-fp">
      <img ref={qr} alt={tr('qr')} width="186" height="186"/>
      <p>{tr('compare')}</p>
      {verified && <strong>{tr('verified')}</strong>}
      <label>{tr('scan')}<input type="file" accept="image/png,image/jpeg,image/webp" capture="environment" onChange={scan}/></label>
      <button onClick={()=>{onVerify(!verified);setResult('');}}>{tr(verified?'undo':'words')}</button>
      {result && <p role="alert">{tr(result)}</p>}
    </section>;
  }
  g.NeePrivacy = { Root, Open, Verify, usePrivacy };
})(window);
