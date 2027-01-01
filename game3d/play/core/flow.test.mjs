// 流程的測試，用假遊戲，所以跟真正的遊戲無關
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from './room.mjs';
import { Flow, TIME } from './flow.mjs';
import { SCENES } from './scenes.mjs';
import { side } from './winner.mjs';
import { tower, points, height, slots } from './tower.mjs';

// 假遊戲：按一下加一分，玩 5 秒
const fake = (id, o = {}) => ({
  id, name: '假的' + id, scene: 'doll', min: 1, modes: ['solo', 'team'], sec: 5, demo: 6, ...o,
  create({ sides }) { const s = {}; let t = 0; return { events: [], tick(dt) { t += dt; }, input(no) { s[no] = (s[no] || 0) + 1; }, drop() {}, bot() {}, tv: () => ({ t: Math.floor(t) }), phone: () => ({ panel: 'tap' }), get done() { return t >= 5; }, result: () => sides.map(x => ({ side: x.id, score: x.members.reduce((a, n) => a + (s[n] || 0), 0), text: '好' })), ...o.make?.() }; }
});
const quiet = f => { const e = console.error; console.error = () => {}; try { f(); } finally { console.error = e; } };
const ID = n => 'player0000000' + n, MID = SCENES.lobby.spawn[0];
function set(n, games = [fake('a'), fake('b')]) { const r = new Room(), f = new Flow(r, games, () => .5); for (let i = 1; i <= n; i++) r.join(ID(i), 'P' + i, 'boba'); return { r, f }; }
const run = (f, s) => { for (let i = 0; i < s * 60; i++) f.tick(1 / 60); };
const until = (f, phase, max = 60) => { for (let i = 0; i < max * 60; i++) { if (f.phase === phase) return; f.tick(1 / 60); } assert.fail('等不到 ' + phase + '，停在 ' + f.phase); };
const keys = (f, s) => s.split(' ').forEach(k => f.key(k));
const gains = f => Object.fromEntries(f.rows.map(r => [r.side, r.gain]));
const split = (r, n) => r.all.forEach((p, i) => { p.x = MID + (i < n ? -5 : 5); p.z = 3; p.y = 1.3; p.air = false; });      // 前 n 個人站紅隊那邊
function go(f) { keys(f, 'ok ok'); if (f.phase === 'pick') f.key('ok'); assert.equal(f.phase, 'demo'); }

