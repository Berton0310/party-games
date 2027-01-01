// 手機搖桿試驗的伺服器：node play/server.mjs [--port 8095] [--no-open]
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws'; import { Room } from './room.mjs'; import { SCENES, CAST } from './scenes.mjs';
const DIR = path.dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url), QRCode = req('../../手機版/qr/index.js'), QRLevel = req('../../手機版/qr/QRErrorCorrectLevel.js');
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1] || true; };
const PORT = +(arg('port') || 8095), KEY = String(arg('key') || crypto.randomBytes(9).toString('hex'));   // 主持台和大螢幕的網址才有 KEY，手機不能操控流程
const room = new Room(), TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', glb: 'model/gltf-binary', webp: 'image/webp' };
const BAD = /vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback|Tailscale|ZeroTier|docker|br-/i;
const ips = () => Object.entries(os.networkInterfaces()).filter(([n]) => !BAD.test(n)).flatMap(([, a]) => a).filter(a => a.family === 'IPv4' && !a.internal).map(a => a.address).sort((a, b) => b.startsWith('192.168.') - a.startsWith('192.168.'));
const join = () => `http://${ips()[0] || 'localhost'}:${PORT}/`;
const qr = text => { const q = new QRCode(-1, QRLevel.M); q.addData(text); q.make(); const n = q.getModuleCount(); return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (q.isDark(y, x) ? 1 : 0)).join('')); };

const server = http.createServer((rq, rs) => {
  let u; try { u = new URL(rq.url, 'http://x'); } catch { rs.writeHead(400); return rs.end(); }
  const p = u.pathname, key = u.searchParams.get('k') === KEY; let f, m;
  if (p === '/') f = 'phone.html'; else if (key && (p === '/host' || p === '/screen')) f = p.slice(1) + '.html'; else if (p === '/screen.js') f = 'dist/screen.js';
  else if ((m = /^\/glb\/([a-z]+)\.glb$/.exec(p)) && Object.hasOwn(CAST, m[1])) f = `../assets/people/${m[1]}.glb`; else if ((m = /^\/faces\/([a-z]+)\.webp$/.exec(p)) && Object.hasOwn(CAST, m[1])) f = `faces/${m[1]}.webp`;
  if (!f) { rs.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return rs.end('找不到這一頁'); }
  fs.readFile(path.join(DIR, f), (e, d) => { if (e) { rs.writeHead(404); return rs.end(); } rs.writeHead(200, { 'content-type': TYPES[f.split('.').pop()], 'cache-control': f.endsWith('webp') ? 'max-age=3600' : 'no-store', 'referrer-policy': 'no-referrer' }); rs.end(d); });
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096, perMessageDeflate: false }), views = new Set(), phones = new Map();   // views：大螢幕和主持台；phones：id → 連線
const send = (w, o) => { if (w.readyState === 1 && w.bufferedAmount < 1e6) w.send(JSON.stringify(o)); }, toViews = o => { const s = JSON.stringify(o); for (const w of views) if (w.readyState === 1 && w.bufferedAmount < 2e5) w.send(s); };
const state = () => ({ t: 'r', scene: room.scene, drawer: room.drawer, list: room.roster() });
const phoneState = (w, p) => send(w, { t: 'you', no: p.no, name: p.name, face: p.face, scene: SCENES[room.scene].name, draw: room.drawer === p.no, drawer: room.byNo(room.drawer)?.name || '' });
let seen = -1; const sync = () => { if (seen === room.rev) return; seen = room.rev; toViews(state()); for (const [id, w] of phones) { const p = room.players.get(id); if (p) phoneState(w, p); } };

