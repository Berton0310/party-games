// 團康遊戲手機版伺服器。不需要安裝任何套件：node server.js [--cloudflare 或 --ngrok] [--port 8090] [--no-open]
'use strict';
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { spawn, exec } = require('child_process');
const QRCode = require('./qr/index.js'), QRLevel = require('./qr/QRErrorCorrectLevel.js');

const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1] || true; };
const PORT = +(arg('port') || 8090);
const KEY = String(arg('key') || crypto.randomBytes(9).toString('hex'));   // 只有大螢幕知道，手機不能操控流程
const TEAMS = 8;             // 總共幾桌（最多 10）

/* ================= 想調難度，改這裡 =================
   rules 是大螢幕上的規則，how 是手機上的說明，ready 是倒數時的提醒，try 是試玩時換掉的設定（試玩不算分）。
   要換順序就整段搬動，不想玩哪一關就把那一段刪掉。 */
const STAGES = [
  { type: 'race', name: '木頭人', mult: 1, need: 170, green: [3, 5.5], red: [2, 3.5], warn: 0.8, fake: 0, grace: 420,
    rules: ['同一桌就是同一隊，分數全桌一樣', '綠燈狂點手機，算全桌平均，人多人少都公平', '紅燈誰碰手機，整桌倒退', '照名次給分，第一名 10 分'],
    how: '綠燈狂點這裡，算全桌平均<br>紅燈誰碰，整桌倒退', ready: '手指放好，先不要按',
    try: { sec: 20, need: 110, green: [3, 4], red: [2.5, 3], warn: 0.9 } },
  { type: 'vote', name: '跟大家一樣', mult: 1, n: 5, sec: 12,                          // n 幾題，sec 每題幾秒
    rules: ['四選一，猜大家最常選哪個', '每桌的票一樣重，不管幾個人', '同桌可以吵，時間到之前都能改', '全桌猜中的比例越高，名次越前面'],
    how: '選你覺得大家最常選的<br>時間到之前都能改', ready: '準備看題目', try: { n: 1 } },
  { type: 'bomb', name: '炸彈快傳', mult: 1, sec: 40, fuse: [3.5, 2.2], taps: 3, cost: 3, // fuse 引信從幾秒縮到幾秒
    rules: ['炸彈會跳到同桌某個人的手機', '手機變紅的人快點 3 下，丟給下一個人', '傳出去加 1，爆在手上整桌扣 3'],
    how: '手機變紅就快點 3 下，丟給別人<br>爆在手上，整桌扣 3', ready: '盯著手機，炸彈隨時會來', try: { sec: 15, fuse: [4, 3.2] } },
  { type: 'color', name: '看顏色，別看字', mult: 1, n: 12, ms: [2800, 1500], gap: 750,     // ms 每題從幾毫秒縮到幾毫秒
    rules: ['手機會出現一個字，按它的顏色', '不要管它寫什麼，越後面越快', '全桌平均答對最多的贏'],
    how: '按字的「顏色」<br>不要管它寫什麼字', ready: '看顏色，別看字', try: { n: 4, ms: [3200, 2600] } },
  { type: 'order', name: '由小到大', mult: 1, sec: 50, max: 50, lock: 1.5, skip: 6,         // skip 幾秒沒人按就跳過
    rules: ['每輪每桌發一樣多個號碼，大家輪流拿', '全桌開口喊，從最小的開始照順序按', '按對加 1，按錯全桌停 1.5 秒'],
    how: '拿到號碼就大聲喊<br>全桌從最小的開始照順序按', ready: '先看自己的號碼，再開口喊', try: { sec: 20 } },
  { type: 'blind', name: '心跳十秒', mult: 1, target: 10, show: 3,
    rules: ['時鐘跑 3 秒就消失', '自己在心裡數，覺得到 10 秒就按', '每人差幾秒，全桌平均，最準的桌第一名'],
    how: '覺得到 10 秒就按這裡<br>全桌平均最準的贏', ready: '看好時鐘，數 10 秒', try: { target: 5, show: 2, ready: '看好時鐘，這次數 5 秒' } },
  { type: 'race', name: '瘋狂木頭人', mult: 2, need: 170, green: [1.5, 3.5], red: [1.2, 2.8], warn: 0.45, fake: 0.4, grace: 320,
    rules: ['燈變得更快', '黃燈會騙人，閃了不一定變紅', '分數雙倍，最後翻盤機會'],
    how: '燈更快，黃燈會騙人<br>這關分數雙倍', ready: '手指放好，先不要按' }
];
// 「跟大家一樣」的題目：第一格是題目，後面四格是選項。照順序出，用完從頭
const POOL = [
  ['火鍋裡誰最該被趕出去', '芋頭', '香菜', '紅蘿蔔', '番茄'],
  ['便當打開，看到誰最想翻桌', '三色豆', '海帶', '咖哩', '茄子'],
  ['鳳梨披薩', '好吃', '還能吃', '不行', '是犯罪'],
  ['上班最崩潰的瞬間', '沒存檔就當機', '沒咖啡', '忘帶門禁卡', '廁所沒衛生紙'],
  ['夜市只能留一樣', '鹹酥雞', '臭豆腐', '珍奶', '蚵仔煎'],
  ['水餃要沾什麼', '醬油加香油', '醬油加醋', '辣椒醬', '什麼都不沾'],
  ['手機剩多少電會開始慌', '50%', '30%', '20%', '10%'],
  ['冷氣要開幾度', '23 度', '25 度', '26 度', '28 度'],
  ['突然放颱風假，第一件事', '繼續睡', '追劇', '買泡麵', '看新聞'],
  ['最想要哪個超能力', '瞬間移動', '隱形', '暫停時間', '讀心術'],
  ['飲料甜度點哪個', '全糖', '半糖', '微糖', '無糖'],
  ['蛋餅要沾什麼', '醬油膏', '甜辣醬', '辣椒', '原味'],
  ['泡麵只能加一樣', '蛋', '起司', '青菜', '什麼都不加'],
  ['炸雞先搶哪一塊', '雞腿', '雞翅', '雞胸', '雞皮']
];
const POINTS = [10, 8, 6, 5, 4, 3, 2, 1, 1, 1];      // 第一名到第十名的分數。同分就同名次，拿一樣的分數
const PENALTY = 24;          // 木頭人：一個人違規，整桌倒退 24 ÷ 人數（%）
const MAX_LOSS = 12;           // 木頭人：一次紅燈，整桌最多倒退幾 %
const MAX_TAPS = 14;         // 每支手機每秒最多算幾下
const RACE_LIMIT = 75;       // 木頭人一場最多幾秒
/* ==================================================== */

