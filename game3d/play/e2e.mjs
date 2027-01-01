// 真的開伺服器、真的連線試一次。整套流程（--full）跑各自、分隊、10 支手機三段，加上測試階段的挑一個玩、你畫我猜、數動物、幫怪物取名字，七段同時跑，大約三分鐘，不用另外裝東西
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import WebSocket from 'ws';
const K = 'testkey', sleep = t => new Promise(r => setTimeout(r, t)), fails = [], ok = (n, v, x = '') => { console.log(v ? '✓' : '✗', n, x); if (!v) fails.push(n); };
const TEACH = 80000;      // 開始玩之前最久：選邊站 10、示範 40、試玩 20、倒數 5 秒
const until = async (what, f, ms = 200000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(30)) if (f()) return true; ok('等到「' + what + '」', false); return false; };

async function boot(port, ...more) { const p = spawn('node', [fileURLToPath(new URL('server.mjs', import.meta.url)), '--port', port, '--key', K, '--no-open', ...more], { stdio: ['ignore', 'pipe', 'pipe'] }); p.err = ''; p.stderr.on('data', d => { p.err += d; }); for (let i = 0; i < 100; i++) { try { await fetch(`http://localhost:${port}/`); return p; } catch { await sleep(100); } } throw new Error('伺服器沒有起來 ' + p.err); }
const link = (port, q = '') => new Promise((done, no) => { const w = new WebSocket(`ws://localhost:${port}/ws${q}`); w.say = o => w.send(JSON.stringify(o)); w.on('error', no); w.on('open', () => done(w)); });
async function tv(port) { const w = await link(port, '?k=' + K); w.seen = []; w.events = []; w.snaps = []; w.on('message', d => { const m = JSON.parse(d); if (m.t === 'f') { w.f = m; if (w.seen.at(-1) !== m.phase) w.seen.push(m.phase); } else if (m.t === 'r') w.r = m; else if (m.t === 's') { w.p = m.p; w.snaps.push(performance.now()); } else if (m.t === 'e') w.events.push(...m.list); }); return w; }
// 教學只有「各自」那一段整個看完，其他段房主按跳過，省時間
const skip = async (S, w) => { await until('示範', () => S.f.phase === 'demo', 20000); w.say({ t: 'key', k: 'skip' }); };
// 會自己玩的手機：玩過的關，示範時點滿一圈；綠燈一直點。greedy：連紅燈也點，被抓過一次才學乖
async function phone(port, n, name, o = {}) {
  const w = await link(port); w.rt = []; w.panels = new Set(); w.say({ t: 'join', id: 'e2eplayer0000' + n, name, face: 'boba', kid: !!o.kid }); w.said = new Set(); let mark, at = 0;
  w.on('message', d => { const m = JSON.parse(d); if (m.t === 'p') w.rt.push(performance.now() - m.n); if (m.t !== 'you') return; w.you = m; if (m.feel === 'bad') o.greedy = false; w.said.add(JSON.stringify(m)); w.panels.add(m.panel); if (m.mark !== mark) { mark = m.mark; at = performance.now(); } if (m.panel === 'ready' && !m.ready && !o.lazy) w.say({ t: 'ready' }); });
  w.timer = setInterval(() => { if (w.readyState !== 1) return clearInterval(w.timer); if (w.you?.panel === 'tap' && (o.greedy || ['點！', '衝！', '轉！', '加油'].includes(w.you.big))) w.say({ t: 'g', m: { k: 'tap', n: 1, mark, age: performance.now() - at } }); }, 130); return w;
}

