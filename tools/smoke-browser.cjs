/* Локальные проверки Nee2P. Запуск и ограничения описаны в README.md. */
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { randomUUID } = require('node:crypto');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const repo = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const checks = [];
let browser, base, relay, home;

function check(id, ok, details) {
  checks.push(Boolean(ok));
  console.log(ok ? 'PASS' : 'FAIL', id, JSON.stringify(details));
}

async function start() {
  fs.accessSync(path.join(repo, 'server.js'));
  const socket = net.createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  base = 'http://127.0.0.1:' + port + '/';
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'nee2p-qa-'));
  relay = spawn(process.execPath, ['server.js'], {
    cwd: repo, env: { HOME: home, HOST: '127.0.0.1', PORT: String(port), PATH: process.env.PATH },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Не удалось запустить локальный сервер')), 8000);
    relay.stdout.on('data', data => {
      if (data.toString().includes('running at http://127.0.0.1:' + port)) {
        clearTimeout(timer);
        resolve();
      }
    });
    relay.once('exit', () => { clearTimeout(timer); reject(Error('Сервер завершил работу')); });
  });
  browser = await chromium.launch({ channel: 'chrome', headless: true });
}

async function stopRelay() {
  if (relay && relay.exitCode === null && !relay.killed) {
    const done = once(relay, 'exit');
    relay.kill();
    await done;
  }
}

async function open({ slowDictionary = false, prompt = false, offline = false } = {}) {
  const ctx = await browser.newContext({
    locale: 'ru-RU', serviceWorkers: offline ? 'allow' : 'block',
    viewport: { width: 1280, height: 900 }
  });
  await ctx.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  await ctx.routeWebSocket(/^wss?:/, ws => ws.close());
  const p = await ctx.newPage();
  p.setDefaultTimeout(16000);
  // Все сторонние WebSocket и ICE-серверы записываются без подключения к ним.
  await p.addInitScript(wait => {
    localStorage.setItem('nee2p_lang', 'ru');
    window.probes = [];
    const Socket = WebSocket;
    window.WebSocket = class extends Socket {
      constructor(url, ...args) {
        if (new URL(url, location.href).host !== location.host) {
          window.probes.push(url);
          throw Error('External connection blocked by QA');
        }
        super(url, ...args);
      }
    };
    const Peer = RTCPeerConnection;
    window.RTCPeerConnection = class extends Peer {
      constructor(opts = {}) {
        for (const server of opts.iceServers || []) window.probes.push(server.urls);
        super({ ...opts, iceServers: [] });
      }
    };
    Object.defineProperty(Notification, 'permission', { get: () => wait ? 'default' : 'denied' });
    if (wait) Notification.requestPermission = () => new Promise(resolve => {
      window.dismissPrompt = () => resolve('denied');
    });
  }, prompt);
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  // Изолируем гонку при старте от остальных проверок.
  if (slowDictionary) {
    await p.route('**/i18n.js*', async r => { await sleep(3000); await r.continue() });
  } else {
    await p.route('**/*.jsx*', async r => { await sleep(450); await r.continue() });
  }
  await p.goto(base);
  const welcome = p.getByText('FastNote', { exact: true });
  if (slowDictionary) {
    await welcome.waitFor({ timeout: 4000 }).catch(() => {});
    check('01. Запуск с задержкой словаря', await welcome.isVisible(), errors);
  } else {
    await welcome.waitFor();
    if (errors.length) throw Error('Ошибка запуска: ' + errors[0]);
  }
  return p;
}

const click = (p, text) => p.getByText(text, { exact: true }).last().click();
const visible = (p, text) => p.getByText(text, { exact: true }).isVisible();
const arrived = (p, text) => p.getByText(text, { exact: true }).waitFor({ timeout: 3500 }).then(() => true, () => false);
const close = (...pages) => Promise.all(pages.map(p => p.context().close()));