const VER = crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname, 'phone.html'))).update(fs.readFileSync(path.join(__dirname, 'screen.html'))).digest('hex').slice(0, 8);      // 頁面換新版時，開著的手機和大螢幕會自己重新整理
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
const fresh = () => ({ taps: 0, foulAt: -1, ms: null, did: false, hit: 0, bad: 0, v: null, ans: new Set(), holds: 0, cool: 0 });   // 每一關開始時歸零
const players = new Map();     // pid -> { team, c, tokens, tk, idle, ...fresh() }。idle：沒在看手機，先不排他，碰一下螢幕就恢復
const zero = () => Array(TEAMS + 1).fill(0);
const G = { ph: 'lobby', st: 0, tryout: false, tried: false, light: '', total: zero(), prog: zero(), raw: zero(), gain: zero(),
  done: [], endAt: 0, loss: zero(), redNo: 0, redAt: 0, detail: null, reveal: 0, foulLog: zero(), x: {}, t0: 0 };
let urls = [], T = [], poolAt = 0, uid = 0;
const later = (f, s) => { T.push(setTimeout(f, s * 1000)); };
const clearT = () => { T.forEach(clearTimeout); T = []; };
const rnd = ([a, b]) => a + Math.random() * (b - a);
const mix = ([a, b], k) => a + (b - a) * Math.min(1, Math.max(0, k));
const stage = () => STAGES[G.st];
const cfg = () => G.tryout ? { ...stage(), ...stage().try } : stage();      // 試玩時換成試玩的設定
const inTeam = t => [...players.values()].filter(p => p.team === t && p.c);
const online = t => { let n = 0; players.forEach(p => { if (p.team === t && p.c) n++; }); return n; };
const teams = () => { const r = []; for (let t = 1; t <= TEAMS; t++) if (online(t) || G.total[t] || G.prog[t] || G.raw[t]) r.push(t); return r; };
const each = f => { for (let t = 1; t <= TEAMS; t++) f(t); };
const toAll = o => { const s = JSON.stringify(o); clients.forEach(c => c.send(s)); };
const toScreen = o => { const s = JSON.stringify(o); clients.forEach(c => c.screen && c.send(s)); };
const toPhone = o => { const s = JSON.stringify(o); clients.forEach(c => !c.screen && c.send(s)); };
const toTeam = (t, o) => { const s = JSON.stringify(o); inTeam(t).forEach(p => p.c.send(s)); };
const r1 = x => Math.round(x * 10) / 10;
const avgHit = t => { let s = 0, n = 0; players.forEach(p => { if (p.team === t && p.did) { s += p.hit; n++; } }); return n ? s / n : 0; };   // 這關有按過的人才列入平均