async function whole(port, mode) {
  const sv = await boot(port, '--full'), T = `[${mode === 'team' ? '分隊' : '各自'}] `, S = await tv(port);
  if (mode === 'solo') {
    const get = p => fetch(`http://localhost:${port}${p}`).then(r => r.status); ok('沒有金鑰打不開電視和測試台', await get('/host') === 404 && await get('/screen') === 404 && await get('/screen?k=x') === 404);
    ok('奇怪的網址拿不到東西', (await Promise.all(['/glb/../../package.json', '/glb/constructor.glb', '/faces/..%2f..%2fx.webp', '/cover/..%2fdoll%2frules.webp', '/cover/__proto__.webp', '/%ff', '/constructor'].map(get))).every(s => s >= 400)); ok('該有的都拿得到', (await Promise.all(['/', '/phone.js', '/screen.js', '/faces/boba.webp', '/glb/boba.glb', '/cover/doll.webp', '/screen?k=' + K, '/host?k=' + K].map(get))).every(s => s === 200));
    await new Promise(r => { const s = net.connect(port, 'localhost', () => s.write('GET // HTTP/1.1\r\nHost: x\r\n\r\n')); s.on('data', () => { s.destroy(); r(); }); s.on('error', r); s.on('close', r); });
  }
  const a = await phone(port, 1, '小安'), b = await phone(port, 2, '<b>阿凱', { greedy: true }); await until('兩個人加入', () => a.you && b.you); S.say({ t: 'bot', v: 1 }); S.say({ t: 'bot', v: 1 }); await until('四個人', () => S.r.list.length === 4);
  ok(T + '第一個加入的是房主', a.you.leader && !b.you.leader); b.say({ t: 'key', k: 'ok' }); b.say({ t: 'scene', v: 'podium' }); await sleep(200); ok(T + '不是房主不能開始，手機也不能冒充電視', S.f.phase === 'lobby' && S.r.scene === 'lobby');
  for (const m of ['null', '[]', '{"t":"__proto__"}', '{"t":"team","v":9}', '{"t":"g"}', '{"t":"join","id":{}}', '{"t":"i","x":"a","y":null}', 'xx']) b.send(m);
  const x0 = S.p.find(q => q[0] === 1)[1]; for (let i = 0; i < 8; i++) { a.say({ t: 'i', x: 1, y: 0 }); await sleep(60); } ok(T + '大廳可以用搖桿走', Math.abs(S.p.find(q => q[0] === 1)[1] - x0) > .5); a.say({ t: 'i', x: 0, y: 0 });
  const face = S.r.list[0].face; a.say({ t: 'face' }); await until('換角色', () => S.r.list[0].face !== face); ok(T + '可以換角色', true);
  // 房主的手機當遙控器，看著電視選
  a.say({ t: 'key', k: 'ok' }); await until('選玩法', () => S.f.phase === 'mode' && a.you.panel === 'pad'); ok(T + '只有房主的手機變成選單遙控器', b.you.panel === 'walk'); a.say({ t: 'key', k: mode === 'team' ? 'right' : 'left' }); a.say({ t: 'key', k: 'ok' }); await sleep(150); await only(S, a, 'doll');
  if (mode === 'team') {
    await until('選邊站', () => S.f.phase === 'sides'); const team = () => S.r.list.find(p => p.no === 2).team, was = team(), x = () => S.p.find(q => q[0] === 2)[1], go = setInterval(() => { b.say({ t: 'i', x: was ? -1 : 1, y: 0 }); b.say({ t: 'b' }); }, 60); await until('走到另一邊', () => team() !== was, 8000); clearInterval(go); b.say({ t: 'i', x: 0, y: 0 }); ok(T + '走到另一邊就換隊，手機也跟著變色', x() !== undefined && await until('變色', () => b.you.color === (was ? '#ff4d6a' : '#2f8cff'), 2000));
  }
  if (mode === 'team') await skip(S, a); else { await until('試玩', () => S.f.phase === 'try', TEACH); ok(T + '第一次玩不能跳過示範', !a.panels.has('ready') && !b.panels.has('ready')); await until('試玩的按鈕', () => a.you.panel === 'tap', 2000); ok(T + '試玩時手機可以按', true); }
  if (!await until('開始玩', () => S.f.phase === 'play', TEACH)) return sv.kill();
  await sleep(2500); b.close(); await until('斷線', () => S.r.list.find(p => p.no === 2).off); const c = await phone(port, 2, '<b>阿凱', { greedy: true }); await until('連回來', () => c.you); ok(T + '斷線連回來是同一個人，接著玩', !S.r.list.find(p => p.no === 2).off && c.you.panel === 'tap' && S.r.list.length === 4);
  const d = await phone(port, 3, '晚到'); await until('晚到的人', () => d.you); ok(T + '中途加入的人先看電視', d.you.panel === 'info'); await until('有人被抓', () => S.events.some(e => e.k === 'caught')); await until('頒獎開始', () => S.f.phase === 'final'); ok(T + '還沒公布的名次不會先送出去', S.f.shown === 1 || !S.f.rows.some(r => r.place === 1));
  ok(T + '紅燈亂點的人被抓過', S.events.some(e => e.k === 'caught' && e.no === 2)); 
  await until('頒獎', () => S.f.phase === 'final' && S.f.shown === 1); ok(T + '自己從大廳跑到頒獎', S.seen.join() === (mode === 'team' ? 'lobby,mode,pick,sides,demo,count,play,win,final' : 'lobby,mode,pick,demo,try,count,play,win,final'), S.seen.join(' → ')); ok(T + '每一邊都有成績', S.f.rows.length === (mode === 'team' ? 2 : 5) && S.f.rows.filter(r => r.total > 0).length >= (mode === 'team' ? 2 : 4), S.f.rows.map(r => `${r.place}.${r.name} ${r.total}`).join('｜'));
  ok(T + '手機只收到按鈕，沒有名次和分數', [...a.said, ...c.said].every(s => !/"(rows|total|gain|place|name|view)"/.test(s))); await until('再玩', () => a.you.again, 3000); ok(T + '房主可以按再玩', a.you.again && !c.you.again); a.say({ t: 'key', k: 'ok' }); await until('回大廳', () => S.f.phase === 'lobby'); ok(T + '可以再玩一次', S.r.scene === 'lobby');
  ok(T + '伺服器沒有出錯', sv.exitCode === null && !sv.err, sv.err.slice(0, 300)); sv.kill();
}
// 測試階段的選單：移到這個遊戲，按確定
function choose(S, w, id) { const key = k => w.say({ t: 'key', k }); for (const c of S.f.cards) key('left'); for (let i = S.f.cards.findIndex(c => c.id === id); i > 0; i--) key('right'); key('ok'); }
// 測試階段：挑一個遊戲，玩完回來挑下一個
async function single(port) {
  const sv = await boot(port), T = '[挑一個] ', S = await tv(port), a = await phone(port, 1, '小安'); await until('加入', () => a.you); a.say({ t: 'key', k: 'ok' });
  await until('挑遊戲', () => S.f.phase === 'pick' && a.you.panel === 'pad'); ok(T + '一進去就看到所有遊戲', S.f.one && S.f.cards.length > 0 && S.f.cards.every(c => c.name)); choose(S, a, 'doll');
  await skip(S, a); await until('玩', () => S.f.phase === 'play'); a.say({ t: 'key', k: 'home' }); await until('離開後回來挑', () => S.f.phase === 'pick', 3000); ok(T + '玩到一半可以離開，回來挑別的', S.r.scene === 'lobby');
  a.say({ t: 'key', k: 'ok' }); await skip(S, a); await until('再玩一次', () => S.f.phase === 'play'); await until('誰贏了', () => S.f.phase === 'win'); ok(T + '玩完先看誰贏', S.f.won.length === 1 && S.f.won[0].name === '小安'); await until('名次', () => S.f.phase === 'rank'); ok(T + '再看這個遊戲的名次和成績', S.f.rows.length === 1 && S.f.rows[0].place === 1 && /^[\d.]+( 秒|%)$/.test(S.f.rows[0].text), S.f.rows[0]?.text); await until('玩完回來挑', () => S.f.phase === 'pick'); ok(T + '玩完回來挑遊戲，不累加、不頒獎', !S.seen.includes('result') && !S.seen.includes('final'), S.seen.join(' → '));
  S.seen.length = 0; a.say({ t: 'key', k: 'ok' }); await until('玩過的人跳過教學', () => S.f.phase === 'play', 15000); ok(T + '玩過一次就能點滿一圈，跳過示範和試玩', a.panels.has('ready') && !S.seen.includes('try'), S.seen.join(' → '));
  clearInterval(a.timer); ok(T + '伺服器沒有出錯', sv.exitCode === null && !sv.err, sv.err.slice(0, 300)); sv.kill();
}
// 在選關卡的畫面只留一個遊戲
async function only(S, w, id) { if (S.f.phase !== 'pick') return; const key = k => w.say({ t: 'key', k }); for (const c of S.f.cards) key('left'); for (const c of S.f.cards) { if (c.id !== id && c.on) key('ok'); key('right'); } await until('只選一個', () => S.f.cards.every(c => !c.on === (c.id !== id))); key('ok'); }
// 數動物：兩支手機數一場，一個全對、一個少報，看分數和加倍對不對
async function animals(port) {
  const sv = await boot(port), S = await tv(port), T = '[數動物] ', L = [await phone(port, 1, '小安'), await phone(port, 2, '阿凱')]; await until('加入', () => L.every(w => w.you)); const key = k => L[0].say({ t: 'key', k }), act = (w, m) => w.say({ t: 'g', m }); key('ok'); await until('挑遊戲', () => S.f.phase === 'pick'); choose(S, L[0], 'count'); await until('選玩法', () => S.f.phase === 'mode'); key('left'); key('ok'); await until('示範', () => S.f.phase === 'demo' && S.f.game === 'count'); key('skip');
  const step = (r, s) => until(`第 ${r} 題 ${s}`, () => S.f.view?.step === s && S.f.view.round === r, 40000); let leak = false, good = true;
  for (let r = 1; r <= 2; r++) {
    if (!await step(r, 'run')) break; const v = S.f.view, n = v.herd.filter(h => h[0] === v.kind).length + v.herd.filter(h => h[4] === v.kind).length; for (let i = 1; i <= n; i++) act(L[0], { k: 'set', v: i }); act(L[1], { k: 'set', v: n - 3 }); if (r === 2) act(L[0], { k: 'star' }); await step(r, 'fix'); leak ||= 'n' in S.f.view || 'nums' in S.f.view; await until('數字有到', () => L[0].you.n === n && L[1].you.n === n - 3); for (const w of L) act(w, { k: 'ok' });
    await step(r, 'result'); const g = no => S.f.view.gain.find(x => x[0] === no)[1]; good &&= S.f.view.n === n && g(1) === [10, 26][r - 1] && g(2) === 0;
  }
  ok(T + '公布前沒有洩漏答案', !leak); ok(T + '答對 10 分，連對加倍 26 分，差三隻 0 分', good); key('home'); ok(T + '離開後回來挑遊戲', await until('回來挑', () => S.f.phase === 'pick', 3000)); ok(T + '伺服器沒有出錯', sv.exitCode === null && !sv.err, sv.err.slice(0, 300)); sv.kill();
}
// 你畫我猜：兩支手機輪流畫和猜，中間斷線一次
async function picture(port) {
  const sv = await boot(port), S = await tv(port), T = '[你畫我猜] ', ink = []; let all = 0; S.on('message', d => { const m = JSON.parse(d); if (m.t === 'd') { if (m.all) { ink.length = 0; all++; } ink.push(...m.list); } }); let L = [await phone(port, 1, '小安'), await phone(port, 2, '阿凱')]; await until('加入', () => L.every(w => w.you)); const key = k => L[0].say({ t: 'key', k }); key('ok'); await until('挑遊戲', () => S.f.phase === 'pick'); choose(S, L[0], 'draw'); await until('選玩法', () => S.f.phase === 'mode'); key('left'); key('ok'); await until('示範', () => S.f.phase === 'demo' && S.f.game === 'draw'); key('skip');
  const act = (w, m) => w.say({ t: 'g', m }), step = (r, s) => until(`第 ${r} 題 ${s}`, () => S.f.view?.step === s && S.f.view.round === r, 30000); let seenAnswer = false, turns = new Set();
  for (let r = 1; r <= 4; r++) {
    if (!await step(r, 'pick')) break; let d = L[S.f.view.drawer - 1], g = L[2 - S.f.view.drawer]; turns.add(S.f.view.drawer); await until('選題', () => d.you.panel === 'choice'); act(d, { k: 'pick', i: r % 3 }); await step(r, 'draw'); await until('畫板', () => d.you.panel === 'draw' && g.you.panel === 'guess'); const w = d.you.word;
    if (r === 1) ok(T + '換人畫就是一張白紙', ink.length === 0); d.say({ t: 'd', s: 1, c: 1, w: 0, p: [100, 100, 500, 500] }); g.say({ t: 'd', s: 1, c: 2, w: 0, p: [0, 0, 9, 9] }); await until('電視收到筆畫', () => ink.length); await sleep(120);
    if (r === 1) { ok(T + '只有輪到的人能畫', ink.length === 1 && ink[0].p.join() === '100,100,500,500'); d.close(); let back = null; d = L[S.f.view.drawer - 1] = await link(port); d.on('message', x => { const m = JSON.parse(x); if (m.t === 'you') d.you = m; if (m.t === 'ink') back = m.list; }); d.say({ t: 'join', id: 'e2eplayer0000' + S.f.view.drawer, name: 'x' }); await until('連回來接著畫', () => back && d.you?.panel === 'draw', 5000); ok(T + '畫到一半斷線，回來圖還在', back?.length === 1 && d.you.word === w); }
    seenAnswer ||= JSON.stringify(S.f.view).includes(w) || JSON.stringify(g.you).includes(w); const n = g.you.n; act(g, { k: 'say', v: '大笨蛋' }); await until('猜錯', () => g.you.n > n); await sleep(450); act(g, { k: 'say', v: '是' + w + '！' }); if (!await until('猜對', () => g.you.ok || S.f.view.step === 'show', 3000)) break; await step(r, 'show'); if (r === 1) { ok(T + '公布答案和分數', S.f.view.answer === w && S.f.view.gain.find(x => x[0] === S.f.view.drawer)[1] >= 10 && S.f.view.gain.some(x => x[1] === 10)); }
  }
  ok(T + '兩個人都畫過', turns.size === 2); ok(T + '公布前電視和猜的人都看不到答案', !seenAnswer); await until('畫展', () => S.f.view?.step === 'wall', 30000); ok(T + '玩完有畫展，然後回來挑遊戲', await until('回來挑', () => S.f.phase === 'pick', 30000)); ok(T + '伺服器沒有出錯', sv.exitCode === null && !sv.err, sv.err.slice(0, 300)); sv.kill();
}
// 幫怪物取名字：兩支手機玩完一整場，大人全對、勾了小朋友的那支故意選錯。看選項、分數、換頭對不對，答案有沒有先跑到電視
async function monsters(port) {
  const sv = await boot(port), S = await tv(port), T = '[怪物] ', L = [await phone(port, 1, '爸爸'), await phone(port, 2, '小安', { kid: true })]; await until('加入', () => L.every(w => w.you)); const key = k => L[0].say({ t: 'key', k }), act = (w, m) => w.say({ t: 'g', m }); key('ok'); await until('挑遊戲', () => S.f.phase === 'pick'); choose(S, L[0], 'monster'); await until('選玩法', () => S.f.phase === 'mode'); key('left'); key('ok'); await until('示範', () => S.f.phase === 'demo' && S.f.game === 'monster'); key('skip');
  const met = new Map(), step = (r, s) => until(`第 ${r} 段 ${s}`, () => S.f.view?.step === s && S.f.view.round === r, 30000), same = (o, n) => o[0][1] === n[0] && o[1][1] === n[1]; let leak = false, good = true, few = true, mixed = 0, asked = 0;
  for (const [i, kind] of ['new', 'new', 'ask', 'new', 'ask', 'new', 'ask', 'new', 'ask', 'mix', 'mix2'].entries()) {
    const r = i + 1; if (kind === 'new') {
      const won = [];      // 特色：兩個人投一樣的；稱呼：投不一樣的，抽到誰都可以
      for (const [h, at] of [['trait', [1, 1]], ['title', [0, 2]]]) { if (!await step(r, h)) break; const pre = S.f.view; leak ||= 'votes' in pre || pre.name.length !== won.length; await until('選項發到手機', () => L.every(w => w.you.panel === 'choice' && w.you.options[0].label === pre.offer[0])); good &&= L.every(w => w.you.options.map(o => o.label).join() === pre.offer.join()); L.forEach((w, n) => act(w, { k: 'pick', i: at[n] })); if (!await step(r, h === 'trait' ? 'half' : 'name')) break; const v = S.f.view; good &&= at.includes(v.win) && v.name.at(-1) === pre.offer[v.win]; won.push(v.name.at(-1)); }
      met.set(S.f.view.id, won); continue;
    }
    if (!await step(r, 'ask')) break; await until('綽號發到手機', () => L.every(w => w.you.panel === 'combo' && w.you.page === r)); const v = S.f.view, name = [met.get(v.id)[0], met.get(v.body)[1]], O = L.map(w => w.you.options); asked++; mixed += v.id !== v.body; leak ||= 'name' in v || 'said' in v || 'kid' in S.r.list[1]; few &&= O[0].length === 4 && O[1].length === 3 && O.every(o => o.filter(x => same(x, name)).length === 1);
    act(L[0], { k: 'pick', i: O[0].findIndex(o => same(o, name)) }); act(L[1], { k: 'pick', i: O[1].findIndex(o => !same(o, name)) }); if (!await step(r, 'result')) break; const g = no => S.f.view.gain.find(x => x[0] === no)[1], x = kind === 'mix2' ? 2 : 1; good &&= S.f.view.name.join() === name.join() && g(1) === 10 * x && [0, 3 * x].includes(g(2));
  }
  ok(T + '大家看一樣的選項，最多票的變成綽號，全對 10 分，最後一題兩倍', good && asked === 6, `問了 ${asked} 題`); ok(T + '大人四個選項、小朋友三個，答案都剛好一個', few); ok(T + '最後兩題是頭身對調', mixed === 2); ok(T + '公布前電視沒有答案，也看不出誰是小朋友', !leak); ok(T + '玩完有總結，然後回來挑遊戲', await until('總結', () => S.f.view?.step === 'end', 9000) && await until('回來挑', () => S.f.phase === 'pick', 30000)); ok(T + '伺服器沒有出錯', sv.exitCode === null && !sv.err, sv.err.slice(0, 300)); sv.kill();
}
// 10 支手機同時操作，量伺服器跟不跟得上
async function crowd(port) {
  const sv = await boot(port, '--full'), S = await tv(port), L = await Promise.all(Array.from({ length: 10 }, (_, i) => phone(port, 100 + i, 'L' + i, { greedy: true }))); await until('10 人加入', () => S.r.list.length === 10);
  ok('第 11 個人進不來', await new Promise(async r => { const w = await link(port); w.on('message', m => JSON.parse(m).t === 'full' && r(true)); w.say({ t: 'join', id: 'e2eplayer0000999', name: 'x' }); setTimeout(() => r(false), 1500); }));
  const boss = L.find(w => w.you.leader); for (const k of ['ok', 'left', 'ok']) boss.say({ t: 'key', k }); await sleep(150); await only(S, boss, 'doll'); await skip(S, boss); await until('10 人開始玩', () => S.f.phase === 'play', TEACH);
  S.snaps.length = 0; const t0 = performance.now(); for (const w of L) w.rt.length = 0; for (let i = 0; i < 50; i++) { for (const w of L) w.say({ t: 'p', n: performance.now(), r: 5 }); await sleep(100); }
  const el = (performance.now() - t0) / 1000, gap = S.snaps.slice(1).map((v, i) => v - S.snaps[i]).sort((x, y) => x - y), rt = L.flatMap(w => w.rt).sort((x, y) => x - y); ok('10 支手機一起玩，每秒更新約 60 次', S.snaps.length / el > 55, `${(S.snaps.length / el).toFixed(1)} 次/秒，間隔 95% ${gap[gap.length * .95 | 0].toFixed(1)} 毫秒，來回 95% ${rt[rt.length * .95 | 0].toFixed(1)} 毫秒`);
  for (const w of L) clearInterval(w.timer); ok('10 支手機時伺服器沒有出錯', sv.exitCode === null && !sv.err, sv.err.slice(0, 300)); sv.kill();
}
await Promise.all([whole(8123, 'solo'), whole(8124, 'team'), crowd(8125), single(8126), picture(8127), animals(8128), monsters(8129)]); console.log(fails.length ? '失敗：' + fails.join('、') : '全部通過'); process.exit(fails.length ? 1 : 0);