wss.on('connection', (w, rq) => {
  const u = new URL(rq.url, 'http://x'), view = u.searchParams.get('k') === KEY; let id = null, budget = 200; w._socket?.setNoDelay(true); w.on('error', () => {});
  const refill = setInterval(() => { budget = 200; }, 1000); w.alive = true; w.on('pong', () => { w.alive = true; });
  if (view) { views.add(w); const url = join(); send(w, { t: 'hi', url, qr: qr(url), scenes: Object.entries(SCENES).map(([k, s]) => [k, s.name]), cast: CAST }); send(w, state()); send(w, { t: 'd', all: 1, list: room.strokes }); } else send(w, { t: 'cast', cast: CAST });
  w.on('message', d => {
    if (--budget < 0) return; let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return;
    if (view) {
      if (m.t === 'scene') { if (room.go(m.v)) toViews({ t: 'd', all: 1, list: [] }); } else if (m.t === 'bot') room.bots(m.v); else if (m.t === 'home') room.home(); else if (m.t === 'fps') { for (const o of views) if (o !== w) send(o, { t: 'fps', v: +m.v || 0, gpu: String(m.gpu || '').slice(0, 120) }); }
      else if (m.t === 'kick') { const gone = room.kick(m.v), c = phones.get(gone); if (c) { send(c, { t: 'bye' }); c.close(); } } else if (m.t === 'drawer') { const was = room.drawer; room.pick(m.v); if (was !== room.drawer) toViews({ t: 'd', all: 1, list: [] }); } else if (m.t === 'clear') { room.clear(); toViews({ t: 'd', all: 1, list: [] }); }
      return sync();
    }
    if (m.t === 'join') { if (typeof m.id !== 'string' || !/^[a-z0-9]{12,40}$/.test(m.id)) return; if (id && id !== m.id) return; const p = room.join(m.id, m.name, m.face); if (!p) return send(w, { t: 'full' }); id = m.id; const old = phones.get(id); phones.set(id, w); if (old && old !== w) old.close(); phoneState(w, p); return sync(); }
    const p = id && phones.get(id) === w && room.players.get(id); if (!p) return;
    if (m.t === 'i') room.input(p, m.x, m.y); else if (m.t === 'b') room.hop(p);
    else if (m.t === 'p') { send(w, { t: 'p', n: m.n }); if (m.r > 0) { p.ms = Math.min(9999, Math.round(m.r)); (p.hist ||= []).push(p.ms); if (p.hist.length > 15) p.hist.shift(); p.worst = Math.max(...p.hist); } }
    else if (m.t === 'd') { const s = room.draw(p, m); if (s) toViews({ t: 'd', list: [s] }); } else if (m.t === 'clear' && room.drawer === p.no) { room.clear(); toViews({ t: 'd', all: 1, list: [] }); }
  });
  w.on('close', () => { clearInterval(refill); views.delete(w); if (id && phones.get(id) === w) { phones.delete(id); room.leave(id); sync(); } });
});
const STEP = 1 / 60; let last = performance.now(), acc = 0;
setInterval(() => { const n = performance.now(); acc = Math.min(acc + (n - last) / 1000, .1); last = n; let did = 0; while (acc >= STEP) { room.tick(STEP); acc -= STEP; did = 1; } if (did) { sync(); if (views.size) toViews({ t: 's', p: room.snap() }); } }, 4);
setInterval(() => toViews(state()), 1000);
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 8000);
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `${PORT} 這個埠已經有程式在用，可能是上一次還開著。先關掉那個視窗再開一次` : e.message); process.exit(1); });
server.listen(PORT, () => {
  const host = `http://localhost:${PORT}/host?k=${KEY}`; console.log(`\n主持台（電腦開這個）  ${host}\n手機（同一個 Wi-Fi）  ${join()}\n${ips().length > 1 ? '手機打不開的話，換這些試試：' + ips().slice(1).map(a => `http://${a}:${PORT}/`).join('  ') + '\n' : ''}\n要結束就關掉這個視窗\n`);
  if (!process.argv.includes('--no-open')) { const [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', host]] : process.platform === 'darwin' ? ['open', [host]] : ['xdg-open', [host]]; spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); }
});