async function create(p, phrase, { group = 2, remember = false } = {}) {
  await click(p, 'Создать сессию');
  await p.locator('input').fill(phrase);
  await click(p, 'Далее');
  if (group !== 2) await click(p, String(group));
  await click(p, 'Далее');
  if (remember) await p.locator('input[type=checkbox]').check();
  await p.getByPlaceholder('придумай').fill('QA-user-1');
  await click(p, 'Создать сессию');
  await p.locator('[data-screen=chat]').waitFor();
}
async function join(p, phrase, slot) {
  await click(p, 'Подключиться к сессии');
  await p.locator('textarea').fill(phrase);
  await click(p, 'Найти сессию');
  await p.getByPlaceholder('твой секрет').fill('QA-user-' + slot);
  await click(p, 'Подключиться');
  await p.locator('[data-screen=chat]').waitFor();
}
async function send(p, text) {
  const input = p.getByPlaceholder('Сообщение…');
  await input.fill(text);
  await input.press('Enter');
}

async function chat() {
  const phrase = randomUUID();
  const a = await open(), b = await open();
  await create(a, phrase);
  const early = [];
  a.on('request', req => {
    if (!req.url().endsWith('/r/send')) return;
    const data = req.postDataJSON();
    if ((data.items || [data]).some(m => m.type === 'msg')) early.push(true);
  });
  await send(a, 'before-join');
  await sleep(450);
  const sentTooSoon = early.length > 0;
  await join(b, phrase, 2);
  await sleep(1200);
  await send(a, 'after-join');
  if (!await arrived(b, 'after-join')) throw Error('Не прошла контрольная доставка A → B');
  check('02. Обещанная доставка при первом входе', !sentTooSoon && await visible(b, 'before-join'),
    { before: await visible(b, 'before-join'), after: true });
  let attempts = 0;
  await a.route('**/r/send', route => {
    const body = route.request().postDataJSON();
    if ((body.items || [body]).some(item => item.type === 'msg') && ++attempts === 1)
      return route.fulfill({status: 503, json: {ok: false, reason: 'network'}});
    return route.continue();
  });
  await send(a, 'temporary-503');
  await sleep(900);
  await send(a, 'next-message');
  if (!await arrived(b, 'next-message')) throw Error('Нет контрольной доставки после 503');
  const recovered = await arrived(b, 'temporary-503');
  const warning = await a.getByText(/не отправлено|не удалось отправить|повторить отправку/i).count();
  check('03. Повтор или видимая ошибка после 503', recovered || warning > 0,
    { attempts, recovered, warning, local: await visible(a, 'temporary-503') });
  await close(a);
  const a2 = await open();
  await join(a2, phrase, 1);
  await sleep(1300);
  await send(a2, 'creator-back');
  await sleep(650);
  await send(b, 'reply-to-creator');
  const reverse = await arrived(a2, 'reply-to-creator');
  const forward = await arrived(b, 'creator-back');
  check('04. Доставка после повторного входа создателя', forward && reverse, {forward, reverse});
  await close(b);
  const b2 = await open();
  await join(b2, phrase, 2);
  await send(b2, 'second-back');
  await send(a2, 'to-second');
  check('04b. Повторный вход второго участника',
    await arrived(a2, 'second-back') && await arrived(b2, 'to-second'), {});
  let lost = 0;
  await a2.route('**/r/send', async r => {
    const data = r.request().postDataJSON();
    if ((data.items || [data]).some(m => m.type === 'msg') && ++lost === 1) {
      await r.fetch();
      return r.abort();
    }
    return r.continue();
  });
  await send(a2, 'lost-response');
  const received = await arrived(b2, 'lost-response');
  await sleep(1200);
  const count = await b2.getByText('lost-response',{exact:true}).count();
  check('04c. Потеря ответа после приёма сервером', received && lost === 2 && count === 1, {lost,count});
  await a2.unroute('**/r/send');
  await a2.route('**/r/send', r => r.fulfill({status:503,json:{ok:false}}));
  await send(a2, 'manual-retry');
  const retry = a2.locator('.retry-send');
  await retry.waitFor();
  await a2.unroute('**/r/send');
  await retry.click();
  check('04d. Ручной повтор после двух ошибок', await arrived(b2, 'manual-retry'), {});
  const name = 'sample.txt', content = Buffer.from('attachment-' + randomUUID());
  let protectedBytes = false;
  a2.on('request', req => {
    if (req.method() === 'PUT' && req.url().includes('/r/blob')) {
      const buf = req.postDataBuffer();
      protectedBytes = !!buf && buf.length === content.length + 16 && !buf.includes(content) && !new URL(req.url()).search && req.headers()['content-type']==='application/octet-stream';
    }
  });
  await a2.locator('input[type=file]').setInputFiles({name, mimeType:'text/plain', buffer:content});
  const file = b2.waitForEvent('download');
  await click(b2,name);
  const path = await (await file).path();
  check('04e. Передача файла и проверка байтов',protectedBytes && fs.readFileSync(path).equals(content),{protectedBytes});
  b2.once('dialog', d => d.accept());
  await b2.locator('.chat-toolbar button[aria-label="Назад"]').click();
  await a2.getByText('Не в сети',{exact:true}).waitFor();
  await send(a2, 'after-explicit-exit');
  await a2.getByText(/Ждёт подключения/).first().waitFor();
  await join(b2,phrase,2);
  check('04f. Текст после выхода ждёт новых ключей',await arrived(b2,'after-explicit-exit'),{});
  await close(a2,b2);
  const c = await open({prompt:true});
  let streams = 0, privateAuth = true;
  await c.route('**/r/stream*', route => {
    const request = route.request();
    privateAuth &&= !new URL(request.url()).searchParams.has('token')
      && request.headers().authorization?.startsWith('Bearer ');
    if (++streams === 1) return route.fulfill({status:503, body:''});
    return route.continue();
  });
  await create(c, randomUUID());
  await sleep(1200);
  const before = streams;
  const requested = await c.evaluate(() => !!window.dismissPrompt);
  await c.evaluate(() => window.dismissPrompt?.());
  await sleep(900);
  check('05. Приём событий без ответа на запрос уведомлений', before > 0 && !requested, {before, after:streams, requested});
  check('05b. Переподключение SSE без токена в URL', streams >= 2 && privateAuth, {streams,privateAuth});
  await close(c);
}

