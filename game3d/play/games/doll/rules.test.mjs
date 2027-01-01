// 03 木頭人規則的驗收。做規則的人不能改這個檔
import test from 'node:test';
import assert from 'node:assert/strict';
import game from './rules.mjs';

const TAPS = 110;                                  // 全程約幾下
const solo = n => Array.from({ length: n }, (_, i) => ({ id: 's' + (i + 1), members: [i + 1] }));
const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 模擬一場：幫忙記時間、現在的燈亮多久、發生過什麼事
class Sim {
  constructor(sides, seed = 1) { this.g = game.create({ sides, random: seeded(seed) }); this.t = 0; this.since = 0; this.log = []; this.light = this.g.tv().light; }
  tick() {
    this.g.tick(1 / 60); this.t += 1 / 60; this.since += 1 / 60;
    for (const e of this.g.events.splice(0)) this.log.push(e);
    const l = this.g.tv().light; if (l !== this.light) { this.light = l; this.since = 0; }
  }
  run(sec, each) { for (let i = 0; i < Math.round(sec * 60); i++) { each?.(i); this.tick(); } return this; }
  until(ok, max = 60, each) { for (let i = 0; i < max * 60; i++) { if (ok()) return this; each?.(i); this.tick(); } assert.fail('等不到'); }
  next(light) { return this.until(() => this.light !== light, 20).until(() => this.light === light, 20); }
  who(no) { return this.g.tv().players.find(p => p.no === no); }
  pct(no) { return this.who(no).pct; }
  act(no) { return this.g.poses().find(p => p[0] === no)[5]; }
  tap(no, n = 1, age = this.since * 1000) { this.g.input(no, { k: 'tap', n, mark: this.g.phone(no).mark, age }); }
  walk(no, pct) { return this.until(() => this.pct(no) >= pct, 80, i => { if (this.light === 'green' && i % 6 === 0) this.tap(no); }).run(.4); }   // 照規矩走到某個地方
  caught(no) { if (this.light !== 'red' || this.since > 1) this.next('red'); this.until(() => this.since >= .8); this.tap(no); this.tick(); return this.who(no).pen; }
}
// 找一場會抽到指定懲罰的，先走一段再被抓
const withPenalty = (kind, pct = 30) => { for (let s = 1; s < 80; s++) { const m = new Sim(solo(2), s).walk(1, pct), before = m.pct(1), pen = m.caught(1); if (pen?.k === kind) return { m, before }; } assert.fail('抽不到 ' + kind); };

test('介紹資料齊全', () => {
  assert.equal(game.id, 'doll'); assert.equal(game.scene, 'doll'); assert.deepEqual(game.modes, ['solo', 'team']); assert.equal(game.sec, 90); assert.equal(game.min, 1);
  assert.ok(game.rules.length >= 1 && game.rules.length <= 4); for (const r of [...game.rules, game.teamRule]) assert.ok(r.length <= 16, r); assert.ok(game.hint.length <= 12);
});

test('從綠燈開始，燈照 綠→黃→紅→綠 換，每次換 mark 都不一樣', () => {
  const m = new Sim(solo(1)), seen = [], marks = new Set(); let last = '', dur = 0; const len = { green: [], yellow: [], red: [] };
  m.run(60, () => { const l = m.light; if (l !== last) { if (last) len[last].push(dur); seen.push(l); marks.add(JSON.stringify(m.g.phone(1).mark)); last = l; dur = 0; } dur += 1 / 60; });
  assert.equal(seen[0], 'green'); seen.forEach((l, i) => assert.equal(l, ['green', 'yellow', 'red'][i % 3])); assert.equal(marks.size, seen.length);
  const ok = (a, lo, hi) => a.every(v => v > lo - .05 && v < hi + .05); assert.ok(ok(len.green, 2.5, 5), '綠燈 ' + len.green); assert.ok(ok(len.yellow, .8, .8), '黃燈 ' + len.yellow); assert.ok(ok(len.red, 2, 3.5), '紅燈 ' + len.red);
  assert.ok(new Set(len.green.map(v => v.toFixed(1))).size > 2, '綠燈長度要隨機');
});