test('選好之後，自己從示範一路跑到頒獎', () => {
  const { f } = set(3), seen = []; go(f); for (let i = 0; i < 120 * 60 && !(f.phase === 'final' && f.shown === 1); i++) { if (seen.at(-1) !== f.phase) seen.push(f.phase); f.tick(1 / 60); JSON.stringify([f.tv(), f.poses(), f.phone(1)]); }
  assert.deepEqual(seen, ['demo', 'count', 'play', 'win', 'result', 'demo', 'count', 'play', 'win', 'final']); assert.equal(f.room.scene, 'podium'); assert.equal(f.phone(1).again, true); assert.ok(!f.phone(2).again); f.key('ok'); assert.equal(f.phase, 'lobby'); assert.equal(f.room.scene, 'lobby');
});
test('玩完先看這一關誰贏：人還在場上，贏的人歡呼，平手一起，可以跳過', () => {
  const poses = () => [1, 2, 3].map(n => [n, n, 0, 0, 0, 0]), G = [fake('a', { make: () => ({ poses }) }), fake('b')], { r, f } = set(3, G); go(f); until(f, 'play'); f.input(2, {}); until(f, 'win'); assert.deepEqual(f.tv().won.map(w => [w.name, w.members]), [['P2', [2]]]); assert.equal(r.scene, 'doll', '還沒換場'); run(f, 1); assert.deepEqual(f.poses().map(p => [p[2] > 2, p[5]]), [[false, 0], [true, 5], [false, 0]], '贏的人站高高'); f.input(1, {}); assert.equal(f.phone(1).panel, 'info'); run(f, TIME.win - 1.2); assert.equal(f.phase, 'win'); run(f, .4); assert.equal(f.phase, 'result'); assert.equal(f.rows.find(x => x.side === 'p2').gain, 10);
  assert.equal(side([[1, 2]]), 0); assert.ok(Math.abs(side([[0, 0], [2, 0], [4, 0]])) < .01, '左右排開就從正面拍'); assert.ok(Math.abs(side([[-10, -3], [-10, 0], [-10, 3]]) + Math.PI / 2) < .01 && Math.abs(side([[10, -3], [10, 0], [10, 3]]) - Math.PI / 2) < .01, '前後排開就從場外那一側拍');
  const w = set(2); go(w.f); until(w.f, 'play'); w.f.input(1, {}); until(w.f, 'win'); const y = no => w.f.poses().find(p => p[0] === no)[2], y0 = [y(1), y(2)]; run(w.f, 1); assert.ok(y(1) - y0[0] > 2 && Math.abs(y(2) - y0[1]) < .1, '自由走的遊戲，贏的人一樣站上柱子');
  const t = set(3); go(t.f); until(t.f, 'win'); assert.equal(t.f.tv().won.length, 3); t.f.key('skip'); assert.equal(t.f.phase, 'result', '跳過的只有特寫，分數還在'); assert.equal(t.f.rows[0].gain, 10);
  const L = set(2, [fake('a')]); keys(L.f, 'ok left ok'); until(L.f, 'play'); L.f.input(2, {}); until(L.f, 'win'); L.r.leave(ID(2)); run(L.f, 32); assert.equal(L.f.phase, 'final', '贏的人走了也不會卡住'); JSON.stringify(L.f.tv());
});
test('選單：左右移動、確定、返回，房主的手機只是遙控器', () => {
  const { f } = set(2, [fake('a'), fake('b'), fake('big', { min: 5 })]); assert.equal(f.phone(1).start, true); assert.ok(!f.phone(2).start); f.key('ok'); assert.equal(f.phase, 'mode'); assert.equal(f.phone(1).panel, 'pad'); assert.equal(f.phone(2).panel, 'walk'); keys(f, 'left left'); assert.equal(f.cursor, 0); keys(f, 'right right'); assert.equal(f.cursor, 1); f.key('back'); assert.equal(f.phase, 'lobby');
  keys(f, 'ok left ok'); assert.equal(f.mode, 'solo'); assert.equal(f.phase, 'pick'); assert.equal(f.cursor, 3); assert.deepEqual(f.tv().cards.map(c => c.on), [1, 2, 0]); keys(f, 'left ok'); assert.ok(!f.tv().cards[2].on, '人數不夠的選不了'); keys(f, 'left left ok'); assert.deepEqual(f.tv().cards.map(c => c.on), [0, 1, 0]); f.key('ok'); assert.deepEqual(f.chosen.map(g => g.id), ['b', 'a'], '先選的先玩'); keys(f, 'right right right ok'); assert.equal(f.phase, 'demo'); assert.equal(f.meta.id, 'b');
});
test('沒有人、一個人分隊、沒選關卡都不能開始', () => {
  const e = set(0).f; e.key('ok'); assert.equal(e.phase, 'lobby'); const { f } = set(1); keys(f, 'ok right'); assert.equal(f.cursor, 0, '一個人不能分隊'); keys(f, 'ok left ok left ok right right ok'); assert.equal(f.phase, 'pick'); assert.equal(f.chosen.length, 0);
});
test('只有一關就不用選，玩完直接頒獎', () => { const { f } = set(2, [fake('a')]); keys(f, 'ok ok'); assert.equal(f.phase, 'demo'); until(f, 'play'); f.input(1, {}); until(f, 'final'); assert.equal(f.rows[0].side, 'p1'); assert.equal(f.rows[0].total, 10); });
test('選邊站：站哪一半就是哪一隊，有一邊沒人就等', () => {
  const { r, f } = set(5); keys(f, 'ok right ok ok'); assert.equal(f.phase, 'sides'); split(r, 5); run(f, TIME.sides + 3); assert.equal(f.phase, 'sides'); assert.deepEqual(f.count, [5, 0]); split(r, 3); run(f, .1); assert.equal(f.phase, 'demo'); assert.deepEqual(f.sides.map(s => s.members), [[1, 2, 3], [4, 5]]); assert.equal(f.phone(1).color, '#ff4d6a'); assert.equal(f.phone(5).color, '#2f8cff');
  until(f, 'play'); f.input(5, {}); until(f, 'result'); assert.deepEqual(gains(f), { red: 5, blue: 10 }); assert.equal(f.rows[0].side, 'red', '紅隊固定在左邊'); assert.equal(f.poses().length, 5);
});
test('選邊站：電腦玩家會自己分成兩邊，房主可以提早開始', () => { const r = new Room(), f = new Flow(r, [fake('a')], () => .5); r.join(ID(1), 'P1', 'boba'); for (let i = 0; i < 5; i++) r.bots(1); keys(f, 'ok right ok'); run(f, 6); const [a, b] = f.count; assert.ok(a >= 2 && b >= 2, `${a} 比 ${b}`); assert.equal(f.phase, 'sides'); f.key('ok'); run(f, .1); assert.equal(f.phase, 'demo'); });
test('亂七八糟的按鍵不會壞掉', () => { const { f } = set(2); for (const k of ['__proto__', null, {}, 5, undefined, 'constructor', 'pause', 'skip', 'home', 'back', 'left']) f.key(k); assert.equal(f.phase, 'lobby'); f.setReady(99); f.setReady(1); f.input(1, {}); assert.equal(f.ready.size, 0); });
test('第一次玩：示範不能被點掉，演完換大家試玩，試玩不算分', () => {
  const made = [], g = fake('a', { try: 3 }), create = g.create; g.create = o => { made.push(o.practice); const m = create(o); m.mode = o.mode; return m; };
  const { f } = set(2, [g]); go(f); assert.equal(f.phone(1).panel, 'info', '手機沒有按鈕，只能看電視'); f.setReady(1); f.setReady(2); run(f, 3); assert.equal(f.phase, 'demo'); assert.deepEqual(f.tv().ready, []);
  until(f, 'try'); assert.equal(made.at(-1), true); assert.equal(f.inst.mode, 'solo'); assert.equal(f.phone(1).panel, 'tap'); assert.equal(f.moving, true); assert.ok(f.tv().view); f.input(1, {}); f.input(1, {}); assert.equal(f.inst.result()[0].score, 2);
  until(f, 'count'); assert.equal(made.at(-1), false); assert.equal(f.inst.result()[0].score, 0, '試玩走的不算'); run(f, TIME.count + .1); assert.equal(f.phase, 'play'); f.input(2, {}); until(f, 'final'); assert.equal(f.rows[0].side, 'p2');
});
test('試玩：遊戲說夠了就提早結束，寫壞了就跳過這一關', () => {
  const { f } = set(1, [fake('a', { try: 50 })]); go(f); until(f, 'try'); const t = f.left; until(f, 'count', 8); assert.ok(f.left < t); quiet(() => { const b = set(1, [fake('x', { try: 5, make: () => ({ tick() { throw new Error('壞了'); } }) }), fake('b')]).f; go(b); until(b, 'try'); run(b, .1); assert.equal(b.meta.id, 'b'); });
});
test('玩過的人可以點滿一圈跳過教學，有新來的人就不行', () => {
  const { r, f } = set(2, [fake('a', { try: 4 })]); go(f); until(f, 'final'); run(f, 10); f.key('ok'); go(f); assert.equal(f.phone(1).panel, 'ready'); run(f, 1); f.setReady(1); run(f, 1); assert.equal(f.phase, 'demo', '少一個人就等'); assert.deepEqual(f.tv().ready, [1]); f.setReady(2); run(f, 1); assert.equal(f.phase, 'count', '試玩也跳過');
  until(f, 'final'); run(f, 10); f.key('ok'); r.join(ID(3), '新來的'); go(f); assert.equal(f.phone(1).panel, 'info'); f.setReady(1); f.setReady(2); f.setReady(3); run(f, 2); assert.equal(f.phase, 'demo'); until(f, 'try');
});
test('房主可以跳過教學，直接開始', () => { const { f } = set(2, [fake('a', { try: 4 })]); go(f); run(f, 1); assert.ok(f.phone(1).menu); f.key('skip'); assert.equal(f.phase, 'count'); const e = set(2, [fake('a', { try: 4 })]).f; go(e); until(e, 'try'); e.input(1, {}); e.key('skip'); assert.equal(e.phase, 'count'); assert.equal(e.inst.result()[0].score, 0); });
test('各自玩：名次、加分、最後一關雙倍', () => {
  const { f } = set(3); go(f); until(f, 'play'); f.input(2, {}); f.input(2, {}); f.input(3, {}); until(f, 'result'); assert.deepEqual(gains(f), { p2: 10, p3: 8, p1: 6 }); until(f, 'play'); f.input(1, {}); until(f, 'final'); assert.deepEqual(f.rows.map(r => [r.side, r.total]), [['p2', 26], ['p1', 26], ['p3', 24]], '同分時比第二名的次數');
});
test('只有正在玩的人送得進遊戲，中途加入的等下一關', () => {
  const { r, f } = set(1); go(f); f.input(1, {}); until(f, 'play'); r.join(ID(9), '晚到', 'dino'); assert.equal(f.phone(2).panel, 'info'); f.input(2, {}); f.input(2, {}); until(f, 'result'); assert.deepEqual(f.rows.map(r => [r.side, r.total]), [['p1', 10], ['p2', 0]], '晚到的人也有位置站'); assert.equal(f.poses().length, 2); until(f, 'play'); assert.equal(f.phone(2).panel, 'tap'); until(f, 'final'); assert.equal(f.rows.length, 2);
});
test('手機只是遙控器：玩的時候不送名次、分數、進度', () => { const { f } = set(2); go(f); for (const phase of ['count', 'play', 'result', 'final']) { until(f, phase); const s = JSON.stringify(f.phone(2)); assert.ok(!/total|gain|place|rows|name|分|名/.test(s), phase + ' ' + s); } });
test('房主斷線就換人，全部斷線會暫停，回來接著玩', () => {
  const { r, f } = set(2); assert.equal(r.leader, 1); go(f); until(f, 'play'); r.leave(ID(1)); assert.equal(r.leader, 2); r.leave(ID(2)); run(f, 8); assert.equal(f.phase, 'play'); assert.equal(f.paused, 'away'); r.join(ID(2), 'P2'); run(f, .1); assert.equal(f.paused, ''); until(f, 'result');
});
test('人都走光就回大廳', () => { const { r, f } = set(1); go(f); until(f, 'play'); r.leave(ID(1)); run(f, 32); assert.equal(f.phase, 'lobby'); });
test('暫停會停、跳過不給分', () => {
  const { f } = set(2); go(f); until(f, 'play'); f.key('pause'); run(f, 9); assert.equal(f.phase, 'play'); f.input(1, {}); f.key('pause'); f.key('skip'); assert.equal(f.phase, 'demo'); assert.equal(f.at, 1); assert.equal(f.paused, ''); until(f, 'final'); assert.deepEqual(f.rows.map(r => r.total), [20, 20]); const e = set(1, [fake('a')]).f; go(e); until(e, 'play'); e.key('skip'); assert.equal(e.phase, 'lobby');
});
test('一個遊戲寫壞了，跳過它，其他照玩', () => quiet(() => {
  const boom = () => { throw new Error('壞了'); }; for (const make of [() => ({ tick: boom }), () => ({ tv: boom }), () => ({ result: boom }), () => ({ input: boom }), () => ({ phone: boom })]) { const { f } = set(2, [fake('x', { make }), fake('b')]); go(f); for (let i = 0; i < 60 * 60 && f.phase !== 'final'; i++) { f.tick(1 / 60); f.tv(); f.phone(1); if (f.phase === 'play') f.input(1, {}); } assert.equal(f.phase, 'final'); }
  const { f } = set(2, [fake('x', { create: boom }), fake('b')]); go(f); until(f, 'final', 60);
}));
test('頒獎從第三名開始，還沒公布的不送給電視；被叫到的人跳上去', () => {
  const { f } = set(4, [fake('a')]); go(f); until(f, 'play'); for (const [no, n] of [[1, 4], [2, 3], [3, 2], [4, 1]]) for (let i = 0; i < n; i++) f.input(no, {}); until(f, 'final'); assert.deepEqual(f.tv().rows.map(r => r.place), [4]); assert.equal(f.tv().next, 3); assert.deepEqual(f.poses().sort((a, b) => a[1] - b[1]).map(p => p[0]), [1, 2, 3, 4], '排隊照編號，不能先看出名次'); run(f, TIME.reveal + .2); assert.equal(f.shown, 3); const mid = f.poses().find(p => p[0] === 3); assert.equal(mid[5], 2); assert.ok(mid[2] > 0); run(f, TIME.reveal * 2 + 1); const top = f.poses().sort((a, b) => b[2] - a[2])[0]; assert.equal(top[0], 1); assert.equal(top[5], 5);
});
test('長柱子：分數越多長越久，最後剛好是總分，10 個人也排得下', () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({ side: 'p' + i, members: [i + 1], gain: i % 11, total: 5 + i })); for (const r of rows) { assert.equal(points(rows, r, 0), r.total - r.gain); assert.equal(points(rows, r, 9), r.total); assert.ok(height(rows, r, 9) < 7.5); }
  const P = tower(rows, 2); assert.equal(P.length, 10); for (const p of P) assert.ok(p.every(Number.isFinite) && Math.abs(p[1]) < 14, String(p)); const S = slots(rows); for (let i = 0; i < 9; i++) assert.ok(S[i + 1].x - S[i].x >= S[i].w, '柱子不能疊在一起');
});
test('滿 10 人時角色和顏色都不重複，第 11 個人進不來', () => { const r = new Room(); for (let i = 1; i <= 10; i++) r.join(ID(i), ''); assert.equal(new Set(r.all.map(p => p.face)).size, 10); assert.equal(new Set(r.all.map(p => p.color)).size, 10); assert.equal(r.join(ID(11), ''), null); r.remove(ID(3)); const free = r.byNo(1), was = free.face; r.turn(free); assert.notEqual(free.face, was); assert.equal(new Set(r.all.map(p => p.face)).size, 9); });
test('用搖桿的遊戲：示範時不能先跑，開始後可以走', () => {
  const { r, f } = set(1, [fake('a')]); go(f); assert.equal(f.moving, false); run(f, 3); assert.ok(!r.byNo(1).air, '要站在地上'); until(f, 'play'); assert.equal(f.moving, true); const p = r.byNo(1), x = p.x; for (let i = 0; i < 30; i++) { r.input(p, 1, 0); f.tick(1 / 60); } assert.ok(p.x - x > 1);
});
test('有畫布的遊戲：由遊戲決定誰拿畫筆，換頁就是白紙，畫的時候會通知遊戲', () => {
  let inked = 0; const { r, f } = set(3, [fake('a', { scene: 'draw', make: () => ({ drawer: 2, page: 1, pen: [], ink() { inked++; } }) })]), line = { s: 1, c: 0, w: 0, p: [1, 2] };
  go(f); until(f, 'play'); run(f, .1); assert.equal(r.drawer, 2); assert.equal(f.draw(r.byNo(1), line), null); assert.ok(f.draw(r.byNo(2), line)); assert.equal(inked, 1); assert.equal(r.board.strokes.length, 1); r.remove(ID(3)); run(f, .1); assert.equal(r.drawer, 2); assert.equal(r.board.strokes.length, 1, '有人離開，圖還在');
  f.inst.drawer = 1; f.inst.page = 2; run(f, .1); assert.equal(r.drawer, 1); assert.equal(r.board.strokes.length, 0); f.inst.pen.push(line); run(f, .1); assert.equal(f.inked.length, 1);
});
test('遊戲開始時會知道誰勾了小朋友', () => { let got; const base = fake('a'), G = [{ ...base, create: o => { got = o.kids; return base.create(o); } }, fake('b')], r = new Room(), f = new Flow(r, G, () => .5); r.join(ID(1), 'P1', 'boba'); r.join(ID(2), 'P2', 'boba', false, true); go(f); until(f, 'play'); assert.deepEqual(got, [2]); });
