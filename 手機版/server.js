// 尾牙手機遊戲伺服器。不需要安裝任何套件：node server.js [--cloudflare 或 --ngrok] [--port 8090] [--no-open]
'use strict';
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { spawn, exec } = require('child_process');
const QRCode = require('./qr/index.js'), QRLevel = require('./qr/QRErrorCorrectLevel.js');

const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1] || true; };
const PORT = +(arg('port') || 8090);
const KEY = String(arg('key') || crypto.randomBytes(9).toString('hex'));   // 只有大螢幕知道，手機不能操控流程
const TEAMS = 8;             // 總共幾桌（最多 10）

/* ================= 想調難度，改這裡 ================= */
const STAGES = [
  { type: 'race', name: '木頭人', mult: 1, need: 170, green: [3, 5.5], red: [2, 3.5], warn: 0.8, fake: 0, grace: 420,
    rules: ['同一桌就是同一隊，分數全桌一樣', '綠燈狂點手機，算全桌平均，人多人少都公平', '紅燈誰碰手機，整桌倒退', '照名次給分，第一名 10 分'],
    try: { sec: 20, need: 110, green: [3, 4], red: [2.5, 3], warn: 0.9 } },      // 試玩：20 秒，不算分
  { type: 'blind', name: '心跳十秒', mult: 1, target: 10, show: 3,
    rules: ['時鐘跑 3 秒就消失', '自己在心裡數，覺得到 10 秒就按', '每人差幾秒，全桌平均，最準的桌第一名'],
    try: { target: 5, show: 2 } },                                             // 試玩：數 5 秒，不算分
  { type: 'race', name: '瘋狂木頭人', mult: 2, need: 170, green: [1.5, 3.5], red: [1.2, 2.8], warn: 0.45, fake: 0.4, grace: 320,
    rules: ['燈變得更快', '黃燈會騙人，閃了不一定變紅', '分數雙倍，最後翻盤機會'] }
];
const POINTS = [10, 8, 6, 5, 4, 3, 2, 1, 1, 1];      // 第一名到第十名的分數
const PENALTY = 24;          // 一個人違規，整桌倒退 24 ÷ 人數（%）
const MAX_LOSS = 12;           // 一次紅燈，整桌最多倒退幾 %
const MAX_TAPS = 14;         // 每支手機每秒最多算幾下
const RACE_LIMIT = 75;       // 一場最多幾秒
/* ==================================================== */

const file = n => fs.readFileSync(path.join(__dirname, n));
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const html = n => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(file(n)); };
  if (u.pathname === '/') return html('phone.html');
  if (u.pathname === '/screen' && u.searchParams.get('k') === KEY) return html('screen.html');
  res.writeHead(404); res.end('not found');
});

