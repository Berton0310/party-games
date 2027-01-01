// 木頭人規則的驗收（來回偷糖果版）。做規則的人不能改這個檔
import test from 'node:test';
import assert from 'node:assert/strict';
import game from './rules.mjs';

const LEG = 130, TAP = 50 / LEG;                   // 單程幾下；點一下是全程的百分之幾。拿到糖剛好 50
const solo = n => Array.from({ length: n }, (_, i) => ({ id: 's' + (i + 1), members: [i + 1] }));
const T = [{ id: 'red', members: [1, 2, 3] }, { id: 'blue', members: [4, 5] }];
const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];

// 模擬一場：幫忙記時間、現在的燈亮多久、發生過什麼事
class Sim {
  constructor(sides, seed = 1, o = {}) { this.g = game.create({ sides, random: seeded(seed), mode: sides[0].id === 'red' ? 'team' : 'solo', practice: false, ...o }); this.t = 0; this.since = 0; this.log = []; this.lights = []; this.v = this.g.tv(); this.light = this.v.light; }
  tick() {
    this.g.tick(1 / 60); this.t += 1 / 60; this.since += 1 / 60; this.v = this.g.tv();
    for (const e of this.g.events.splice(0)) this.log.push({ ...e, t: this.t, since: this.since, light: e.light || this.v.light, mark: this.v.mark });
    if (this.v.light !== this.light) { this.lights.push([this.light, this.since]); this.light = this.v.light; this.since = 0; }
  }
  run(sec, each) { for (let i = 0; i < Math.round(sec * 60); i++) { each?.(i); this.tick(); } return this; }
  until(ok, max = 60, each) { for (let i = 0; i < max * 60; i++) { if (ok()) return this; each?.(i); this.tick(); } assert.fail('等不到 ' + ok); }
  next(light) { return this.until(() => this.light !== light, 20).until(() => this.light === light, 20); }
  who(no) { return this.v.players.find(p => p.no === no); }
  pct(no) { return this.who(no).pct; }
  pose(no) { return this.g.poses().find(p => p[0] === no); }
  act(no) { return this.pose(no)[5]; }
  got(k, no) { return this.log.filter(e => e.k === k && (no === undefined || e.no === no)); }
  tap(no, n = 1, age = this.since * 1000) { this.g.input(no, { k: 'tap', n, mark: this.g.phone(no).mark, age }); }
  walk(no, pct) { return this.until(() => this.pct(no) >= pct, 140, i => { if (this.light === 'green' && i % 6 === 0) this.tap(no); }).run(.4); }   // 照規矩走到某個地方
  caught(no) { if (this.light !== 'red' || this.since > 1) this.next('red'); this.until(() => this.since >= .8); this.tap(no); this.tick(); return this.who(no).pen; }
  bots(nos) { return this.until(() => this.g.done, 155, () => { for (const n of nos) this.g.bot(n, 1 / 60); }); }
}
const find = (what, f, max = 200) => { for (let s = 1; s < max; s++) { const r = f(s); if (r) return r; } assert.fail('試了很多次都沒有：' + what); };
const withPenalty = (kind, pct = 15) => find('懲罰 ' + kind, s => { const m = new Sim(solo(2), s).walk(1, pct), before = m.pct(1); return m.caught(1)?.k === kind && { m, before }; });      // 先走一段再被抓
const withItem = kind => find('道具 ' + kind, s => { const m = new Sim(solo(2), s); m.until(() => m.got('item', 1).length, 60, i => { if (m.light === 'green' && i % 6 === 0) m.tap(1); }); return m.got('item', 1)[0].item === kind && m; });
const clean = o => JSON.parse(JSON.stringify(o));

test('介紹資料齊全', () => {
  assert.equal(game.id, 'doll'); assert.equal(game.scene, 'doll'); assert.deepEqual(game.modes, ['solo', 'team']); assert.equal(game.sec, 150); assert.equal(game.min, 1); assert.equal(game.demo, 34); assert.equal(game.try, 14);
});