const pub = () => { const S = cfg(), h = H[S.type], play = G.ph === 'play'; return { t: 's', ver: VER, ph: G.ph, st: G.st, last: STAGES.length - 1, teams: TEAMS, name: S.name, type: S.type, mult: S.mult, light: G.light, on: teams(), tryout: G.tryout, tried: G.tried, canTry: !!stage().try,
  target: S.target, how: S.how, ready: S.ready, size: Array.from({ length: TEAMS + 1 }, (_, t) => t ? online(t) : 0),
  tot: G.total, prog: G.prog.map(r1), gain: G.gain, done: G.done, left: G.endAt ? Math.max(0, (G.endAt - Date.now()) / 1000) : 0, reveal: G.reveal,
  live: play && h.live ? G.prog.map((_, t) => t ? r1(h.live(t)) : 0) : null, unit: h.unit || '', heat: play && h.heat ? h.heat() : 0, sub: play && h.sub ? G.prog.map((_, t) => t ? h.sub(t) : '') : null, q: play && h.q ? h.q() : null }; };
const full = () => ({ ...pub(), rules: stage().rules, names: STAGES.map(s => s.name), show: cfg().show, detail: G.detail, urls });
const push = () => { toScreen(full()); toPhone(pub()); };

function hello(c) { c.send(c.screen ? full() : pub()); if (c.screen && G.ph === 'play' && H[stage().type].resume) H[stage().type].resume(c); }
function leave(c) { const p = players.get(c.pid); if (p && p.c === c) { p.c = null; lobbySoon(); } }
let lobbyT = 0, lobbyP = 0;
function lobbySoon() {
  if (!lobbyT) lobbyT = setTimeout(() => { lobbyT = 0; toScreen(full()); }, 150);
  if (!lobbyP) lobbyP = setTimeout(() => { lobbyP = 0; if (G.ph === 'lobby' || G.ph === 'intro') toPhone({ t: 'size', size: pub().size, on: teams() }); }, 1000);
}

function onMsg(c, m) {
  if (c.screen) return onScreen(m);
  if (m.t === 'join') {
    const t = m.team | 0, pid = String(m.pid || '').slice(0, 40); if (t < 1 || t > TEAMS || pid.length < 8) return;
    let p = players.get(pid);
    if (!p) { if (players.size > 1000) return; p = { team: t, c: null, tokens: MAX_TAPS, tk: Date.now(), ...fresh() }; players.set(pid, p); }
    if (p.c && p.c !== c) { const old = p.c; p.c = null; old.close(); }     // 同一支手機重連，不重複算人
    p.team = t; p.c = c; c.pid = pid; c.team = t;
    c.send({ t: 'ok', team: t }); c.send(pub());
    if (G.ph === 'play' && H[stage().type].join) H[stage().type].join(c, p);      // 斷線回來，把他手上的東西補給他
    return lobbySoon();
  }
  const p = players.get(c.pid); if (!p || p.c !== c || G.ph !== 'play') return;
  if (!(m.t === 'boom' && !(m.n | 0))) p.idle = false;
  H[stage().type].msg(p, m, cfg(), Date.now());
}
function onScreen(m) {
  if (m.t === 'next') next();
  else if (m.t === 'try' && G.ph === 'intro' && stage().try) start(true);
  else if (m.t === 'skip' && G.ph === 'intro') start(false);
  else if (m.t === 'goto' && (G.ph === 'lobby' || G.ph === 'intro') && STAGES[(m.n | 0) - 1]) { clean(); G.st = (m.n | 0) - 1; G.tried = false; G.ph = 'intro'; push(); }
  else if (m.t === 'jump') jump();
  else if (m.t === 'redo') redo();
  else if (m.t === 'reset') reset();
}

