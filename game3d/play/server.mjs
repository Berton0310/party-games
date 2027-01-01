// 伺服器：網頁、連線、轉送。規則和流程都在 core/ 和 games/
// node play/server.mjs [--port 8095] [--key 金鑰] [--no-open] [--full]
// 平常一次挑一個遊戲玩，各自算分、不累加。--full 是以前做的整套流程（選好幾關、算總分、頒獎），現在沒在用
import http from 'node:http';
import dgram from 'node:dgram';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room } from './core/room.mjs';
import { Flow } from './core/flow.mjs';
import { Single } from './core/single.mjs';
import { loadGames } from './core/games.mjs';
import { SCENES, CAST } from './core/scenes.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url), QRCode = req('../../手機版/qr/index.js'), QRLevel = req('../../手機版/qr/QRErrorCorrectLevel.js');
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1] || true; };
const PORT = +(arg('port') || 8095), KEY = String(arg('key') || crypto.randomBytes(9).toString('hex'));   // 電視和測試台的網址才有 KEY
const room = new Room(), flow = new (process.argv.includes('--full') ? Flow : Single)(room, await loadGames());

// ---- 網址 ----
// 一台電腦可能有好幾個網址（Wi-Fi、行動熱點、VPN），排最前面的是真的在上網的那個。UDP 的 connect 只查路線，不會送出東西
let main = '';
const probe = () => new Promise(done => { const s = dgram.createSocket('udp4'), end = () => { try { s.close(); } catch {} done(); }; s.on('error', end); s.connect(53, '1.1.1.1', () => { main = s.address().address; end(); }); });
await probe(); setInterval(probe, 15000).unref();
const VIRTUAL = /vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback|Tailscale|ZeroTier|docker|br-/i;
const ips = () => Object.entries(os.networkInterfaces()).filter(([n]) => !VIRTUAL.test(n)).flatMap(([, a]) => a).filter(a => a.family === 'IPv4' && !a.internal).map(a => a.address).sort((a, b) => (b === main) - (a === main) || b.startsWith('192.168.') - a.startsWith('192.168.'));
const joinUrl = () => `http://${ips()[0] || 'localhost'}:${PORT}/`;
const qr = text => { const q = new QRCode(-1, QRLevel.M); q.addData(text); q.make(); const n = q.getModuleCount(); return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (q.isDark(y, x) ? 1 : 0)).join('')); };

// ---- 網頁：只給清單上的檔 ----
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', glb: 'model/gltf-binary', webp: 'image/webp' };
const PAGES = { '/': 'phone/phone.html', '/phone.js': 'dist/phone.js', '/screen.js': 'dist/screen.js' }, LOCKED = { '/screen': 'tv/screen.html', '/host': 'host.html' };
const COVERS = new Map(flow.games.map(g => [`/cover/${g.id}.webp`, `games/${g.id}/cover.webp`]));
function locate(p, key) {
  if (COVERS.has(p)) return COVERS.get(p);
  if (Object.hasOwn(PAGES, p)) return PAGES[p]; if (key && Object.hasOwn(LOCKED, p)) return LOCKED[p];
  const m = /^\/(glb|faces)\/([a-z]+)\.(glb|webp)$/.exec(p); if (!m || !Object.hasOwn(CAST, m[2])) return '';
  return m[1] === 'glb' && m[3] === 'glb' ? `../assets/people/${m[2]}.glb` : m[1] === 'faces' && m[3] === 'webp' ? `faces/${m[2]}.webp` : '';
}
const server = http.createServer((rq, rs) => {
  let u; try { u = new URL(rq.url, 'http://x'); } catch { rs.writeHead(400); return rs.end(); }
  const f = locate(u.pathname, u.searchParams.get('k') === KEY); if (!f) { rs.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return rs.end('找不到這一頁'); }
  fs.readFile(path.join(DIR, f), (e, d) => { if (e) { rs.writeHead(404); return rs.end(); } rs.writeHead(200, { 'content-type': TYPES[f.split('.').pop()], 'cache-control': f.endsWith('webp') ? 'max-age=3600' : 'no-store', 'referrer-policy': 'no-referrer' }); rs.end(d); });
});