// ---- 燈 ----
test('從綠燈開始，燈照 綠→黃→紅→綠 換，每次換 mark 都不一樣，dur 是這個燈會亮幾秒', () => {
  const m = new Sim(solo(1)), marks = new Set([JSON.stringify(m.g.phone(1).mark)]), durs = [m.v.dur]; assert.equal(m.light, 'green'); let n = 0;
  m.run(90, () => { if (m.lights.length !== n) { n = m.lights.length; marks.add(JSON.stringify(m.g.phone(1).mark)); durs.push(m.v.dur); } });
  m.lights.forEach(([l, sec], i) => { assert.equal(l, ['green', 'yellow', 'red'][i % 3]); assert.ok(Math.abs(sec - durs[i]) < .05, `${l} 說 ${durs[i]} 秒，實際 ${sec}`); const [lo, hi] = { green: [1.8, 4.8], yellow: [.8, .8], red: [2, 3.5] }[l]; assert.ok(sec > lo - .05 && sec < hi + .05, l + ' ' + sec); });
  assert.ok(marks.size >= m.lights.length); const G = m.lights.filter(x => x[0] === 'green').map(x => x[1]); assert.ok(Math.max(...G) - Math.min(...G) > 1.2, '綠燈長短要差很多，唸的快慢才聽得出來');
});
test('紅燈前一定有 0.8 秒黃燈，紅燈至少 2 秒，不管誰按了什麼', () => {
  for (const sides of [solo(8), solo(3), T]) for (let s = 1; s <= 3; s++) { const m = new Sim(sides, s).bots(sides.flatMap(x => x.members)); m.lights.forEach(([l, sec], i) => { if (l !== 'red') return; assert.equal(m.lights[i - 1][0], 'yellow'); assert.ok(m.lights[i - 1][1] > .75, '黃燈 ' + m.lights[i - 1][1]); assert.ok(sec > 1.95, '紅燈 ' + sec); }); }
});

// ---- 走路 ----
test('點就往前，停手就停', () => {
  const m = new Sim(solo(1)); m.run(.5); assert.equal(m.pct(1), 0); m.run(1, i => { if (i % 6 === 0) m.tap(1); }); assert.equal(m.act(1), 1);
  m.run(.4); const a = m.pct(1); assert.ok(Math.abs(a - 10 * TAP) < .5, String(a)); assert.notEqual(m.act(1), 1); m.run(.4); assert.ok(Math.abs(m.pct(1) - a) < .2);
});
test('點再快也有上限，一秒最多算 8 下，一次送很多下沒有用', () => { const m = new Sim(solo(1)); m.run(1, () => m.tap(1, 1000)); m.run(.3); assert.ok(m.pct(1) <= 17.5 * TAP, String(m.pct(1))); assert.ok(m.pct(1) > 7 * TAP); });
test('亂送的東西不會壞掉', () => {
  const m = new Sim(solo(2)); const bad = [null, undefined, 5, 'x', [], {}, { k: 'tap' }, { k: 'tap', n: NaN }, { k: 'tap', n: -5 }, { k: 'tap', n: Infinity, mark: {} }, { k: 'tap', n: '9', age: 'x' }, { k: 'zzz', n: 1 }, { k: 'tap', n: 1, mark: [], age: NaN }];
  m.run(20, i => { m.g.input(1, bad[i % bad.length]); m.g.input(99, { k: 'tap', n: 1 }); }); for (const p of m.g.poses()) assert.ok(p.every(Number.isFinite), String(p)); assert.ok(m.pct(1) >= 0 && m.pct(1) <= 100); assert.equal(m.pct(2), 0); assert.deepEqual(clean([m.g.tv(), m.g.phone(1)]), [m.g.tv(), m.g.phone(1)]);
});