test('點就往前，停手就停', () => {
  const m = new Sim(solo(1)); m.run(.5); assert.equal(m.pct(1), 0); m.run(1, i => { if (i % 6 === 0) m.tap(1); }); assert.equal(m.act(1), 1);
  m.run(.4); const a = m.pct(1); assert.ok(Math.abs(a - 1000 / TAPS) < 1.2, String(a)); assert.notEqual(m.act(1), 1); m.run(.5); assert.ok(Math.abs(m.pct(1) - a) < .3);
});

test('點再快也有上限，一次送很多下沒有用', () => {
  const m = new Sim(solo(1)); m.run(1, () => m.tap(1, 1000)); m.run(.3); assert.ok(m.pct(1) <= 22 / TAPS * 100, String(m.pct(1))); assert.ok(m.pct(1) > 8);
});

test('亂送的東西不會壞掉', () => {
  const m = new Sim(solo(2)); const bad = [null, undefined, 5, 'x', [], {}, { k: 'tap' }, { k: 'tap', n: NaN }, { k: 'tap', n: -5 }, { k: 'tap', n: Infinity, mark: {} }, { k: 'tap', n: '9', age: 'x' }, { k: 'zzz', n: 1 }, { k: 'tap', n: 1, mark: [], age: NaN }];
  m.run(20, i => { m.g.input(1, bad[i % bad.length]); m.g.input(99, { k: 'tap', n: 1 }); }); for (const p of m.g.poses()) assert.ok(p.every(Number.isFinite), String(p)); assert.ok(m.pct(1) >= 0 && m.pct(1) <= 100); assert.equal(m.pct(2), 0); JSON.parse(JSON.stringify([m.g.tv(), m.g.phone(1)]));
});

test('看到紅燈 0.6 秒內點的不算違規，也不會前進', () => {
  const m = new Sim(solo(1)).walk(1, 10).next('red'); m.run(.5); const a = m.pct(1); m.tap(1); m.run(.3); assert.equal(m.who(1).pen, null); assert.ok(m.pct(1) - a < .3);
});

test('紅燈前點的、因為網路慢才送到，不算違規', () => {
  const m = new Sim(solo(1)).walk(1, 10), a0 = () => m.pct(1); m.until(() => m.light === 'yellow'); const mark = m.g.phone(1).mark; m.until(() => m.light === 'red').run(1); const a = a0(); m.g.input(1, { k: 'tap', n: 2, mark, age: 700 }); m.run(.3); assert.equal(m.who(1).pen, null); assert.ok(m.pct(1) - a < .3);
});

test('一直拿舊的 mark 來騙，紅燈 1.5 秒後照抓', () => {
  const m = new Sim(solo(1)).walk(1, 10); m.until(() => m.light === 'yellow'); const mark = m.g.phone(1).mark; m.until(() => m.light === 'red').run(1.7); m.g.input(1, { k: 'tap', n: 1, mark, age: 10 }); m.tick(); assert.ok(m.who(1).pen);
});

test('手機亂報時間，紅燈剛亮也不會被冤枉', () => {
  const m = new Sim(solo(1)).walk(1, 10).next('red'); m.run(.3); m.tap(1, 1, 5000); m.tick(); assert.equal(m.who(1).pen, null);
});

test('紅燈還在點會被抓，送出 caught，一次紅燈只抓一次', () => {
  const m = new Sim(solo(2), 3).walk(1, 20); assert.ok(m.caught(1)); m.until(() => m.light !== 'red', 9, i => { if (i % 6 === 0) m.tap(1); }); const c = m.log.filter(e => e.k === 'caught'); assert.equal(c.length, 1); assert.equal(c[0].no, 1); assert.ok(['stand', 'slip', 'slow', 'dizzy'].includes(c[0].pen)); assert.equal(m.who(2).pen, null);
});