/* ---------- 極簡 WebSocket ---------- */
const clients = new Set();
function frame(data, op = 1) {
  const p = Buffer.from(data), n = p.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : Buffer.from([0x80 | op, 126, n >> 8, n & 255]);
  return Buffer.concat([h, p]);
}
server.on('upgrade', (req, sock) => {
  const u = new URL(req.url, 'http://x'), k = req.headers['sec-websocket-key'];
  const screen = u.searchParams.get('k') === KEY;
  if (u.pathname !== '/ws' || !k || clients.size > 400 || (u.searchParams.has('k') && !screen)) return sock.destroy();
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' +
    crypto.createHash('sha1').update(k + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  sock.setNoDelay(true);
  const c = { sock, screen, team: 0, pid: '', alive: true, buf: Buffer.alloc(0), msgs: 0, open: true };
  c.send = o => { if (c.open && sock.writable && sock.writableLength < 65536) sock.write(frame(typeof o === 'string' ? o : JSON.stringify(o))); };
  c.close = () => { if (!c.open) return; c.open = false; clients.delete(c); sock.destroy(); leave(c); };
  clients.add(c);
  sock.on('data', d => {
    c.buf = Buffer.concat([c.buf, d]);
    while (c.buf.length >= 2) {
      const op = c.buf[0] & 15, fin = c.buf[0] & 128, masked = c.buf[1] & 128; let n = c.buf[1] & 127, o = 2;
      if (n === 127 || !masked || !fin) return c.close();
      if (n === 126) { if (c.buf.length < 4) return; n = c.buf.readUInt16BE(2); o = 4; }
      if (n > 2048) return c.close();
      if (c.buf.length < o + 4 + n) return;
      const m = c.buf.subarray(o, o + 4), p = Buffer.from(c.buf.subarray(o + 4, o + 4 + n));
      for (let i = 0; i < n; i++) p[i] ^= m[i & 3];
      c.buf = c.buf.subarray(o + 4 + n); c.alive = true;
      if (op === 8) return c.close();
      if (op === 9) sock.write(frame(p, 10));
      if (op === 1 && ++c.msgs < 60) { let j; try { j = JSON.parse(p); } catch (e) { continue; } if (j && typeof j === 'object') onMsg(c, j); }
    }
  });
  sock.on('close', c.close); sock.on('error', c.close);
  hello(c);
});
setInterval(() => clients.forEach(c => { c.msgs = 0; }), 1000);
setInterval(() => clients.forEach(c => { if (!c.alive) return c.close(); c.alive = false; c.sock.writable && c.sock.write(frame('', 9)); }), 12000);

/* ---------- 遊戲狀態 ---------- */
const players = new Map();     // pid -> { team, c, taps, tokens, tk, foulAt, ms }
const G = { ph: 'lobby', st: 0, tryout: false, tried: false, light: '', total: Array(TEAMS + 1).fill(0), prog: Array(TEAMS + 1).fill(0), gain: Array(TEAMS + 1).fill(0),
  done: [], endAt: 0, loss: Array(TEAMS + 1).fill(0), redNo: 0, redAt: 0, detail: null, reveal: 0, foulLog: Array(TEAMS + 1).fill(0), history: [] };
let urls = [], T = [];
const later = (f, s) => { T.push(setTimeout(f, s * 1000)); };
const clearT = () => { T.forEach(clearTimeout); T = []; };
const rnd = ([a, b]) => a + Math.random() * (b - a);
const stage = () => STAGES[G.st];
const cfg = () => G.tryout ? { ...stage(), ...stage().try } : stage();      // 試玩時換成試玩的設定
const online = t => { let n = 0; players.forEach(p => { if (p.team === t && p.c) n++; }); return n; };
const teams = () => { const r = []; for (let t = 1; t <= TEAMS; t++) if (online(t) || G.total[t] || G.prog[t]) r.push(t); return r; };
const toAll = o => { const s = JSON.stringify(o); clients.forEach(c => c.send(s)); };
const toScreen = o => { const s = JSON.stringify(o); clients.forEach(c => c.screen && c.send(s)); };
const toPhone = o => { const s = JSON.stringify(o); clients.forEach(c => !c.screen && c.send(s)); };

const pub = () => ({ t: 's', ph: G.ph, st: G.st, last: STAGES.length - 1, teams: TEAMS, name: stage().name, type: stage().type, mult: stage().mult, light: G.light, on: teams(), tryout: G.tryout, tried: G.tried, canTry: !!stage().try, target: cfg().target,
  size: Array.from({ length: TEAMS + 1 }, (_, t) => t ? online(t) : 0),
  tot: G.total, prog: G.prog.map(x => Math.round(x * 10) / 10), gain: G.gain, done: G.done, left: G.endAt ? Math.max(0, (G.endAt - Date.now()) / 1000) : 0, reveal: G.reveal });
const full = () => ({ ...pub(), rules: stage().rules, show: cfg().show, detail: G.detail, urls });
const push = () => { toScreen(full()); toPhone(pub()); };

function hello(c) { if (c.screen) return c.send(full()); c.send(pub()); }
function leave(c) { const p = players.get(c.pid); if (p && p.c === c) { p.c = null; lobbySoon(); } }
let lobbyT = 0, lobbyP = 0;
function lobbySoon() {
  if (!lobbyT) lobbyT = setTimeout(() => { lobbyT = 0; toScreen(full()); }, 150);
  if (!lobbyP) lobbyP = setTimeout(() => { lobbyP = 0; if (G.ph === 'lobby' || G.ph === 'intro') toPhone({ t: 'size', size: pub().size, on: teams() }); }, 1000);
}

function onMsg(c, m) {
  if (c.screen) { if (m.t === 'next') next(); else if (m.t === 'try' && G.ph === 'intro' && stage().try) start(true); else if (m.t === 'skip' && G.ph === 'intro') start(false); else if (m.t === 'redo') redo(); else if (m.t === 'reset') reset(); return; }
  if (m.t === 'join') {
    const t = m.team | 0, pid = String(m.pid || '').slice(0, 40); if (t < 1 || t > TEAMS || pid.length < 8) return;
    let p = players.get(pid);
    if (!p) { if (players.size > 1000) return; p = { team: t, c: null, taps: 0, tokens: MAX_TAPS, tk: Date.now(), foulAt: -1, ms: null }; players.set(pid, p); }
    if (p.c && p.c !== c) { const old = p.c; p.c = null; old.close(); }     // 同一支手機重連，不重複算人
    p.team = t; p.c = c; c.pid = pid; c.team = t;
    c.send({ t: 'ok', team: t }); c.send(pub());
    if (G.ph === 'play' && stage().type === 'blind' && p.ms == null) c.send({ t: 'late' });
    return lobbySoon();
  }
  const p = players.get(c.pid); if (!p || p.c !== c) return;
  const t = p.team, S = cfg();
  if (m.t === 'tap' && G.ph === 'play' && S.type === 'race') {
    if (G.light === 'red' && Date.now() - G.redAt > 1500) return;           // 紅燈太久才到的不算
    const now = Date.now(); p.tokens = Math.min(MAX_TAPS, p.tokens + (now - p.tk) / 1000 * MAX_TAPS); p.tk = now;
    const n = Math.min(Math.max(0, m.n | 0), Math.floor(p.tokens)); if (!n) return;
    p.tokens -= n; p.taps += n; move(t, n * 100 / S.need / active(t));
  }
  if (m.t === 'foul' && G.ph === 'play' && S.type === 'race' && G.light === 'red' && p.foulAt !== G.redNo) {
    if (Date.now() - G.redAt < S.grace - 60) return;
    p.foulAt = G.redNo; p.taps = p.taps || 1; G.foulLog[t]++;
    if (G.done.includes(t)) return;
    const d = Math.min(PENALTY / active(t), MAX_LOSS - G.loss[t]); G.loss[t] += d; G.prog[t] = Math.max(0, G.prog[t] - d); foulQ[t]++;
  }
  if (m.t === 'stop' && G.ph === 'play' && S.type === 'blind' && p.ms == null) {
    const ms = +m.ms; if (!(ms > 300 && ms < 25000)) return;
    p.ms = ms; G.prog[t] = 0; toScreen({ t: 'ev', k: 'press', team: t });
    let wait = 0; players.forEach(q => { if (q.c && q.ms == null) wait++; });
    if (!wait) { clearT(); later(endBlind, 0.8); }
  }
}
const active = t => { let n = 0; players.forEach(p => { if (p.team === t && p.taps > 0) n++; }); return Math.max(1, n); };
const foulQ = Array(TEAMS + 1).fill(0);
setInterval(() => { for (let t = 1; t <= TEAMS; t++) if (foulQ[t]) { toScreen({ t: 'ev', k: 'foul', team: t, n: foulQ[t] }); foulQ[t] = 0; } }, 120);

function move(t, d) {
  if (G.done.includes(t)) return;
  G.prog[t] = Math.min(100, G.prog[t] + d);
  if (G.prog[t] >= 100) {
    G.done.push(t); toAll({ t: 'ev', k: 'finish', team: t, place: G.done.length });
    if (G.done.length === 1) { G.endAt = Math.min(G.endAt, Date.now() + 10000); toAll({ t: 'ev', k: 'last10' }); }
    if (teams().every(x => G.done.includes(x))) G.endAt = Date.now() + 600;
  }
}

/* ---------- 流程：大廳 → 規則 → 倒數 → 玩 → 結果 → 下一關 → 頒獎 ---------- */
function next() {
  if (G.ph === 'lobby') { G.st = Math.min(STAGES.length, Math.max(1, +arg('stage') || 1)) - 1; G.ph = 'intro'; }
  else if (G.ph === 'intro') return start(!!stage().try && !G.tried);     // 第一次按是試玩，第二次才算分
  else if (G.ph === 'result') { if (G.st < STAGES.length - 1) { G.st++; G.ph = 'intro'; G.tried = false; clean(); } else { G.ph = 'final'; G.reveal = 0; } }
  else if (G.ph === 'final') { if (G.reveal < Math.min(3, ranks().length)) G.reveal++; }
  else return;
  push();
}
const ranks = () => [...new Set(teams().map(t => G.total[t]))].sort((a, b) => b - a);
function clean() { clearT(); G.prog.fill(0); G.gain.fill(0); G.done = []; G.endAt = 0; G.light = ''; G.detail = null; G.foulLog.fill(0); foulQ.fill(0); players.forEach(p => { p.taps = 0; p.ms = null; p.foulAt = -1; }); }
function redo() {                     // 這一關重來，已經給的分數會收回
  if (G.ph === 'lobby' || G.ph === 'final') return;
  if (G.ph === 'result') G.gain.forEach((g, t) => { G.total[t] -= g; });
  clean(); G.tryout = false; G.ph = 'intro'; push();
}
function reset() { clean(); G.tryout = G.tried = false; G.total.fill(0); G.st = 0; G.ph = 'lobby'; G.reveal = 0; players.forEach((p, k) => { if (!p.c) players.delete(k); }); push(); }
function start(tryout) {
  clean(); G.tryout = tryout; G.ph = 'count'; push();
  later(() => { G.ph = 'play'; stage().type === 'race' ? startRace() : startBlind(); }, 3);
}
function light(l) { G.light = l; if (l === 'red') { G.redNo++; G.redAt = Date.now(); G.loss.fill(0); } toAll({ t: 'light', l, grace: cfg().grace }); }
function startRace() {
  const S = cfg(); G.endAt = Date.now() + (S.sec || RACE_LIMIT) * 1000; push();
  const green = () => { light('green'); later(yellow, rnd(S.green)); };
  const yellow = () => { light('yellow'); later(() => Math.random() < S.fake ? green() : red(), S.warn); };
  const red = () => { light('red'); later(green, rnd(S.red)); };
  green();
}
function endRace() {
  const L = teams().sort((a, b) => { const x = G.done.indexOf(a), y = G.done.indexOf(b); return x >= 0 || y >= 0 ? (x < 0 ? 99 : x) - (y < 0 ? 99 : y) : G.prog[b] - G.prog[a]; });
  let w = 0; L.forEach(t => { if (G.foulLog[t] > G.foulLog[w]) w = t; });
  const sum = {}, num = {}; players.forEach(p => { if (p.taps) { sum[p.team] = (sum[p.team] || 0) + p.taps; num[p.team] = (num[p.team] || 0) + 1; } });
  const mine = [...players.values()].filter(p => p.c).map(p => [p.c, { t: 'mine', taps: p.taps, avg: Math.round((sum[p.team] || 0) / (num[p.team] || 1)), n: num[p.team] || 0 }]);
  finish(L, { foul: w ? { team: w, n: G.foulLog[w] } : null }); mine.forEach(([c, m]) => c.send(m));
}
function startBlind() { push(); toAll({ t: 'blind', target: cfg().target, show: cfg().show }); later(endBlind, cfg().target * 2); }
function endBlind() {
  if (G.ph !== 'play') return;
  const tg = cfg().target * 1000, sum = {}, mine = []; let best = null, worst = null;
  players.forEach(p => {
    if (!p.c && p.ms == null) return;
    const e = p.ms == null ? 5000 : Math.min(5000, Math.abs(p.ms - tg)); (sum[p.team] = sum[p.team] || []).push(e);
    if (p.ms != null) { if (!best || e < best.e) best = { e, team: p.team, ms: p.ms }; if (!worst || e > worst.e) worst = { e, team: p.team, ms: p.ms }; }
    if (p.c) mine.push(p);
  });
  const avg = {}; Object.keys(sum).forEach(t => avg[t] = sum[t].reduce((a, b) => a + b, 0) / sum[t].length);
  finish(Object.keys(avg).map(Number).sort((a, b) => avg[a] - avg[b]), { avg, best, worst }); mine.forEach(p => p.c && p.c.send({ t: 'mine', ms: p.ms, avg: Math.round(avg[p.team]) }));
}
function finish(order, detail) {
  clearT(); G.light = ''; G.endAt = 0;
  if (G.tryout) { G.tryout = false; G.tried = true; G.ph = 'intro'; G.prog.fill(0); G.done = []; G.detail = { ...detail, order }; return push(); }   // 試玩不給分
  G.ph = 'result';
  G.gain.fill(0); order.forEach((t, i) => { G.gain[t] = (POINTS[i] || 1) * stage().mult; G.total[t] += G.gain[t]; });
  G.detail = { ...detail, order }; push();
}
let tick = 0;
setInterval(() => {
  if (G.ph !== 'play') return;
  if (stage().type === 'race' && G.endAt && Date.now() >= G.endAt) return endRace();
  toScreen(pub()); if (++tick % 4 === 0) toPhone(pub());
}, 100);

/* ---------- 啟動 ---------- */
function qr(url) {
  const q = new QRCode(-1, QRLevel.M); q.addData(url); q.make();
  const n = q.getModuleCount(), rows = []; for (let r = 0; r < n; r++) { let s = ''; for (let c = 0; c < n; c++) s += q.isDark(r, c) ? 1 : 0; rows.push(s); }
  return rows;
}
const addUrl = (url, how) => { urls.unshift({ url, how, qr: qr(url) }); toScreen(full()); };
function lan() {
  const bad = /tailscale|vethernet|virtual|vmware|wsl|loopback|bluetooth/i;
  return Object.entries(os.networkInterfaces()).filter(([n]) => !bad.test(n)).flatMap(([, a]) => a)
    .filter(a => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254') && !a.address.startsWith('100.')).map(a => a.address);
}
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `${PORT} 這個埠已經有人用了，可能遊戲已經開著。` : e.message); process.exit(1); });
// 對外通道：Cloudflare 快速通道（免帳號）或 ngrok。只在用這兩個參數時才會開
const given = typeof arg('url') === 'string' ? arg('url') : '';       // 通道另外開的時候，用 --url 告訴遊戲網址
const tunnel = given ? 'given' : process.argv.includes('--cloudflare') ? 'cloudflare' : process.argv.includes('--ngrok') ? 'ngrok' : '';
function findCloudflared() {
  const own = path.join(__dirname, 'cloudflared.exe'), pf = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean).map(d => path.join(d, 'cloudflared', 'cloudflared.exe'));
  return process.env.CLOUDFLARED || [own, ...pf].find(f => fs.existsSync(f)) || 'cloudflared';
}
// 新網址要一兩分鐘才查得到。太早給人掃，手機會記住「網址不存在」，所以等查得到才顯示 QR code
function whenLive(url, cb) {
  const host = new URL(url).hostname, t0 = Date.now(); let ended = false;
  const done = ok => { if (!ended) { ended = true; cb(ok); } };
  const ask = () => {
    if (ended) return; if (Date.now() - t0 > 240000) return done(false);
    const again = () => setTimeout(ask, 2500);
    const r = https.get({ host: '1.1.1.1', path: `/dns-query?name=${host}&type=A`, headers: { accept: 'application/dns-json' }, timeout: 5000 }, x => {
      let b = ''; x.on('data', d => b += d); x.on('end', () => { let j = {}; try { j = JSON.parse(b); } catch (e) {} j.Status === 0 && j.Answer && j.Answer.length ? setTimeout(() => done(true), 3000) : again(); }); });
    r.on('timeout', () => r.destroy(new Error('timeout'))); r.on('error', again);
  };
  ask();
}
function openTunnel() {
  const cf = tunnel === 'cloudflare', name = cf ? 'Cloudflare' : 'ngrok'; let got = false, dead = false, tail = [];
  console.log(`正在用 ${name} 開對外網址，大約要 1～2 分鐘，好了大螢幕會出現 QR code…`);
  const bin = cf ? findCloudflared() : 'ngrok';
  const n = cf ? spawn(bin, ['tunnel', '--no-autoupdate', '--config', 'cloudflared-empty.yml', '--url', `http://127.0.0.1:${PORT}`], { cwd: __dirname })
    : spawn(bin, ['http', String(PORT), '--log', 'stdout', '--log-format', 'logfmt']);
  const re = cf ? /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/ : /url=(https:\/\/\S+)/;
  const read = d => String(d).split('\n').forEach(x => {
    if (x.trim()) { tail.push(x.trim()); tail = tail.slice(-6); }
    const m = !got && re.exec(x); if (m) { got = true; const u = (m[1] || m[0]) + '/'; console.log('拿到網址，等它生效…');
      whenLive(u, ok => { if (dead) return; addUrl(u, 'net'); console.log((ok ? '' : '（還沒確認生效，連不上就重開）') + '手機（用自己的網路就可以）：' + u); }); }
  });
  n.stdout.on('data', read); n.stderr.on('data', read);
  n.on('error', e => console.error(e.code === 'ENOENT' ? `找不到 ${name} 的程式，請看「開場步驟.md」` : `${name} 開不起來：${e.message}`));
  n.on('exit', c => { dead = true; urls = urls.filter(u => u.how !== 'net'); toScreen(full()); console.error(`${name} 通道斷了（${c}），手機連不進來。關掉這個視窗重開，或改用另一個 start 檔。\n` + tail.join('\n')); });
  const bye = () => { n.kill(); process.exit(0); }; process.on('SIGINT', bye); process.on('SIGTERM', bye); process.on('exit', () => n.kill());
}
server.listen(PORT, tunnel ? '127.0.0.1' : '0.0.0.0', () => {
  const screen = `http://localhost:${PORT}/screen?k=${KEY}`;
  console.log('大螢幕（請用 Chrome 或 Edge）：' + screen);
  if (given) { addUrl(given, 'net'); console.log('手機：' + given); }
  else if (!tunnel) lan().forEach(ip => { addUrl(`http://${ip}:${PORT}/`, 'wifi'); console.log(`手機（要連同一個 Wi-Fi）：http://${ip}:${PORT}/`); });
  else openTunnel();
  if (!process.argv.includes('--no-open') && process.platform === 'win32') exec(`start "" "${screen}"`);
});