// ---- 網路慢也不會冤枉人 ----
test('看到紅燈 0.6 秒內點的不算違規，也不會前進', () => { const m = new Sim(solo(1)).walk(1, 8).next('red'); m.run(.5); const a = m.pct(1); m.tap(1); m.run(.3); assert.equal(m.who(1).pen, null); assert.ok(m.pct(1) - a < .2); });
test('紅燈前點的、因為網路慢才送到，不算違規', () => { const m = new Sim(solo(1)).walk(1, 8); m.until(() => m.light === 'yellow'); const mark = m.g.phone(1).mark; m.until(() => m.light === 'red').run(1); const a = m.pct(1); m.g.input(1, { k: 'tap', n: 2, mark, age: 700 }); m.run(.3); assert.equal(m.who(1).pen, null); assert.ok(m.pct(1) - a < .2); });
test('一直拿舊的 mark 來騙，紅燈 1.5 秒後照抓', () => { const m = new Sim(solo(1)).walk(1, 8); m.until(() => m.light === 'yellow'); const mark = m.g.phone(1).mark; m.until(() => m.light === 'red').run(1.7); m.g.input(1, { k: 'tap', n: 1, mark, age: 10 }); m.tick(); assert.ok(m.who(1).pen); });
test('手機亂報時間，紅燈剛亮也不會被冤枉', () => { const m = new Sim(solo(1)).walk(1, 8).next('red'); m.run(.3); m.tap(1, 1, 5000); m.tick(); assert.equal(m.who(1).pen, null); });

// ---- 懲罰 ----
test('紅燈還在點會被抓，送出 caught，一次紅燈只抓一次', () => { const m = new Sim(solo(2), 3).walk(1, 12); assert.ok(m.caught(1)); m.until(() => m.light !== 'red', 9, i => { if (i % 6 === 0) m.tap(1); }); const c = m.got('caught'); assert.equal(c.length, 1); assert.equal(c[0].no, 1); assert.ok(['stand', 'slip', 'slow', 'dizzy'].includes(c[0].pen)); assert.equal(m.who(2).pen, null); });
test('被抓的懲罰四種都抽得到，不會抽到香蕉皮', () => { const got = new Set(); for (let s = 1; s < 60; s++) got.add(new Sim(solo(1), s).walk(1, 10).caught(1).k); assert.deepEqual([...got].sort(), ['dizzy', 'slip', 'slow', 'stand']); });
test('罰站：綠燈後定住 3 秒，紅燈時不倒數', () => { const { m, before } = withPenalty('stand'); m.run(.5); assert.ok(m.who(1).pen.left > 2.95, '紅燈時不能倒數'); assert.equal(m.act(1), 3); m.next('green'); m.run(1.7, i => { if (i % 6 === 0) m.tap(1); }); assert.ok(m.who(1).pen); assert.ok(Math.abs(m.pct(1) - before) < .2); m.until(() => !m.who(1).pen, 12); m.until(() => m.light === 'green', 12); m.tap(1, 5); m.run(.4); assert.ok(m.pct(1) > before + 1); });
test('跌倒：去程往起點滑單程的 12%，爬起來才能走，不會滑到起點後面', () => {
  const { m, before } = withPenalty('slip'); assert.equal(m.act(1), 4); m.run(1.6); assert.ok(Math.abs(before - 6 - m.pct(1)) < .5, `${before} → ${m.pct(1)}`); m.next('green'); m.run(.1); assert.equal(m.who(1).pen, null); const a = m.pct(1); m.tap(1, 5); m.run(.4); assert.ok(m.pct(1) > a + 1); const e = withPenalty('slip', 2).m; e.run(1.8); assert.ok(e.pct(1) >= 0 && e.pct(1) < .1);
});
test('跌倒：回程要往木頭人那邊滑（離終點更遠），不會滑掉糖果', () => { const { m, before } = withPenalty('slip', 60), x = m.pose(1)[1]; m.run(1.6); assert.ok(Math.abs(before - 6 - m.pct(1)) < .5, `${before} → ${m.pct(1)}`); assert.ok(m.pose(1)[1] > x + 2, '回程往右滑'); assert.ok(m.who(1).back); const e = withPenalty('slip', 51.5).m; e.run(1.8); assert.ok(Math.abs(e.pct(1) - 50) < .1, String(e.pct(1))); assert.ok(e.who(1).back); });
test('慢動作：點一樣多下只走一半，綠燈後 5 秒解除', () => { const { m, before } = withPenalty('slow'); m.next('green'); m.run(1, i => { if (i % 6 === 0) m.tap(1); }); m.run(.4); const d = m.pct(1) - before; assert.ok(Math.abs(d - 5 * TAP) < .5, String(d)); assert.ok(m.who(1).pen); m.until(() => !m.who(1).pen, 20); });
test('頭暈：原地轉圈，綠燈後點 10 下才清醒，紅燈時點的不算', () => { const { m, before } = withPenalty('dizzy'); assert.equal(m.act(1), 6); m.run(.6, i => { if (i % 6 === 0) m.tap(1); }); assert.equal(m.who(1).pen.need, 10); m.next('green'); m.run(1.2, i => { if (i % 6 === 0 && m.who(1).pen) m.tap(1); }); m.run(.2); assert.equal(m.who(1).pen, null); assert.ok(Math.abs(m.pct(1) - before) < .8); m.until(() => m.light === 'green' && m.since < .5, 12); m.tap(1, 5); m.run(.4); assert.ok(m.pct(1) > before + 1); });