/* ---------- 流程：大廳 → 規則 → 倒數 → 玩 → 結果 → 下一關 → 頒獎 ---------- */
function next() {
  if (G.ph === 'lobby') { G.st = Math.min(STAGES.length, Math.max(1, +arg('stage') || 1)) - 1; G.ph = 'intro'; }
  else if (G.ph === 'intro') return start(!!stage().try && !G.tried);     // 第一次按是試玩，第二次才算分
  else if (G.ph === 'play') return H[stage().type].next && H[stage().type].next();
  else if (G.ph === 'result') { if (G.st < STAGES.length - 1) { G.st++; G.ph = 'intro'; G.tried = false; clean(); } else { G.ph = 'final'; G.reveal = 0; } }
  else if (G.ph === 'final') { if (G.reveal <= Math.min(3, ranks().length)) G.reveal++; else return; }      // 前三名一個一個公布，最後看全部名次
  else return;
  push();
}
const ranks = () => [...new Set(teams().map(t => G.total[t]))].sort((a, b) => b - a);
function clean() { clearT(); G.prog.fill(0); G.raw.fill(0); G.gain.fill(0); G.done = []; G.endAt = 0; G.light = ''; G.detail = null; G.foulLog.fill(0); foulQ.fill(0); G.x = {}; players.forEach(p => Object.assign(p, fresh())); }
function jump() {                     // 「下一關」按鈕：不管玩到哪，直接到下一關。這關還沒算完就不給分，已經算好的分數保留
  if (G.ph === 'final') return;
  const first = G.ph === 'lobby', end = !first && G.st >= STAGES.length - 1;
  clean(); G.tryout = G.tried = false; if (end) { G.ph = 'final'; G.reveal = 0; } else { G.st = first ? 0 : G.st + 1; G.ph = 'intro'; }
  push();
}
function redo() {                     // 這一關重來，已經給的分數會收回
  if (G.ph === 'lobby' || G.ph === 'final') return;
  if (G.ph === 'result') G.gain.forEach((g, t) => { G.total[t] -= g; });
  clean(); G.tryout = false; G.ph = 'intro'; push();
}
function reset() { clean(); G.tryout = G.tried = false; G.total.fill(0); G.st = 0; G.ph = 'lobby'; G.reveal = 0; players.forEach((p, k) => { if (!p.c) players.delete(k); }); push(); }
function start(tryout) {
  clean(); G.tryout = tryout; G.ph = 'count'; push();
  later(() => { G.ph = 'play'; G.t0 = Date.now(); H[stage().type].start(cfg(), G.t0); }, 3);
}
// score：每桌這關的成績，越大越好。同分同名次，拿一樣的分數（例如兩桌並列第一都拿 10 分，下一桌算第三名）
function finish(score, detail, mine) {
  clearT(); G.light = ''; G.endAt = 0;
  const order = Object.keys(score).map(Number).sort((a, b) => score[b] - score[a] || a - b), place = {};
  order.forEach((t, i) => { place[t] = i && score[t] === score[order[i - 1]] ? place[order[i - 1]] : i + 1; });
  const out = [...players.values()].filter(p => p.c).map(p => [p.c, mine(p)]);
  const say = {}, count = {}; order.forEach(t => { say[t] = H[stage().type].say(t, detail); count[t] = online(t); });      // 結算畫面用：每桌這關的成績和人數
  G.detail = { ...detail, order, place, say, count, first: order.filter(t => place[t] === 1) };
  if (G.tryout) { G.tryout = false; G.tried = true; G.ph = 'intro'; G.prog.fill(0); G.raw.fill(0); G.done = []; }          // 試玩不給分
  else { G.ph = 'result'; G.gain.fill(0); order.forEach(t => { G.gain[t] = (POINTS[place[t] - 1] || 1) * stage().mult; G.total[t] += G.gain[t]; }); }
  push(); out.forEach(([c, m]) => m && c.send({ t: 'mine', ...m }));
}
const maxTeam = a => { let w = 0; each(t => { if (a[t] > (w ? a[w] : 0)) w = t; }); return w; };
const byTeam = f => Object.fromEntries(teams().map(t => [t, f(t)]));
const last10 = s => { if (s > 20) later(() => toAll({ t: 'ev', k: 'last10' }), s - 10); };