test('四種懲罰都抽得到', () => {
  const got = new Set(); for (let s = 1; s < 60; s++) got.add(new Sim(solo(1), s).walk(1, 15).caught(1).k); assert.deepEqual([...got].sort(), ['dizzy', 'slip', 'slow', 'stand']);
});

test('罰站：綠燈後定住 3 秒，紅燈時不倒數', () => {
  const { m, before } = withPenalty('stand'); m.run(.5); assert.ok(m.who(1).pen.left > 2.95, '紅燈時不能倒數'); assert.equal(m.act(1), 3); m.next('green'); m.run(2.8, i => { if (i % 6 === 0 && m.light !== 'red') m.tap(1); }); assert.ok(Math.abs(m.pct(1) - before) < .5); m.until(() => !m.who(1).pen, 12); m.until(() => m.light === 'green', 12); m.tap(1, 5); m.run(.4); assert.ok(m.pct(1) > before + 2);
});

test('跌倒：往後滑 12%，爬起來才能走，不會滑到起點後面', () => {
  const { m, before } = withPenalty('slip'); assert.equal(m.act(1), 4); m.run(1.6); assert.ok(Math.abs(before - 12 - m.pct(1)) < 1, `${before} → ${m.pct(1)}`); m.next('green'); m.run(.1); assert.equal(m.who(1).pen, null); const a = m.pct(1); m.tap(1, 5); m.run(.4); assert.ok(m.pct(1) > a + 2);
  const e = withPenalty('slip', 3).m; e.run(2.5); assert.ok(e.pct(1) >= 0);
});

test('慢動作：點一樣多下只走一半，綠燈後 5 秒解除', () => {
  const { m, before } = withPenalty('slow'); m.next('green'); m.run(1, i => { if (i % 6 === 0) m.tap(1); }); m.run(.4); const d = m.pct(1) - before; assert.ok(Math.abs(d - 500 / TAPS) < 1, String(d)); m.run(.4); assert.ok(m.who(1).pen); m.until(() => !m.who(1).pen, 20);
});

test('頭暈：原地轉圈，綠燈後點 10 下才清醒，紅燈時點的不算', () => {
  const { m, before } = withPenalty('dizzy'); assert.equal(m.act(1), 6); m.run(.6, i => { if (i % 6 === 0) m.tap(1); }); assert.equal(m.who(1).pen.need, 10); m.next('green'); m.run(.95, i => { if (i % 6 === 0 && m.who(1).pen) m.tap(1); }); m.run(.2); assert.equal(m.who(1).pen, null); assert.ok(Math.abs(m.pct(1) - before) < .5); m.until(() => m.light === 'green', 12); m.tap(1, 5); m.run(.4); assert.ok(m.pct(1) > before + 2);
});

test('手機上看得到燈和懲罰', () => {
  const m = new Sim(solo(1)).walk(1, 10); const p = m.g.phone(1); assert.equal(p.panel, 'tap'); for (const k of ['color', 'big', 'small']) assert.equal(typeof p[k], 'string', k); assert.ok(p.mark !== undefined); const green = p.color; m.next('red'); assert.notEqual(m.g.phone(1).color, green); const big = m.g.phone(1).big; m.caught(1); assert.notEqual(m.g.phone(1).big, big);
});

test('各自玩：先到的分數高，全部到了就結束', () => {
  const m = new Sim(solo(3)); m.until(() => m.g.done, 90, i => { if (m.light !== 'green') return; if (i % 6 === 0) m.tap(1); if (i % 8 === 0) m.tap(2); if (i % 12 === 0) m.tap(3); }); assert.ok(m.t < 90); const r = Object.fromEntries(m.g.result().map(x => [x.side, x])); assert.ok(r.s1.score > r.s2.score && r.s2.score > r.s3.score); assert.deepEqual(m.log.filter(e => e.k === 'finish').map(e => [e.no, e.place]), [[1, 1], [2, 2], [3, 3]]); for (const x of m.g.result()) assert.ok(x.text.length > 0 && x.text.length <= 16, x.text); assert.equal(m.act(1), 5);
});