// ---- 偷糖果 ----
test('走到木頭人那邊拿糖：停 1 秒慶祝，再轉身往回走', () => {
  const m = new Sim(solo(2)), go = i => { if (m.light === 'green' && i % 6 === 0) m.tap(1); }; assert.equal(m.v.angry, false); assert.equal(m.who(1).back, false); m.until(() => m.got('grab').length, 120, go); assert.equal(m.got('grab')[0].no, 1); assert.ok(m.who(1).back); assert.equal(m.v.angry, true, '有人偷到糖，木頭人就生氣了'); assert.ok(Math.abs(m.pct(1) - 50) < .1); assert.ok(m.pose(1)[1] > 11); assert.equal(m.act(1), 5); assert.equal(m.g.phone(1).feel, 'win');
  m.run(.8, () => m.tap(1)); assert.ok(Math.abs(m.pct(1) - 50) < .1, '慶祝時不會走'); m.run(.4); m.walk(1, 55); const p = m.pose(1); assert.ok(p[1] < 11 && p[1] > 7, '往左走：' + p[1]); assert.ok(Math.abs(p[4] + Math.PI / 2) < .01, '面向左邊'); assert.equal(m.got('grab').length, 1); assert.equal(m.pct(2), 0);
});
test('拿糖的時候剛好紅燈，那一次紅燈不會被抓', () => { const m = find('拿糖時變紅燈', s => { const m = new Sim(solo(2), s); m.until(() => m.got('grab').length, 120, i => { if (m.light === 'green' && i % 6 === 0) m.tap(1); }); m.run(.9); return m.light === 'red' && m; }); m.until(() => m.light !== 'red', 9, i => { if (i % 6 === 0) m.tap(1); }); assert.equal(m.got('caught').length, 0); assert.equal(m.who(1).pen, null); });