/* ---------- 木頭人 ---------- */
const active = t => { let n = 0; players.forEach(p => { if (p.team === t && p.taps > 0) n++; }); return Math.max(1, n); };
const foulQ = zero();
setInterval(() => { each(t => { if (foulQ[t]) { toScreen({ t: 'ev', k: 'foul', team: t, n: foulQ[t] }); foulQ[t] = 0; } }); }, 120);
function light(l) { G.light = l; if (l === 'red') { G.redNo++; G.redAt = Date.now(); G.loss.fill(0); } toAll({ t: 'light', l, grace: cfg().grace }); }
const race = {
  unit: '%', live: t => G.prog[t], say: (t, d) => `${G.done.includes(t) ? `第 ${G.done.indexOf(t) + 1} 個到` : `跑 ${Math.round(G.prog[t])}%`}，平均 ${d.avg[t]} 下`,
  start(S) {
    G.endAt = Date.now() + (S.sec || RACE_LIMIT) * 1000; push();
    const green = () => { light('green'); later(yellow, rnd(S.green)); };
    const yellow = () => { light('yellow'); later(() => Math.random() < S.fake ? green() : red(), S.warn); };
    const red = () => { light('red'); later(green, rnd(S.red)); };
    green();
  },
  msg(p, m, S, now) {
    const t = p.team;
    if (m.t === 'tap') {
      if (G.light === 'red' && now - G.redAt > 1500) return;           // 紅燈太久才到的不算
      p.tokens = Math.min(MAX_TAPS, p.tokens + (now - p.tk) / 1000 * MAX_TAPS); p.tk = now;
      const n = Math.min(Math.max(0, m.n | 0), Math.floor(p.tokens)); if (!n) return;
      p.tokens -= n; p.taps += n; race.move(t, n * 100 / S.need / active(t));
    }
    if (m.t === 'foul' && G.light === 'red' && p.foulAt !== G.redNo) {
      if (now - G.redAt < S.grace - 60) return;
      p.foulAt = G.redNo; p.taps = p.taps || 1; G.foulLog[t]++;
      if (G.done.includes(t)) return;
      const d = Math.min(PENALTY / active(t), MAX_LOSS - G.loss[t]); G.loss[t] += d; G.prog[t] = Math.max(0, G.prog[t] - d); foulQ[t]++;
    }
  },
  move(t, d) {
    if (G.done.includes(t)) return;
    G.prog[t] = Math.min(100, G.prog[t] + d);
    if (G.prog[t] >= 100) {
      G.done.push(t); toAll({ t: 'ev', k: 'finish', team: t, place: G.done.length });
      if (G.done.length === 1) { G.endAt = Math.min(G.endAt, Date.now() + 10000); toAll({ t: 'ev', k: 'last10' }); }
      if (teams().every(x => G.done.includes(x))) G.endAt = Date.now() + 600;
    }
  },
  end() {
    const w = maxTeam(G.foulLog), sum = zero(), num = zero(); players.forEach(p => { if (p.taps) { sum[p.team] += p.taps; num[p.team]++; } });
    finish(byTeam(t => G.done.includes(t) ? 1000 - G.done.indexOf(t) : G.prog[t]),
      { avg: byTeam(t => Math.round(sum[t] / (num[t] || 1))), foul: w ? { team: w, n: G.foulLog[w] } : null, notes: w ? [{ text: `最會害人：第 ${w} 桌，亂動 ${G.foulLog[w]} 次` }] : [] },
      p => { const avg = Math.round(sum[p.team] / (num[p.team] || 1)); return { taps: p.taps, avg, text: p.taps ? `你點了 ${p.taps} 下，全桌平均 ${avg} 下` : '你這關沒有點' }; });
  }
};

/* ---------- 心跳十秒 ---------- */
const blind = {
  say: (t, d) => `平均差 ${(d.avg[t] / 1000).toFixed(2)} 秒`,
  start(S) { push(); toAll({ t: 'blind', target: S.target, show: S.show }); later(blind.end, S.target * 2); },
  resume(c) { c.send({ t: 'blind', target: cfg().target, show: cfg().show, ago: Date.now() - G.t0 }); },
  join(c, p) { if (p.ms == null) c.send({ t: 'late' }); },
  msg(p, m) {
    if (m.t !== 'stop' || p.ms != null) return; const ms = +m.ms; if (!(ms > 300 && ms < 25000)) return;
    p.ms = ms; toScreen({ t: 'ev', k: 'press', team: p.team });
    let wait = 0; players.forEach(q => { if (q.c && q.ms == null) wait++; });
    if (!wait) { clearT(); later(blind.end, 0.8); }
  },
  end() {
    if (G.ph !== 'play' || stage().type !== 'blind') return;
    const tg = cfg().target * 1000, sum = {}, sec = m => (m / 1000).toFixed(2) + ' 秒'; let best = null, worst = null;
    players.forEach(p => {
      if (!p.c && p.ms == null) return;
      const e = p.ms == null ? 5000 : Math.min(5000, Math.abs(p.ms - tg)); (sum[p.team] = sum[p.team] || []).push(e);
      if (p.ms != null) { if (!best || e < best.e) best = { e, team: p.team, ms: p.ms }; if (!worst || e > worst.e) worst = { e, team: p.team, ms: p.ms }; }
    });
    const avg = {}, score = {}; Object.keys(sum).forEach(t => { avg[t] = sum[t].reduce((a, b) => a + b, 0) / sum[t].length; score[t] = -avg[t]; });
    const notes = best ? [{ ok: 1, text: `全場最準：第 ${best.team} 桌，${sec(best.ms)}` }] : []; if (worst && worst.e > 1000) notes.push({ text: `最離譜：第 ${worst.team} 桌，${sec(worst.ms)}` });
    finish(score, { avg, best, worst, notes }, p => ({ ms: p.ms, avg: Math.round(avg[p.team]), big: p.ms == null ? '沒按到' : sec(p.ms), text: (p.ms == null ? '算差 5 秒' : '你按的時間') + `，全桌平均差 ${sec(avg[p.team])}` }));
  }
};