async function put(p, text, code, unit, value) {
  await click(p, 'FastNote');
  await click(p, 'Создать заметку');
  if (unit) {
    await p.getByText(/Через X минут/).click();
    await p.locator('input[type=number]').fill(String(value));
    await click(p, unit);
  }
  const field = p.getByPlaceholder('XXXX-XXXX-XXXX');
  if (code) await field.fill(code);
  const actualCode = await field.inputValue();
  await p.locator('textarea').fill(text);
  const result = p.waitForResponse('**/r/note/put');
  await click(p, 'Создать');
  const response = await result;
  const data = await response.json();
  if (data.ok) await click(p, 'Готово');
  return {code: actualCode, status: response.status(), ok: data.ok, minutes: Math.round((data.expiresAt - Date.now()) / 60000)};
}

async function notes() {
  const a = await open(), b = await open();
  const sent = await put(a, 'single-read');
  await click(b, 'FastNote');
  await click(b, 'Открыть заметку');
  await b.locator('input').fill(sent.code);
  await click(b, 'Открыть');
  if (!await arrived(b, 'single-read')) throw Error('Не удалось прочитать контрольную записку');
  await click(b, 'Готово');
  await click(b, 'FastNote');
  await click(a, 'FastNote');
  const textAgain = await visible(b, 'single-read'), codeAgain = await visible(a, sent.code);
  check('06. Очистка FastNote при закрытии', !textAgain && !codeAgain, {textAgain,codeAgain});
  await close(a,b);
  const c = await open(), d = await open();
  const half = await put(c, 'half-hour', null, 'мин', 30);
  const hour = await put(d, 'one-hour', null, 'час', 1);
  check('07. Срок заметок в минутах', half.minutes === 30 && hour.minutes === 60,
    {expected: [30,60], actual:[half.minutes,hour.minutes]});
  const e = await open();
  const second = await put(e, 'replacement', half.code);
  check('08. Конфликт с действующим кодом', half.ok && !second.ok && second.status === 409, {first:half.status,second:second.status});
  await close(c,d,e);
}