// ---- 道具箱 ----
test('每個人三個箱子：去程一個、回程兩個，走過去自動打開', () => {
  const m = new Sim(solo(2)); assert.equal(m.v.boxes.length, 3); const [a, b, c] = m.v.boxes; assert.ok(a > -3 && a < 0 && b > 1.5 && b < 5 && c > -6.5 && c < -3.5, String(m.v.boxes)); assert.equal(m.who(1).got, 0); m.walk(1, 20); assert.equal(m.who(1).got, 0); m.walk(1, 25); assert.equal(m.who(1).got, 1); m.walk(1, 64); assert.equal(m.who(1).got, 1, '回程的箱子去程碰不到'); m.walk(1, 72); assert.equal(m.who(1).got, 2); m.walk(1, 89); assert.equal(m.who(1).got, 3); assert.equal(m.got('item', 1).length, 3); assert.equal(m.who(2).got, 0);
});
test('衝刺：4 秒內一下算 1.8 步，紅燈時不倒數，手機變成「衝！」', () => {
  const ok = m => { m.next('red').run(.2); const d = m.who(1).dash; m.run(1.5); assert.ok(Math.abs(m.who(1).dash - d) < .02, '紅燈時不能倒數'); m.next('green').run(.1); return m.who(1).dash > 1; };
  const m = find('衝刺還有剩', s => { const m = new Sim(solo(2), s); m.until(() => m.got('item', 1).length, 60, i => { if (m.light === 'green' && i % 6 === 0) m.tap(1); }); if (m.got('item', 1)[0].item !== 'dash') return; assert.ok(m.who(1).dash > 3.9); return ok(m) && m; });
  assert.equal(m.g.phone(1).big, '衝！'); const a = m.pct(1); m.tap(1, 5); m.run(.5); assert.ok(Math.abs(m.pct(1) - a - 9 * TAP) < .5, String(m.pct(1) - a)); m.until(() => !m.who(1).dash, 20); m.until(() => m.light === 'green', 9); assert.equal(m.g.phone(1).big, '點！');
});
test('葉子：擋掉下一次被抓，用掉就沒了', () => { const m = withItem('leaf'); assert.equal(m.who(1).leaf, true); assert.equal(m.caught(1), null); assert.equal(m.who(1).leaf, false); assert.equal(m.got('block', 1).length, 1); assert.equal(m.got('caught').length, 0); m.until(() => m.light !== 'red', 9, i => { if (i % 6 === 0) m.tap(1); }); assert.equal(m.who(1).pen, null, '同一次紅燈不再抓'); assert.ok(m.caught(1)); });
// 2 號先走到前面，1 號在後面開箱子丟香蕉皮
const banana = leaf => find('香蕉皮', s => { const m = new Sim(solo(2), s).walk(2, 40); m.until(() => m.got('item', 1).length, 60, i => { if (m.light === 'green' && i % 6 === 0) m.tap(1); }); return m.got('item', 1)[0].item === 'banana' && m.who(2).leaf === leaf && m; });
test('香蕉皮：丟中最前面的人，往後滑單程的 8%', () => { const m = banana(false), e = m.got('item', 1)[0], a = m.pct(2); assert.equal(e.to, 2); assert.equal(m.got('hit').length, 0, '飛過去要時間'); m.run(.8); assert.deepEqual(m.got('hit').map(x => [x.no, x.by]), [[2, 1]]); assert.equal(m.who(2).pen.k, 'peel'); assert.equal(m.act(2), 4); m.run(1.3); assert.equal(m.who(2).pen, null); assert.ok(Math.abs(a - 4 - m.pct(2)) < .5, `${a} → ${m.pct(2)}`); });
test('香蕉皮：有葉子就擋掉', () => { const m = banana(true), a = m.pct(2); m.run(1); assert.equal(m.got('hit').length, 0); assert.equal(m.got('block', 2).length, 1); assert.equal(m.who(2).leaf, false); assert.equal(m.who(2).pen, null); assert.ok(Math.abs(m.pct(2) - a) < .1); });
test('香蕉皮不會太多：只丟前面的人、丟中後 12 秒內不會再中、快到終點不會中、一場有上限、分隊只丟對手', () => {
  let thrown = 0, kinds = new Set(); for (const sides of [solo(5), solo(10), T]) for (let s = 1; s <= 5; s++) {
    const nos = sides.flatMap(x => x.members), m = new Sim(sides, s), side = no => sides.find(x => x.members.includes(no)).id, last = {}; let seen = 0, before = {};
    m.until(() => m.g.done, 155, () => { for (const e of m.log.slice(seen)) { if (e.k === 'item') kinds.add(e.item); if (e.item === 'banana') { thrown++; assert.ok(before[e.to] > before[e.no] - .5, '只丟前面的人'); assert.ok(before[e.to] < 95.5, '快到終點的不丟'); assert.notEqual(side(e.to), side(e.no)); } if (e.k === 'hit') { assert.ok(e.t - (last[e.no] ?? -99) > 11.9, '連續中'); last[e.no] = e.t; } } seen = m.log.length; before = Object.fromEntries(m.v.players.map(p => [p.no, p.pct])); for (const n of nos) m.g.bot(n, 1 / 60); });
    assert.ok(m.log.filter(e => e.item === 'banana').length <= (nos.length >= 7 ? 5 : 4));
  } assert.ok(thrown >= 10, '15 場只丟了 ' + thrown + ' 次'); assert.deepEqual([...kinds].sort(), ['banana', 'dash', 'leaf']);
});