/* ---------- 跟大家一樣：主持人按空白鍵才換下一題 ---------- */
const vote = {
  unit: '%', live: t => vote.rate(t), say: (t, d) => `猜中 ${Math.round(d.rate[t])}%`,
  rate: t => G.x.asked ? avgHit(t) / G.x.asked * 100 : 0,
  start() { G.x = { i: -1, asked: 0, q: null }; vote.ask(); },
  ask() {
    const x = G.x, S = cfg(), q = POOL[poolAt++ % POOL.length]; x.i++; players.forEach(p => { p.v = null; });
    x.q = { id: ++uid, text: q[0], opts: q.slice(1), at: Date.now(), show: false }; push(); later(vote.close, S.sec + 0.6);      // 多等 0.6 秒，讓最後一刻按的送得到
  },
  close() {
    if (G.ph !== 'play' || stage().type !== 'vote' || G.x.q.show) return;
    const x = G.x, q = x.q, w = [0, 0, 0, 0]; let n = 0;
    each(t => { const V = [...players.values()].filter(p => p.team === t && p.v != null); if (V.length) n++; V.forEach(p => { w[p.v] += 1 / V.length; }); });      // 每桌的票一樣重，不管幾個人
    q.pct = w.map(v => n ? Math.round(v / n * 100) : 0);
    const top = Math.max(...q.pct); q.win = q.pct.map((n, i) => n && n === top ? i : -1).filter(i => i >= 0);      // 平手都算猜中
    q.hit = zero(); players.forEach(p => { if (p.v != null && q.win.includes(p.v)) { p.hit++; q.hit[p.team]++; } });
    x.asked++; q.show = true; push();
  },
  next() { if (!G.x.q.show) return; G.x.i + 1 < cfg().n ? vote.ask() : vote.end(); },
  q() {                               // 還沒公布前只給「幾個人按了」，不給誰選什麼
    const { q, i } = G.x, voted = zero(); players.forEach(p => { if (p.v != null) voted[p.team]++; });
    return { id: q.id, i, n: cfg().n, text: q.text, opts: q.opts, sec: cfg().sec, left: Math.max(0, cfg().sec - (Date.now() - q.at) / 1000), show: q.show, voted, ...(q.show ? { pct: q.pct, win: q.win, hit: q.hit } : {}) };
  },
  join(c, p) { if (p.v != null) c.send({ t: 'voted', id: G.x.q.id, v: p.v }); },
  msg(p, m) {
    const q = G.x.q; if (m.t !== 'vote' || m.id !== q.id || q.show || ![0, 1, 2, 3].includes(m.v)) return;
    if (p.v == null) toScreen({ t: 'ev', k: 'press', team: p.team });
    p.v = m.v; p.did = true;
  },
  end() {
    const s = byTeam(vote.rate), w = Object.keys(s).sort((a, b) => s[a] - s[b])[0], n = G.x.asked;
    finish(s, { rate: s, notes: w && Object.keys(s).length > 1 ? [{ text: `最有個性：第 ${w} 桌，只猜中 ${Math.round(s[w])}%` }] : [] },
      p => ({ hit: p.hit, avg: s[p.team], text: `${n} 題猜中 ${p.hit} 題，全桌猜中 ${Math.round(s[p.team])}%` }));
  }
};