// ---- 送出去：內容有變才送 ----
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096, perMessageDeflate: false }), views = new Set(), phones = new Map();   // views：電視和測試台；phones：id → 連線
const send = (w, o) => { if (w.readyState === 1 && w.bufferedAmount < 1e6) w.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const toViews = (o, limit = 1e6) => { const s = JSON.stringify(o); for (const w of views) if (w.readyState === 1 && w.bufferedAmount < limit) w.send(s); };
const fresh = (w, slot, o) => { const s = JSON.stringify(o); w.sent ||= {}; if (w.sent[slot] !== s) { w.sent[slot] = s; send(w, s); } };
const roster = () => ({ t: 'r', scene: room.scene, drawer: room.drawer, list: room.roster() });
let boardRev = 0;
function sync() {
  if (boardRev !== room.board.rev) { boardRev = room.board.rev; flow.inked.length = 0; toViews({ t: 'd', all: 1, list: room.board.strokes }); } else if (flow.inked.length) toViews({ t: 'd', list: flow.inked.splice(0) });
  const r = roster(), f = { t: 'f', ...flow.tv() }; for (const w of views) { fresh(w, 'r', r); fresh(w, 'f', f); }
  for (const [id, w] of phones) { const p = room.players.get(id); if (p) fresh(w, 'you', { t: 'you', ...flow.phone(p.no) }); }
  if (flow.events.length) toViews({ t: 'e', list: flow.events.splice(0) });
}

// ---- 收進來 ----
function onView(w, m) {
  if (m.t === 'key') flow.key(m.k);
  else if (m.t === 'scene') { if (flow.phase === 'lobby') room.go(m.v); }
  else if (m.t === 'bot') room.bots(m.v);
  else if (m.t === 'home') { if (flow.phase === 'lobby') room.home(); }
  else if (m.t === 'fps') { for (const o of views) if (o !== w) send(o, { t: 'fps', v: +m.v || 0, gpu: String(m.gpu || '').slice(0, 120) }); return; }
  else if (m.t === 'kick') { const c = phones.get(room.kick(m.v)); if (c) { send(c, { t: 'bye' }); c.close(); } }
  else if (m.t === 'drawer') room.pick(m.v);
  else if (m.t === 'clear') room.board.clear();
  sync();
}
function onJoin(w, m) {
  if (typeof m.id !== 'string' || !/^[a-z0-9]{12,40}$/.test(m.id) || (w.pid && w.pid !== m.id)) return;
  if (!room.join(m.id, m.name, m.face, false, m.kid === true)) return send(w, { t: 'full' });
  const old = phones.get(m.id); w.pid = m.id; w.sent = {}; phones.set(m.id, w); if (old && old !== w) old.close(); sync(); const p = room.players.get(m.id); if (p.no === room.drawer && room.board.points) send(w, { t: 'ink', list: room.board.strokes });      // 畫到一半斷線，回來時接著畫
}
function onPhone(w, m) {
  if (m.t === 'join') return onJoin(w, m);
  const p = w.pid && phones.get(w.pid) === w && room.players.get(w.pid); if (!p) return;
  if (m.t === 'i') { if (flow.moving) room.input(p, m.x, m.y); }
  else if (m.t === 'b') { if (flow.moving) room.hop(p); }
  else if (m.t === 'g') flow.input(p.no, m.m);
  else if (m.t === 'p') { send(w, { t: 'p', n: m.n }); if (m.r > 0) { p.ms = Math.min(9999, Math.round(m.r)); (p.hist ||= []).push(p.ms); if (p.hist.length > 15) p.hist.shift(); p.worst = Math.max(...p.hist); } }
  else if (m.t === 'd') { const s = flow.draw(p, m); if (s) toViews({ t: 'd', list: [s] }); }
  else if (m.t === 'clear') { if (room.drawer === p.no) { room.board.clear(); sync(); } }
  else if (m.t === 'face') { if (flow.menu) { room.turn(p); sync(); } }
  else if (m.t === 'ready') { flow.setReady(p.no); sync(); }
  else if (m.t === 'key' && room.leader === p.no) { flow.key(m.k); sync(); }
}
wss.on('connection', (w, rq) => {
  const view = new URL(rq.url, 'http://x').searchParams.get('k') === KEY; let budget = 200; w._socket?.setNoDelay(true); w.on('error', () => {});
  const refill = setInterval(() => { budget = 200; }, 1000); w.alive = true; w.on('pong', () => { w.alive = true; });
  if (view) { views.add(w); const url = joinUrl(); send(w, { t: 'hi', url, qr: qr(url), scenes: Object.entries(SCENES).map(([k, s]) => [k, s.name]), cast: CAST, games: flow.games.map(g => [g.id, g.name]) }); send(w, { t: 'd', all: 1, list: room.board.strokes }); sync(); }
  w.on('message', d => {
    if (--budget < 0) return; let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return;
    if (view) onView(w, m); else onPhone(w, m);
  });
  w.on('close', () => { clearInterval(refill); views.delete(w); if (w.pid && phones.get(w.pid) === w) { phones.delete(w.pid); room.leave(w.pid); sync(); } });
});

// ---- 時鐘：每秒 60 次；有大事立刻送，其他每秒送 10 次 ----
const STEP = 1 / 60; let last = performance.now(), acc = 0, seen = '', n = 0;
setInterval(() => {
  const t = performance.now(); acc = Math.min(acc + (t - last) / 1000, .1); last = t; let did = false;
  while (acc >= STEP) { flow.tick(STEP); acc -= STEP; did = true; n++; }
  if (!did) return;
  const rev = room.rev + '/' + flow.rev; if (rev !== seen || n % 6 === 0) { seen = rev; sync(); }
  if (views.size) toViews({ t: 's', p: flow.poses() }, 2e5);
}, 4);
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 8000);

// ---- 啟動 ----
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `${PORT} 這個埠已經有程式在用，可能是上一次還開著。先關掉那個視窗再開一次` : e.message); process.exit(1); });
server.listen(PORT, () => {
  const tv = `http://localhost:${PORT}/screen?k=${KEY}`, others = ips().slice(1).map(a => `http://${a}:${PORT}/`);
  console.log(`\n電視畫面（會自動打開）  ${tv}\n手機（同一個 Wi-Fi）    ${joinUrl()}\n測試台（自己測試用）    http://localhost:${PORT}/host?k=${KEY}\n${others.length ? '手機打不開的話，換這些試試：' + others.join('  ') + '\n' : ''}\n要結束就關掉這個視窗\n`);
  if (process.argv.includes('--no-open')) return;
  const [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', tv]] : process.platform === 'darwin' ? ['open', [tv]] : ['xdg-open', [tv]]; spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
});