// ---- 到終點的人也有事做 ----
test('各自玩：先到的人可以按「轉！」，木頭人提早轉頭，要過一輪才能再按，一人最多兩次', () => {
  const m = new Sim(solo(4)); m.until(() => m.got('finish').length, 140, i => { if (m.light === 'green' && i % 6 === 0) m.tap(1); if (m.light === 'green' && i % 20 === 0) m.tap(2); }); m.run(2, () => m.tap(1)); assert.equal(m.got('call').length, 0, '剛衝過終點還在狂點，不能算按了'); const idle = i => { if (m.light === 'green' && i % 40 === 0) for (const n of [2, 3, 4]) m.tap(n); };
  m.until(() => m.g.phone(1).big === '轉！', 30, idle); assert.equal(m.light, 'green'); assert.ok(m.since > 1.45, '綠燈至少要有 1.5 秒'); m.tap(1); m.tick(); assert.equal(m.light, 'yellow'); assert.deepEqual(m.got('call').map(e => e.no), [1]); m.until(() => m.light === 'red', 2); m.until(() => m.light === 'green', 4); assert.ok(Math.abs(m.lights.at(-1)[1] - 2) < .05, '叫出來的紅燈是 2 秒'); m.until(() => m.light !== 'green', 9, i => { assert.notEqual(m.g.phone(1).big, '轉！', '下一輪不能按'); idle(i); m.tap(1); });
  m.until(() => m.g.phone(1).big === '轉！', 40, idle); m.tap(1); m.tick(); assert.equal(m.got('call').length, 2); m.run(Math.max(0, 125 - m.t), i => { idle(i); m.tap(1); assert.notEqual(m.g.phone(1).big, '轉！', '用完兩次了'); }); assert.equal(m.got('call').length, 2);
});
test('只剩最後一個人時不能再整他，綠燈也變長', () => { const m = new Sim(solo(2)).walk(1, 100); m.next('red'); const n = m.lights.length; m.run(25, i => { if (m.light === 'green' && i % 30 === 0) m.tap(2); m.tap(1); assert.notEqual(m.g.phone(1).big, '轉！'); }); assert.equal(m.got('call').length, 0); const G = m.lights.slice(n).filter(x => x[0] === 'green'); assert.ok(G.length >= 2); for (const [, sec] of G) assert.ok(sec > 3.45 && sec < 5.55, '綠燈 ' + sec); });
test('分隊：先到的人可以幫自己隊最後面的人「加油」，不能叫木頭人轉頭', () => {
  const m = new Sim(T).walk(2, 15), keep = i => { if (m.light === 'green' && i % 40 === 0) for (const n of [2, 3, 4, 5]) m.tap(n); }; m.walk(1, 100); m.until(() => m.g.phone(1).big === '加油', 10, keep); const low = m.pct(2) < m.pct(3) ? 2 : 3; m.tap(1); m.tick(); const c = m.got('cheer'); assert.deepEqual([c[0].no, c[0].to], [1, low]); assert.ok(m.who(low).dash > 2.3); assert.notEqual(m.g.phone(1).big, '加油');
  m.run(50, i => { keep(i); m.tap(1); }); const all = m.got('cheer'); assert.equal(all.length, 3, '最多三次'); assert.ok(all[1].t - all[0].t > 5.9 && all[2].t - all[1].t > 5.9); assert.equal(m.got('call').length, 0);
});

// ---- 木頭人嚇人 ----
test('有人偷到糖之後，木頭人偶爾會假裝要轉頭。只是嚇人，燈不會變', () => { let n = 0; for (let s = 1; s <= 6; s++) { const m = new Sim(solo(5), s).bots([1, 2, 3, 4, 5]), first = m.got('grab')[0].t; for (const e of m.got('tease')) { n++; assert.ok(e.t >= first); assert.equal(e.light, 'green'); } } assert.ok(n >= 6, '6 場只嚇了 ' + n + ' 次'); });