/* ---------- 炸彈快傳：時間在手機上算，伺服器只核對 ---------- */
const bomb = {
  say: (t, d) => `傳 ${d.pass[t]} 次，爆 ${d.boom[t]} 次`,
  live: t => G.raw[t], heat: () => (Date.now() - G.t0) / cfg().sec / 10, sub: t => G.x.boom[t] ? `爆 ${G.x.boom[t]} 次` : '',
  start(S, now) { G.x = { b: [], wait: zero().fill(now + 1000), pass: zero(), boom: zero() }; G.endAt = now + S.sec * 1000; push(); last10(S.sec); },
  give(t, now) {
    const x = G.x, S = cfg(), old = x.last && x.last[t]; let L = inTeam(t); if (L.length > 1) L = L.filter(p => p !== old);
    const free = L.filter(p => p.cool < now && !p.idle), here = L.filter(p => !p.idle), pick = (free.length ? free : here.length ? here : L).map(p => [p.holds + Math.random() * 1.6, p]).sort((a, b) => a[0] - b[0])[0][1];      // 拿比較少次的人優先，才會每個人都玩到
    pick.holds++; (x.last = x.last || [])[t] = pick;
    const b = x.b[t] = { id: ++uid, p: pick, at: now, ms: Math.round(mix(S.fuse, (now - G.t0) / 1000 / S.sec) * 1000) };
    pick.c.send({ t: 'bomb', id: b.id, ms: b.ms, taps: S.taps });
  },
  tick(now) {
    each(t => { const x = G.x, b = x.b[t];
      if (b && (!b.p.c || b.p.team !== t)) x.b[t] = null;                  // 拿炸彈的人斷線，直接換人，不扣分
      else if (b && now > b.at + b.ms + 1200) bomb.boom(t, 0, now);           // 手機沒回報（螢幕關了），當作爆掉
      if (!x.b[t] && now >= x.wait[t] && online(t)) bomb.give(t, now); });
  },
  join(c, p) { const b = G.x.b[p.team]; if (b && b.p === p) c.send({ t: 'bomb', id: b.id, ms: Math.max(800, b.at + b.ms - Date.now()), taps: cfg().taps }); },
  msg(p, m, S, now) {
    const t = p.team, b = G.x.b[t]; if (!b || b.p !== p || m.id !== b.id) return;
    if (m.t === 'pass' && now - b.at > 120 && now < b.at + b.ms + 1200) { p.did = true; p.hit++; G.raw[t]++; G.x.pass[t]++; G.x.b[t] = null; toScreen({ t: 'ev', k: 'pass', team: t }); const n = online(t); if (n >= 4) bomb.give(t, now); else G.x.wait[t] = now + (4 - n) * 300; }      // 兩三個人的桌知道下一個就是自己，炸彈飛久一點才公平
    if (m.t === 'boom' && now > b.at + b.ms - 300) bomb.boom(t, m.n | 0, now);
  },
  boom(t, n, now) {
    const x = G.x, p = x.b[t].p; x.b[t] = null; x.wait[t] = now + 1300; x.boom[t]++; G.raw[t] -= cfg().cost; p.bad++; p.cool = now + 8000; if (!n) p.idle = true;      // 一下都沒點的人，可能沒在看，先跳過他
    toScreen({ t: 'ev', k: 'boom', team: t }); inTeam(t).forEach(q => q.c.send({ t: 'boomed', me: q === p, idle: p.idle }));
  },
  end() {
    const x = G.x, a = maxTeam(x.pass), w = maxTeam(x.boom), notes = [];
    if (a) notes.push({ ok: 1, text: `傳最多：第 ${a} 桌，${x.pass[a]} 次` }); if (w) notes.push({ text: `爆最多：第 ${w} 桌，${x.boom[w]} 次` });
    finish(byTeam(t => G.raw[t]), { pass: x.pass, boom: x.boom, notes }, p => ({ hit: p.hit, bad: p.bad, text: `你傳了 ${p.hit} 次，爆了 ${p.bad} 次<br>全桌傳 ${x.pass[p.team]} 次，爆 ${x.boom[p.team]} 次` }));
  }
};

/* ---------- 看顏色，別看字：題目一次給，手機自己計時 ---------- */
const color = {
  say: (t, d) => `平均對 ${r1(d.avg[t])} 題`,
  live: avgHit, heat: () => (Date.now() - G.t0) / G.x.total * 100,
  start(S, now) {
    const list = []; let at = 1000;
    for (let i = 0; i < S.n; i++) {
      let c; do { c = Math.floor(Math.random() * 3); } while (i > 1 && c === list[i - 1].c && c === list[i - 2].c);
      const w = Math.random() < .15 && i ? c : (c + 1 + Math.floor(Math.random() * 2)) % 3, ms = Math.round(mix(S.ms, i / Math.max(1, S.n - 1)));      // 偶爾字和顏色一樣，讓大家不敢只看反的
      list.push({ w, c, at, ms }); at += ms + S.gap;
    }
    G.x = { list, total: at, wrong: Array(S.n).fill(0) }; G.endAt = now + at + 900; push(); toAll({ t: 'color', list, ago: 0 });
  },
  resume(c) { c.send({ t: 'color', list: G.x.list, ago: Date.now() - G.t0 }); },
  join(c) { color.resume(c); },
  msg(p, m, S, now) {
    const q = G.x.list[m.i], e = now - G.t0; if (m.t !== 'c' || !q || p.ans.has(m.i) || ![0, 1, 2].includes(m.v) || e < q.at || e > q.at + q.ms + 2500) return;
    p.ans.add(m.i); p.did = true; if (m.v === q.c) p.hit++; else G.x.wrong[m.i]++;
  },
  end() {
    const s = byTeam(avgHit), W = G.x.wrong, i = W.indexOf(Math.max(...W)), N = ['紅', '黃', '藍'], q = G.x.list[i], n = G.x.list.length;
    finish(s, { avg: s, notes: W[i] ? [{ text: `最多人上當：第 ${i + 1} 題，${N[q.c]}色的「${N[q.w]}」，${W[i]} 人按錯` }] : [] }, p => ({ hit: p.hit, avg: s[p.team], text: `${n} 題答對 ${p.hit} 題，全桌平均 ${r1(s[p.team])} 題` }));
  }
};