async function additional() {
  const p = await open();
  await p.setViewportSize({width:320,height:568});
  await sleep(2000);
  const probes = await p.evaluate(() => window.probes);
  check('09. Главная в режиме Relay без внешних проб', !probes.length, probes);
  await p.mouse.move(160, 320);
  await p.mouse.wheel(0, 800);
  await sleep(400);
  const bottom = await p.getByText('Что нового',{exact:true}).evaluate(el => Math.round(el.getBoundingClientRect().bottom));
  check('10. Доступ к нижним ссылкам при высоте 568 px', bottom <= 568, {bottom});

  await close(p);
  await keyRequests();
  await direct();

  // Последняя проверка останавливает только созданный этим скриптом процесс.
  const q = await open({offline:true});
  await q.waitForFunction(() => !!navigator.serviceWorker.controller);
  await sleep(800);
  await q.getByRole('button',{name:'Приватность',exact:true}).click();
  const manifest = q.waitForEvent('download');
  await click(q,'Скачать контрольные суммы');
  const content = fs.readFileSync(await (await manifest).path(),'utf8');
  const paths = [...fs.readFileSync(path.join(repo,'sw.js'),'utf8').matchAll(/^\s*'\.\/([^']+)',/gm)].map(m=>m[1]);
  const expected = paths.sort().map(file=>require('node:crypto').createHash('sha256')
    .update(fs.readFileSync(path.join(repo,file))).digest('hex')+'  '+file+'\n').join('');
  check('11b. Контрольные суммы установленного клиента',content===expected && paths.length>25,{files:paths.length});
  const missing = [];
  q.on('requestfailed', r => missing.push(new URL(r.url()).pathname));
  await stopRelay();
  await q.addInitScript(() => {
    const real = Date.now;
    Date.now = () => real() + 3600000;
  });
  await q.reload({waitUntil:'domcontentloaded'});
  check('12. Офлайн-запуск после первой установки', await arrived(q, 'FastNote'), missing);
  await close(q);
}