test('沒人動也會在 90 秒結束，沒到的比距離', () => {
  const m = new Sim(solo(3)).walk(2, 30); m.until(() => m.g.done, 95); assert.ok(m.t > 88 && m.t < 91, String(m.t)); const r = Object.fromEntries(m.g.result().map(x => [x.side, x.score])); assert.ok(r.s2 > r.s1); assert.equal(r.s1, r.s3); assert.ok([r.s1, r.s2].every(Number.isFinite));
});

test('到終點的一定贏過沒到的', () => {
  const m = new Sim(solo(2)).walk(2, 60).walk(1, 100); m.until(() => m.g.done, 95); const r = Object.fromEntries(m.g.result().map(x => [x.side, x.score])); assert.ok(r.s1 > r.s2);
});

test('分隊：全隊都到才算到，沒到齊比平均距離', () => {
  const T = [{ id: 'red', members: [1, 2, 3] }, { id: 'blue', members: [4, 5] }], score = m => Object.fromEntries(m.g.result().map(x => [x.side, x.score]));
  const a = new Sim(T); a.until(() => a.g.done, 95, i => { if (a.light === 'green' && i % 6 === 0) for (const n of [1, 2, 4, 5]) a.tap(n); }); assert.equal(a.g.result().length, 2); assert.ok(score(a).blue > score(a).red, '紅隊少一個人到，要輸');
  const b = new Sim(T); b.until(() => b.g.done, 95, i => { if (b.light === 'green' && i % 12 === 0 && b.t < 25) for (const n of [1, 2, 3, 4]) b.tap(n); }); assert.ok(score(b).red > score(b).blue, '平均走得遠的贏');
});

test('有人離開，不會卡住大家', () => {
  const m = new Sim(solo(2)); m.run(2); m.g.drop(2); m.g.drop(77); m.until(() => m.g.done, 80, i => { if (m.light === 'green' && i % 6 === 0) m.tap(1); }); assert.equal(m.g.result().length, 2); assert.ok(!m.g.poses().some(p => p[0] === 2)); const e = new Sim(solo(1)); e.g.drop(1); e.run(3); assert.ok(e.g.done); assert.ok(Number.isFinite(e.g.result()[0].score));
});

test('20 個人各走各的線，站在場地裡', () => {
  const m = new Sim(solo(20)); m.run(1); const P = m.g.poses(); assert.equal(P.length, 20); assert.equal(new Set(P.map(p => p[3].toFixed(3))).size, 20); for (const [, x, , z] of P) { assert.ok(Math.abs(z) <= 4.8, String(z)); assert.ok(x > -12.6 && x < -11, String(x)); } const one = new Sim(solo(1)); assert.ok(Math.abs(one.g.poses()[0][3]) < 2);
  const f = new Sim(solo(4)); f.until(() => f.g.done, 90, i => { if (f.light === 'green' && i % 6 === 0) for (const n of [1, 2, 3, 4]) f.tap(n); }); for (const [, x] of f.g.poses()) assert.ok(x > 11.3 && x < 14, String(x));
});

test('電腦玩家自己會玩：大多走得到，偶爾會被抓', () => {
  const end = []; let caught = 0; for (let s = 1; s <= 12; s++) { const m = new Sim(solo(4), s); m.until(() => m.g.done, 95, () => { for (const n of [1, 2, 3, 4]) m.g.bot(n, 1 / 60); }); end.push(m.t); caught += m.log.filter(e => e.k === 'caught').length; } end.sort((a, b) => a - b); assert.ok(end[6] > 25 && end[6] < 85, '一場大約 ' + end[6] + ' 秒'); assert.ok(caught > 5, '12 場被抓 ' + caught + ' 次');
});

test('同樣的種子，結果一樣', () => {
  const play = () => { const m = new Sim(solo(3), 9); m.run(30, () => { for (const n of [1, 2, 3]) m.g.bot(n, 1 / 60); }); return JSON.stringify([m.g.tv(), m.g.poses()]); }; assert.equal(play(), play());
});