// ---- 手機 ----
test('手機只有顏色和一兩個字，燈、懲罰、終點都分得出來', () => { const m = new Sim(solo(1)).walk(1, 8), p = m.g.phone(1); assert.equal(p.panel, 'tap'); for (const k of ['color', 'big', 'feel']) assert.equal(typeof p[k], 'string', k); assert.ok([...p.big].length <= 2); assert.ok(p.mark !== undefined); m.next('green'); const green = m.g.phone(1).color; m.next('red'); assert.notEqual(m.g.phone(1).color, green); assert.equal(m.g.phone(1).feel, 'stop'); m.caught(1); assert.equal(m.g.phone(1).feel, 'bad'); });

// ---- 結束和分數 ----
test('各自玩：全部回到起點就結束，先到的分數高', () => {
  const m = new Sim(solo(3)); m.until(() => m.g.done, 150, i => { if (m.light !== 'green') return; if (i % 6 === 0) m.tap(1); if (i % 9 === 0) m.tap(2); if (i % 12 === 0) m.tap(3); }); const f = m.got('finish'), r = Object.fromEntries(m.g.result().map(x => [x.side, x])); assert.equal(f.length, 3); assert.deepEqual(f.map(e => e.place), [1, 2, 3]); const S = f.map(e => r['s' + e.no].score); assert.ok(S[0] > S[1] && S[1] > S[2], String(S)); for (const x of m.g.result()) assert.ok(x.text.length > 0 && x.text.length <= 16, x.text); assert.equal(m.act(1), 5); assert.ok(m.t - f[2].t < 2);
});
test('沒人到終點，150 秒結束，比誰走得遠；到終點的一定贏過沒到的', () => { const m = new Sim(solo(3)).walk(2, 30); m.until(() => m.g.done, 155); assert.ok(m.t > 148 && m.t < 151, String(m.t)); const r = Object.fromEntries(m.g.result().map(x => [x.side, x.score])); assert.ok(r.s2 > r.s1); assert.equal(r.s1, r.s3); const e = new Sim(solo(2)).walk(1, 100); e.walk(2, 60); e.until(() => e.g.done, 155); const q = Object.fromEntries(e.g.result().map(x => [x.side, x.score])); assert.ok(q.s1 > q.s2); });
test('過半的人到了、剩下的都 15 秒沒碰手機，就倒數 10 秒結束；有在點就繼續', () => { const a = new Sim(solo(2)).walk(1, 100), t = a.t; a.until(() => a.g.done, 20); assert.ok(a.t - t > 8 && a.t - t < 12, String(a.t - t)); assert.ok(a.v.left <= 10); const b = new Sim(solo(2)); b.until(() => b.g.done, 155, i => { if (b.light === 'green' && i % 6 === 0) b.tap(1); if (b.light === 'green' && i % 90 === 0) b.tap(2); }); assert.ok(b.t > 148, String(b.t)); });
test('分隊：全隊都到才算到，沒到齊比平均距離', () => {
  const score = m => Object.fromEntries(m.g.result().map(x => [x.side, x.score])); const a = new Sim(T); a.until(() => a.g.done, 155, i => { if (a.light === 'green' && i % 6 === 0) for (const n of [1, 2, 4, 5]) a.tap(n); }); assert.equal(a.g.result().length, 2); assert.ok(score(a).blue > score(a).red, '紅隊少一個人到，要輸');
  const b = new Sim(T); b.until(() => b.g.done, 155, i => { if (b.light === 'green' && i % 12 === 0 && b.t < 25) for (const n of [1, 2, 3, 4]) b.tap(n); }); assert.ok(score(b).red > score(b).blue, '平均走得遠的贏');
});
test('有人離開，不會卡住大家', () => { const m = new Sim(solo(2)); m.run(2); m.g.drop(2); m.g.drop(77); m.until(() => m.g.done, 140, i => { if (m.light === 'green' && i % 6 === 0) m.tap(1); }); assert.equal(m.g.result().length, 2); assert.ok(!m.g.poses().some(p => p[0] === 2)); const e = new Sim(solo(1)); e.g.drop(1); e.run(3); assert.ok(e.g.done); assert.ok(Number.isFinite(e.g.result()[0].score)); });
test('10 個人各走各的線，到終點站在起點後面的平台上', () => {
  const m = new Sim(solo(10)); m.run(1); const P = m.g.poses(); assert.equal(P.length, 10); assert.equal(new Set(P.map(p => p[3].toFixed(3))).size, 10); for (const [, x, , z, ry] of P) { assert.ok(Math.abs(z) <= 4.8, String(z)); assert.ok(x > -12.6 && x < -11, String(x)); assert.ok(Math.abs(ry - Math.PI / 2) < .01); } assert.ok(Math.abs(new Sim(solo(1)).g.poses()[0][3]) < 2);
  const f = new Sim(solo(4)); f.until(() => f.g.done, 140, i => { if (f.light === 'green' && i % 6 === 0) for (const n of [1, 2, 3, 4]) f.tap(n); }); for (const [, x, y, z, ry] of f.g.poses()) { assert.ok(x > -15 && x < -12.6, String(x)); assert.equal(y, 0); assert.ok(Math.abs(z) <= 4.8); assert.ok(Math.abs(ry) < .01, '面對電視前的人'); }
});