/* ---------- 由小到大 ---------- */
const order = {
  say: (t, d) => `按對 ${G.raw[t]}，按錯 ${d.wrong[t]}`,
  live: t => G.raw[t], heat: () => (Date.now() - G.t0) / cfg().sec / 10, sub: t => { const d = G.x.d[t]; return !d ? '' : d.lock > Date.now() ? '按錯了' : d.last ? `剛按 ${d.last}` : ''; },
  // 每輪每桌發一樣多個號碼（看最少人的那桌，4～8 個），人多的桌輪流拿，人多人少才公平
  start(S, now) { const L = teams().map(online).filter(n => n); G.x = { d: [], wrong: zero(), k: Math.min(8, Math.max(4, L.length ? Math.min(...L) : 4)) }; G.endAt = now + S.sec * 1000; push(); last10(S.sec); },
  deal(t, now) {
    const S = cfg(), all = inTeam(t), ps = all.filter(p => !p.idle), L = (ps.length ? ps : all).map(p => [p.holds + Math.random() * .9, p]).sort((a, b) => a[0] - b[0]).slice(0, G.x.k).map(a => a[1]), nums = new Set(); while (nums.size < Math.min(L.length, S.max)) nums.add(1 + Math.floor(Math.random() * S.max));
    const N = [...nums], d = G.x.d[t] = { id: ++uid, cards: new Map(), who: new Set(L), n: L.length, k: 0, last: 0, lock: 0, at: now, dealt: now, next: 0 };
    L.forEach((p, i) => { if (N[i]) d.cards.set(p, N[i]); p.holds++; }); all.forEach(p => order.card(p));
  },
  card(p, extra) { const d = G.x.d[p.team]; if (p.c) p.c.send({ t: 'num', id: d.id, n: d.cards.get(p) || 0, last: d.last, left: d.cards.size, in: d.who.has(p), lock: Math.max(0, d.lock - Date.now()), ...extra }); },
  low: d => [...d.cards].sort((a, b) => a[1] - b[1])[0],
  take(t, now) { const d = G.x.d[t], [p, n] = order.low(d); d.cards.delete(p); d.last = n; d.at = now; if (!d.cards.size) d.next = now + 1000 + Math.max(0, G.x.k - d.n) * 400; return p; },      // 人少的桌一輪很快，發牌等久一點才公平
  tick(now) {
    each(t => { if (!online(t)) return; const d = G.x.d[t];
      if (!d || (!d.cards.size && now >= d.next)) return order.deal(t, now); if (!d.cards.size) return;
      const [p] = order.low(d), gone = !p.c || p.team !== t;
      if (gone ? now - d.at > 1500 : now - Math.max(d.at, d.lock) > cfg().skip * 1000) { order.take(t, now); p.idle = true; inTeam(t).forEach(q => order.card(q, { skip: q === p ? 2 : 1 })); } });      // 沒人按就跳過，不會卡住整桌
  },
  join(c, p) { if (G.x.d[p.team]) order.card(p); },
  msg(p, m, S, now) { if (m.t === 'num') order.judge(p, m.id, now, false); },
  judge(p, id, now, again) {
    const t = p.team, d = G.x.d && G.x.d[t]; if (G.ph !== 'play' || stage().type !== 'order' || !d || d.id !== id || !d.cards.has(p) || d.lock > now || now - d.dealt < 500) return;
    if (order.low(d)[0] === p) { order.take(t, now); d.k++; p.did = true; p.hit++; G.raw[t]++; toScreen({ t: 'ev', k: 'right', team: t, i: d.k, all: !d.cards.size }); return inTeam(t).forEach(q => order.card(q, { me: q === p })); }
    if (!again) return later(() => order.judge(p, id, Date.now(), true), .25);      // 兩個人幾乎同時按，網路可能先後顛倒，等一下再判
    d.lock = now + cfg().lock * 1000; p.bad++; G.x.wrong[t]++; toScreen({ t: 'ev', k: 'wrong', team: t }); inTeam(t).forEach(q => order.card(q, { bad: q === p ? 2 : 1 }));
  },
  end() {
    const x = G.x, w = maxTeam(x.wrong);
    finish(byTeam(t => G.raw[t]), { wrong: x.wrong, notes: w ? [{ text: `按錯最多：第 ${w} 桌，${x.wrong[w]} 次` }] : [] }, p => ({ hit: p.hit, bad: p.bad, text: `你按對 ${p.hit} 次，按錯 ${p.bad} 次<br>全桌按對 ${G.raw[p.team]} 次` }));
  }
};

const H = { race, blind, vote, bomb, color, order };
let tick = 0;
setInterval(() => {
  if (G.ph !== 'play') return; const h = H[stage().type];
  if (h.tick) h.tick(Date.now());
  if (G.endAt && Date.now() >= G.endAt) return h.end();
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