// Cut the response after the relay has written the message but before
// the browser parser sees it. A fresh GET must recover this exact gap.
async function recovery() {
  const [a,b] = await Promise.all([open(),open()]);
  const phrase = randomUUID();
  let attempts = 0, resumed = 0;
  const ready = p => p.locator('.link-state[data-state="ready"]').waitFor({timeout:12000});
  const receipt = (text, state) => a.locator('.nee2p-cluster-row').filter({hasText:text})
    .locator('.message-receipt[data-status="' + state + '"]');
  await a.route('**/r/send', route => {
    const data = route.request().postDataJSON();
    if ((data.items || [data]).some(item => item.type === 'kem-ct') && ++attempts === 1) {
      return route.fulfill({status:503, json:{ok:false}});
    }
    return route.continue();
  });
  b.on('request', req => {
    if (req.url().endsWith('/r/claim') && req.postDataJSON()?.resume) resumed++;
  });
  await b.evaluate(() => {
    const original = window.fetch;
    window.streams = window.drops = 0;
    window.fetch = async (...args) => {
      const response = await original(...args);
      if (!String(args[0]).includes('/r/stream') || !response.ok) return response;
      window.streams++;
      const reader = response.body.getReader();
      return new Response(new ReadableStream({
        async pull(ctrl) {
          const {value, done} = await reader.read();
          if (done) return ctrl.close();
          if (window.cutNext && new TextDecoder().decode(value).includes('"type":"msg"')) {
            window.cutNext = false;
            window.drops++;
            ctrl.error(new Error('simulated loss'));
            await reader.cancel().catch(() => {});
            return;
          }
          ctrl.enqueue(value);
        },
        cancel() { return reader.cancel(); }
      }), {headers:response.headers});
    };
  });
  await create(a, phrase);
  await join(b, phrase, 2);
  const before = await a.locator('.link-state').getAttribute('data-state');
  await send(a, 'queued-from-a');
  await send(b, 'queued-from-b');
  await Promise.all([ready(a),ready(b)]);
  check('06a. Потеря первого запроса обмена ключами', before !== 'ready' && attempts >= 2 &&
    await arrived(a,'queued-from-b') && await arrived(b,'queued-from-a'), {before, attempts});

  await b.evaluate(() => {window.cutNext = true;});
  await send(a, 'stream-gap');
  await b.waitForFunction(() => window.drops === 1 && window.streams >= 2);
  await Promise.all([ready(a),ready(b)]);
  const recovered = await arrived(b,'stream-gap');
  await send(b, 'back-after-gap');
  check('06b. Пропущенное сообщение после обрыва', recovered && await arrived(a,'back-after-gap'), {recovered});

  // Keep the tab hidden while receiving. The receipt must advance only
  // after the message is visible and never cover another message's ID.
  await b.evaluate(() => Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'}));
  await send(a, 'still-hidden');
  await receipt('still-hidden','delivered').waitFor();
  await b.evaluate(() => {
    delete document.visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await receipt('still-hidden','read').waitFor();
  check('06c. Доставка и прочтение разделены', await visible(b,'still-hidden'), {});

  // Emulate an expired HTTP session while the room, tab and keys survive.
  // End just this local token while its replacement stream is opening.
  const input = b.locator('.composer-input');
  await input.fill('draft-after-wake');
  await b.route('**/r/stream*', async route => {
    const token = route.request().headers().authorization.slice(7);
    await b.request.put(base + 'r/send', {data:{token,type:'leave'}});
    return route.continue();
  }, {times:1});
  await b.locator('.restore-link').click();
  await b.waitForFunction(() => window.streams >= 3);
  await Promise.all([ready(a),ready(b)]);
  const kept = await input.inputValue() === 'draft-after-wake';
  await input.press('Enter');
  check('06d. Ручное восстановление после истечения токена', kept && resumed === 1 &&
    await arrived(a,'draft-after-wake'), {kept,resumed});

  for (let i = 0; i < 2; i++) {
    const count = await b.evaluate(() => window.streams);
    await b.evaluate(() => window.dispatchEvent(new Event('online')));
    await b.waitForFunction(n => window.streams > n, count);
    await Promise.all([ready(a),ready(b)]);
  }
  await send(a,'after-wakes');
  const ok = await arrived(b,'after-wakes');
  const copies = await b.getByText('stream-gap',{exact:true}).count();
  check('06e. Повторные подключения без дублей', ok && copies === 1,{copies});
  await a.getByRole('button',{name:'Авто-удаление',exact:true}).click();
  await click(a,'10с');
  await send(a,'burn-once');
  await receipt('burn-once','read').waitFor();
  await b.getByText('burn-once',{exact:true}).waitFor({state:'detached',timeout:15000});
  const streams = await b.evaluate(() => window.streams);
  await b.locator('.restore-link').click();
  await b.waitForFunction(n => window.streams > n,streams);
  await Promise.all([ready(a),ready(b)]);
  await send(b,'after-burn');
  check('06f. Удалённый текст не возвращается', await arrived(a,'after-burn') &&
    !await visible(a,'burn-once') && !await visible(b,'burn-once'), {});
  await close(a,b);
}

async function groups() {
  const a = await open(), b = await open(), c = await open();
  const phrase = randomUUID();
  await create(a,phrase,{group:3});
  await join(b,phrase,2);
  await send(a,'private-history');
  if (!await arrived(b,'private-history')) throw Error('Нет сообщения до входа третьего участника');
  await join(c,phrase,3);
  await send(c,'from-c');
  const fromC = await arrived(a,'from-c') && await arrived(b,'from-c');
  await send(a,'to-group');
  const toGroup = await arrived(b,'to-group') && await arrived(c,'to-group');
  const history = await visible(c,'private-history');
  check('08b. Новые сообщения группы и граница истории', fromC && toGroup && !history, {fromC,toGroup,history});
  await close(a,b,c);
}

async function keyFailure() {
  const a = await open();
  let claimed = false;
  a.on('request',r => { if (r.url().endsWith('/r/claim')) claimed = true; });
  await a.evaluate(() => { Nee2PCrypto.generateKemKeypair = async () => {throw Error('unavailable')}; });
  await click(a,'Создать сессию');
  await a.locator('input').fill(randomUUID());
  await click(a,'Далее');
  await click(a,'Далее');
  await a.getByPlaceholder('придумай').fill('QA-user-1');
  await click(a,'Создать сессию');
  const warning = await arrived(a,await a.evaluate(()=>Nee2Pi18n.t('flow.crypto_required')));
  check('08d. Отказ при недоступности ML-KEM',warning && !claimed, {warning,claimed});
  await close(a);
  const b = await open();
  let sent = false;
  b.on('request',r => { if (r.url().endsWith('/r/claim')) sent = true; });
  await b.evaluate(() => { window.argon2 = undefined; });
  await click(b,'Создать сессию');
  await b.locator('input').fill(randomUUID());
  await click(b,'Далее');
  await click(b,'Далее');
  await b.getByPlaceholder('придумай').fill('QA-user-1');
  await click(b,'Создать сессию');
  const notice = await arrived(b,await b.evaluate(()=>Nee2Pi18n.t('flow.argon_required')));
  check('08d2. Нет входа без Argon2id',notice && !sent,{notice,sent});
  await close(b);
}

async function saved() {
  const a = await open();
  const phrase = randomUUID();
  await create(a,phrase,{remember:true});
  await a.waitForFunction(async () => (await Nee2PPersist.listRooms()).length === 1);
  const safe = await a.evaluate(async () => {
    const [r] = await Nee2PPersist.listRooms();
    const db = await new Promise(resolve => { const req = indexedDB.open('hush.persist'); req.onsuccess=()=>resolve(req.result) });
    const raw = await new Promise(resolve => { const req = db.transaction('sessions').objectStore('sessions').get(r.roomId); req.onsuccess=()=>resolve(req.result) });
    const fresh = r.expiresAt > Date.now() && !!raw.phrase.ct && !!raw.password.ct && !('sessionKey' in raw);
    const write = db.transaction('sessions','readwrite');
    write.objectStore('sessions').put({...raw,sessionKey:'obsolete-test-field'});
    await new Promise(resolve=>{write.oncomplete=resolve});
    await Nee2PPersist.listRooms();
    const cleaned = await new Promise(resolve => { const req = db.transaction('sessions').objectStore('sessions').get(r.roomId); req.onsuccess=()=>resolve(req.result) });
    db.close();
    return fresh && !('sessionKey' in cleaned) && cleaned.phrase.ct === raw.phrase.ct;
  });
  await a.reload();
  await a.locator('[data-screen=chat]').waitFor();
  check('08c. Запоминание входа без ключа переписки',safe,{});
  await close(a);
}

// Replace the public rendezvous only. Each browser context still runs the
// app, native WebRTC, the Direct handshake and the inner sender-key protocol.
async function direct() {
  const pages=[await open(),await open()];
  const secret=randomUUID();
  let requests=0;
  for (const [i,p] of pages.entries()) {
    p.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/r/')) requests++});
    p.on('dialog',d=>d.accept());
    await p.exposeFunction('forward',async(packet,kind)=>{
      await pages[1-i].evaluate(([m,k])=>{
        if(window.swarm?.hash===m.hash && !window.swarm.done) window.swarm[k](m);
      },[packet,kind]).catch(()=>{});
    });
    await p.evaluate(()=>{
      window.TrackerRendezvous.TrackerSwarm=class {
        constructor({peerId,infoHash}) {
          this.peer=String.fromCharCode(...peerId);
          this.hash=String.fromCharCode(...infoHash);
          window.swarm=this;
        }
        start(){}
        stop(){this.done=true}
        announceOffer(id,sdp){
          window.forward({fromPeerId:this.peer,offerId:String.fromCharCode(...id),sdp,hash:this.hash},'onOffer');
        }
        sendAnswer(via,peer,id,sdp){
          window.forward({fromPeerId:this.peer,offerId:id,sdp,hash:this.hash},'onAnswer');
          return true;
        }
      };
    });
    await p.locator('button[aria-label="РЕЛЕЙ"]').click();
    await p.getByText('Выбрать',{exact:true}).first().click();
    await click(p,i===0?'Создать сессию':'Подключиться к сессии');
    await p.locator('.direct-form input').fill(secret);
  }
  await Promise.all(pages.map(p=>click(p,'Подключиться')));
  await Promise.all(pages.map(p=>p.locator('[data-screen=chat]').waitFor({timeout:25000})));
  await send(pages[0],'msg-a');
  const a=await arrived(pages[1],'msg-a');
  await send(pages[1],'msg-b');
  const b=await arrived(pages[0],'msg-b');
  check('11. Direct в обе стороны без API релея',a && b && !requests,{a,b,requests});
  await close(...pages);
}

async function keyRequests() {
  const WebSocket = require('ws');
  const room = randomUUID().replace(/-/g,'');
  const socket = new WebSocket(base.replace('http:', 'ws:') + 'ws?room=' + room);
  const response = type => new Promise((resolve,reject)=>{
    const timer = setTimeout(() => reject(new Error('No WS ' + type)), 5000);
    const handler = data => {
      const m = JSON.parse(data);
      if (m.type !== type) return;
      clearTimeout(timer);
      socket.off('message',handler);
      resolve(m);
    };
    socket.on('message',handler);
  });
  const put = async (endpoint,body) => (await fetch(base+'r/'+endpoint,{
    method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)
  })).json();
  try {
    await once(socket,'open');
    const claimed = response('claim-result');
    socket.send(JSON.stringify({type:'claim',passwordHash:'a'.repeat(64)}));
    if (!(await claimed).ok) throw Error('WS claim');
    const {sessionToken:token} = await put('claim',{room,passwordHash:'b'.repeat(64)});
    const inbound = response('key-req');
    await put('send',{token,type:'key-req'});
    const fromHttp = (await inbound).from === 'B';
    socket.send(JSON.stringify({type:'key-req'}));
    let fromWs = false;
    for(let i=0;i<2 && !fromWs;i++) {
      const r = await fetch(base+'r/poll',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
      fromWs = (await r.json()).events.some(m=>m.type==='key-req' && m.from==='A');
    }
    check('10b. Запрос ключа через HTTP и WebSocket',fromWs && fromHttp,{fromWs,fromHttp});
  } finally {socket.close()}
}

async function privacy() {
  const a = await open(), b = await open(), phrase = randomUUID();
  const settings = p => p.getByRole('button',{name:'Приватность',exact:true}).click();
  const security = p => p.locator('button[aria-label="Безопасность сессии"]').click();
  const dismiss = p => p.locator('button[aria-label="Закрыть"]').last().click();
  const ready = p => p.locator('.link-state[data-state="ready"]').waitFor();
  const pin = async (p, value) => {
    await p.locator('[name=pin]').fill(value);
    await click(p,'Разблокировать');
  };
  await a.bringToFront();
  await a.setViewportSize({width:320,height:568});
  await settings(a);
  const panel = a.locator('.privacy-sheet');
  const fits = await panel.evaluate(el=>el.scrollWidth<=el.clientWidth && el.offsetWidth<=innerWidth);
  await a.locator('.privacy-row input').nth(0).uncheck();
  await a.locator('.privacy-row input').nth(1).uncheck();
  await click(a,'Установить PIN');
  await a.locator('[name=pin]').fill('379184');
  await a.locator('[name=repeat]').fill('379184');
  await click(a,'Установить PIN');
  await click(a,'Заблокировать сейчас');
  await pin(a,'000000');
  const wrong = await arrived(a,'Неверный PIN.');
  await pin(a,'379184');
  await panel.waitFor({state:'hidden'});
  await a.evaluate(()=>{
    const now = Date.now;
    Date.now = () => now()+301000;
    window.dispatchEvent(new Event('focus'));
    Date.now = now;
  });
  await a.getByText('Nee2P заблокирован',{exact:true}).waitFor();
  await pin(a,'379184');
  await panel.waitFor({state:'hidden'});
  check('08e. PIN, автоблокировка и настройки на 320 px',fits && wrong,{fits,wrong});
  await a.setViewportSize({width:1280,height:900});
  const claims = [];
  let activity = 0, delivered = 0;
  for (const p of [a,b]) p.on('request',req=>{
    if (req.url().endsWith('/r/claim')) {
      const data = req.postDataJSON();
      claims.push(!req.postData().includes('QA-user-') && !data.passwordHash && data.login?.hashes.length);
    }
    if (p===a && req.url().endsWith('/r/send')) {
      const data = req.postDataJSON();
      for (const msg of data.items || [data]) {
        if (msg.type==='typing' || (msg.type==='receipt' && msg.read)) activity++;
        if (msg.type==='receipt' && !msg.read) delivered++;
      }
    }
  });
  await create(a,phrase,{remember:true});
  await join(b,phrase,2);
  await Promise.all([a,b].map(ready));
  await send(b,'received-privately');
  await a.getByText('received-privately',{exact:true}).waitFor();
  await send(a,'private-response');
  await b.getByText('private-response',{exact:true}).waitFor();
  await sleep(500);
  check('08f. Вход с солью и отключение статусов',claims[0]===1 && claims[1]===8 && !activity && delivered>0,{claims,activity,delivered});
  await b.bringToFront();
  await b.getByRole('button',{name:'Авто-удаление',exact:true}).click();
  await click(b,'10с');
  await send(b,'expire-without-read');
  const ttlMessage = p => p.getByText('expire-without-read',{exact:true});
  await ttlMessage(a).waitFor();
  await b.locator('.nee2p-cluster-row').filter({hasText:'expire-without-read'})
    .locator('[data-status=delivered]').waitFor();
  await Promise.all([a,b].map(p=>ttlMessage(p).waitFor({state:'hidden'})));
  check('08f2. Таймер работает без отправки прочтения',activity===0,{activity});
  await security(b);
  const bytes = await b.locator('.verify-fp img').screenshot();
  await dismiss(b);
  await a.bringToFront();
  await security(a);
  await a.locator('.verify-fp input').setInputFiles({name:'fp.png',mimeType:'image/png',buffer:bytes});
  await a.locator('.verify-fp strong').waitFor();
  await dismiss(a);
  const c = await open();
  await join(c,phrase,2);
  await ready(c);
  await a.locator('.key-warning').waitFor();
  await security(a);
  check('08g. QR и сброс сверки при смене ключа',!(await a.locator('.verify-fp strong').count()),{});
  const before = claims.length;
  await a.reload();
  await a.getByText('Nee2P заблокирован',{exact:true}).waitFor();
  const guarded = claims.length===before && !(await a.locator('[data-screen=chat]').count());
  await pin(a,'379184');
  await ready(a);
  await a.waitForFunction(async () => (await Nee2PPersist.listRooms()).length === 1);
  await a.reload();
  await a.getByText('Nee2P заблокирован',{exact:true}).waitFor();
  a.once('dialog',d=>d.accept());
  await click(a,'Очистить данные Nee2P');
  await a.getByText('FastNote',{exact:true}).waitFor();
  const wiped = await a.evaluate(async () => !localStorage.getItem('nee2p_lock_v1') &&
    !localStorage.getItem('nee2p_privacy_v1') && !await Nee2PPersist.isEnabled() && !(await Nee2PPersist.listRooms()).length);
  check('08h. PIN до восстановления чата и очистка входа',guarded && wiped,{guarded,wiped});
  await close(a,b,c);
}

async function main() {
  try {
    await start();
    await close(await open({slowDictionary:true}));
    await chat();
    await recovery();
    await notes();
    await groups();
    await saved();
    await keyFailure();
    await privacy();
    await additional();
    console.log('Пройдено ' + checks.filter(Boolean).length + ' из ' + checks.length);
    process.exitCode = checks.every(Boolean) ? 0 : 1;
  } finally {
    await stopRelay();
    if (home) fs.rmSync(home, {recursive:true,force:true});
    if (browser?.isConnected()) {
      // On macOS a separate Chrome updater can keep the stderr pipe
      // open after the browser itself disconnects. Do not wait indefinitely
      // for that unrelated process to finish.
      let timer;
      try {
        await Promise.race([
          browser.close(),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('Chrome shutdown timed out')), 10000);
          }),
        ]);
      } catch (err) {
        if (browser.isConnected()) throw err;
      } finally { clearTimeout(timer); }
    }
  }
}
main().catch(e => { console.error(e); process.exitCode = 2; }).finally(() => {
  process.stdout.write('', () => process.exit(process.exitCode || 0));
});