// ---- 整場的節奏 ----
test('一場的長度：第一名約一分鐘出頭，全部大約兩分鐘內', () => {
  const first = [], end = []; for (let s = 1; s <= 9; s++) { const m = new Sim(solo(6), s), R = seeded(s + 999), acc = Array(7).fill(0), late = {}; let mark; m.until(() => m.g.done, 155, () => { if (m.v.mark !== mark) { mark = m.v.mark; for (let n = 1; n <= 6; n++) late[n] = m.light === 'red' && R() < .08; } for (let n = 1; n <= 6; n++) { acc[n] += (4.6 + n * .4) / 60; if (acc[n] >= 1) { acc[n]--; if (m.light !== 'red') m.tap(n); } if (late[n] && m.since > .8) { late[n] = false; m.tap(n); } } }); first.push(m.got('finish')[0].t); end.push(m.t); }
  assert.ok(med(first) > 55 && med(first) < 90, '第一名 ' + med(first)); assert.ok(med(end) > 75 && med(end) < 135, '全部 ' + med(end));
});
test('電腦玩家自己會玩：大多走得到、偶爾被抓、到了會按按鈕', () => { const end = []; let caught = 0, done = 0, press = 0; for (let s = 1; s <= 9; s++) { const m = new Sim(s % 3 ? solo(4) : T, s), nos = s % 3 ? [1, 2, 3, 4] : [1, 2, 3, 4, 5]; m.bots(nos); end.push(m.t); caught += m.got('caught').length; done += m.got('finish').length / nos.length; press += m.got('call').length + m.got('cheer').length; } assert.ok(med(end) > 70 && med(end) < 148, '一場大約 ' + med(end) + ' 秒'); assert.ok(caught > 8, '被抓 ' + caught); assert.ok(done > 7, '走完的比例 ' + done / 9); assert.ok(press >= 4, '按了 ' + press); });
test('同樣的種子，結果一樣', () => { const play = () => { const m = new Sim(solo(3), 9); m.run(60, () => { for (const n of [1, 2, 3]) m.g.bot(n, 1 / 60); }); return JSON.stringify([m.g.tv(), m.g.poses(), m.log]); }; assert.equal(play(), play()); });

// ---- 試玩 ----
test('試玩：固定的燈，走一段、停一次，沒有箱子，被抓一定是跌倒，約 11 秒', () => {
  for (const s of [1, 2, 3, 4, 5, 6]) { const m = new Sim(solo(3), s, { practice: true }); assert.deepEqual(m.v.boxes, []); m.run(4, i => { if (i % 6 === 0) { m.tap(1); m.tap(2); } }); assert.ok(m.pct(1) > 8 && m.pct(1) < 20, String(m.pct(1))); assert.equal(m.caught(2).k, 'slip'); m.until(() => m.g.done, 15, i => { if (m.light === 'green' && i % 6 === 0) m.tap(1); }); assert.ok(m.t > 10.3 && m.t < 11.3, String(m.t)); assert.deepEqual(m.lights.map(([l, x]) => [l, Math.round(x * 10) / 10]), [['green', 4.5], ['yellow', .8], ['red', 3]]); assert.equal(m.got('item').length + m.got('tease').length + m.got('grab').length, 0); assert.equal(m.got('caught').length, 1); }
});
