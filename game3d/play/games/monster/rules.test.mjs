// 驗收：取名字、選名字、頭身對調、計分、大人小孩的選項
import test from 'node:test';
import assert from 'node:assert/strict';
import game, { PLAN, TIME, FULL, HALF, FAST, ONLY, KID, KINDS, TRY } from './rules.mjs';
import { WORDS } from './words.mjs';
import { HEADS, BODIES } from './monsters.js';
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, solo = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), members: [i + 1] })), DT = 1 / 60, key = n => n.join();
const make = (n = 4, o = {}) => game.create({ sides: solo(n), random: seeded(o.seed || 5), mode: 'solo', ...o });
const until = (g, f, each) => { for (let i = 0; i < 60 * 260 && !g.done; i++) { if (f(g)) return g; each?.(g); g.tick(DT); } assert.ok(f(g), '沒有走到'); return g; };
const pick = (g, no, f) => { const i = g.P.get(no).cards.findIndex(f); assert.ok(i >= 0, '找不到這個選項'); g.input(no, { k: 'pick', i }); }, right = g => c => key(c) === key(g.now.name);
// 讓大家取好名字，停在第幾次要選名字的時候
const toAsk = (g, nth = 1) => { let n = 0, was = ''; return until(g, x => { if (x.step === 'ask' && was !== 'ask') n++; was = x.step; return n === nth; }, x => { if (x.step === 'pick') for (const p of x.here) if (p.pick < 0) x.input(p.no, { k: 'pick', i: 0 }); }); };
const finish = g => until(g, x => x.step === 'result');

test('一場五隻怪物、六題，最後兩題頭身對調，時間不超過', () => {
  assert.equal(PLAN.filter(x => x === 'new').length, 5); assert.deepEqual(PLAN.slice(-2), ['mix', 'mix2']); for (const n of [1, 4, 10]) { const g = make(n), seen = []; let t = 0; for (; !g.done; t += DT) { if (g.step === 'end' && !seen.length) seen.push(...g.met.map(m => m.id)); g.tick(DT); } assert.ok(t <= game.sec, t); assert.equal(new Set(seen).size, 5, '五隻都不一樣'); }
});
test('八隻怪物，頭和身體一樣多，都有嘴巴和脖子', () => { assert.equal(HEADS.length, KINDS); assert.equal(BODIES.length, KINDS); for (const h of HEADS) assert.ok(h.face.every(Number.isFinite) && h.top > 2); for (const b of BODIES) assert.ok(b.neck > 3 && b.neck < 4.5); });
test('詞庫：都是兩個字、有圖、圖不重複', () => { const L = Object.entries(WORDS); assert.ok(L.length >= 40); for (const [w, i] of L) { assert.equal([...w].length, 2, w); assert.ok(i && !/[\u4e00-\u9fff]/.test(i), w); } assert.equal(new Set(L.map(x => x[1])).size, L.length); });

test('取名字：用的是大家丟的詞，兩個不同人的，一前一後', () => {
  const g = until(make(4), x => x.step === 'pick'); for (const p of g.here) { assert.equal(p.cards.length, 4); assert.equal(new Set(p.cards).size, 4); g.input(p.no, { k: 'pick', i: 1 }); } const said = new Map(g.here.map(p => [p.no, p.cards[1]])); until(g, x => x.step === 'name');
  assert.equal(new Set(g.now.by).size, 2); g.now.name.forEach((w, i) => assert.equal(w, said.get(g.now.by[i]))); assert.notEqual(...g.now.name);
});
test('取名字：每個人的詞都輪得到', () => { const g = make(4); until(g, x => x.step === 'end', x => { if (x.step === 'pick') for (const p of x.here) if (p.pick < 0) x.input(p.no, { k: 'pick', i: x.round % 4 }); }); for (const p of g.here) assert.ok(p.used >= 2, `${p.no} 只用到 ${p.used} 次`); });
test('取名字：沒有人選，或只有一個人選，也會有名字', () => { const g = until(make(3), x => x.step === 'yell'); assert.ok(g.now.name.every(w => WORDS[w])); assert.deepEqual(g.now.by, [0, 0]); const h = until(make(3), x => x.step === 'pick'); h.input(2, { k: 'pick', i: 0 }); const w = h.P.get(2).cards[0]; until(h, x => x.step === 'name'); assert.ok(h.now.name.includes(w)); });
test('取名字：第三隻開始，每個人有一個用過的詞；名字不會重複', () => { for (let seed = 1; seed < 40; seed++) { const g = make(5, { seed }); until(g, x => x.step === 'end', x => { if (x.step !== 'pick') return; const used = new Set(x.met.flatMap(m => m.name)); for (const p of x.here) { assert.equal(p.cards.filter(w => used.has(w)).length, x.met.length > 1 ? 1 : 0); if (p.pick < 0) { const i = p.cards.findIndex(w => used.has(w)); x.input(p.no, { k: 'pick', i: max(i, 0) }); } } }); const N = g.met.map(m => key(m.name)); assert.equal(new Set(N).size, N.length); for (const m of g.met) assert.notEqual(...m.name); } });
const max = Math.max;
test('大家都選好就提早往下，不用等時間到', () => { const g = until(make(3), x => x.step === 'pick'); for (const p of g.here) g.input(p.no, { k: 'pick', i: 0 }); let t = 0; for (; g.step === 'pick'; t += DT) g.tick(DT); assert.ok(t < 1 && t > .5, t); });

test('選名字：大人四個選項、答案只有一個，錯的都是用過的詞拼的', () => {
  for (let seed = 1; seed < 60; seed++) for (const nth of [1, 2, 3, 4, 5, 6]) { const g = toAsk(make(3, { seed }), nth), known = new Set(g.met.flatMap(m => m.name)); for (const p of g.here) { assert.equal(p.cards.length, 4); assert.equal(new Set(p.cards.map(key)).size, 4); assert.equal(p.cards.filter(right(g)).length, 1); if (nth > 1) assert.ok(p.cards.flat().every(w => known.has(w)), '出現沒聽過的詞 ' + p.cards.join('｜')); for (const c of p.cards) assert.notEqual(...c); } }
});
test('選名字：小朋友三個選項，最多一個跟答案有點像，只有自己的手機看得出來', () => {
  for (let seed = 1; seed < 60; seed++) for (const nth of [1, 3, 6]) { const g = toAsk(make(3, { seed, kids: [2] }), nth), L = g.P.get(2).cards, [h, b] = g.now.name; assert.equal(L.length, KID.options); assert.equal(L.filter(right(g)).length, 1); assert.ok(L.filter(c => !right(g)(c) && (c.includes(h) || c.includes(b))).length <= 1, L.join('｜')); assert.equal(g.P.get(1).cards.length, 4); assert.ok(!JSON.stringify(g.tv()).includes('kid')); }
});
test('不問剛剛才取名的那一隻，也不會一直問同一隻', () => { for (let seed = 1; seed < 30; seed++) { const g = make(2, { seed }), asked = []; let was = ''; until(g, x => x.step === 'end', x => { if (x.step === 'back' && was !== 'back') { asked.push(x.now.id); assert.notEqual(x.now.id, x.met.at(-1).id); } was = x.step; }); assert.equal(new Set(asked).size, asked.length); } });
test('答案公布前，電視和別人的手機都看不到', () => { const g = toAsk(make(3), 2); pick(g, 1, right(g)); const s = JSON.stringify(g.tv()); for (const w of g.now.name) assert.ok(!s.includes(w) && !s.includes(WORDS[w])); assert.ok(g.tv().ready.includes(1)); until(g, x => x.step === 'head'); assert.equal(g.tv().name.length, 1); until(g, x => x.step === 'body'); assert.deepEqual(g.tv().name, g.now.name); });

test('計分：全對、對一半、最快', () => {
  const g = toAsk(make(4), 2), [h, b] = g.now.name; pick(g, 1, c => c[0] === h && c[1] !== b); g.tick(.5); pick(g, 2, right(g)); g.tick(.5); pick(g, 3, right(g)); pick(g, 4, c => c[1] === b && c[0] !== h); finish(g);
  assert.deepEqual([1, 2, 3, 4].map(n => g.P.get(n).gain), [HALF, FULL + FAST, FULL, HALF]);
});
test('計分：時間到之前都能改，快慢算最後一次按的', () => { const g = toAsk(make(3), 2); pick(g, 1, right(g)); g.tick(.3); pick(g, 2, right(g)); g.tick(.3); pick(g, 1, c => !right(g)(c)); g.tick(.05); pick(g, 1, right(g)); finish(g); assert.deepEqual([1, 2].map(n => g.P.get(n).gain), [FULL, FULL + FAST]); });
test('計分：全場只有一個人對，多 5 分；兩個人玩沒有', () => { const g = toAsk(make(3), 2); pick(g, 1, right(g)); pick(g, 2, c => !right(g)(c)); finish(g); assert.equal(g.P.get(1).gain, FULL + ONLY); assert.equal(g.P.get(3).gain, 0); const d = toAsk(make(2), 2); pick(d, 1, right(d)); finish(d); assert.equal(d.P.get(1).gain, FULL); });
test('計分：小朋友算最快時打折', () => { const g = toAsk(make(3, { kids: [2] }), 2); g.tick(1); pick(g, 1, right(g)); g.tick(.5); pick(g, 2, right(g)); finish(g); assert.deepEqual([1, 2].map(n => g.P.get(n).gain), [FULL, FULL + FAST]); });
test('頭身對調：甲的頭加乙的身體，大人的四個選項是四種拼法；最後一題兩倍', () => {
  for (let seed = 1; seed < 80; seed++) { const g = toAsk(make(3, { seed }), 6), [A, B] = g.now.from; assert.notEqual(g.now.id, g.now.body); assert.deepEqual(g.now.name, [A.name[0], B.name[1]]); assert.ok(!g.met.some(m => key(m.name) === key(g.now.name)), '跟原本的名字一樣'); assert.ok(g.twice); const want = [A, B].flatMap(x => [A, B].map(y => key([x.name[0], y.name[1]]))).sort(); assert.deepEqual(g.P.get(1).cards.map(key).sort(), want); pick(g, 1, right(g)); pick(g, 2, right(g)); finish(g); assert.equal(g.P.get(2).gain % 2, 0); assert.ok(g.P.get(1).gain >= FULL * 2); }
});
test('頭身對調：大家故意一直選用過的詞，也出得了題', () => { for (let seed = 1; seed < 120; seed++) { const g = make(3, { seed }); let was = ''; until(g, x => x.step === 'end', x => { if (x.step === 'pick') { const used = new Set(x.met.flatMap(m => m.name)); for (const p of x.here) if (p.pick < 0) x.input(p.no, { k: 'pick', i: max(0, p.cards.findIndex(w => used.has(w))) }); } if (x.step === 'ask' && was !== 'ask') for (const p of x.here) { assert.equal(p.cards.length, 4); assert.equal(new Set(p.cards.map(key)).size, 4); assert.equal(p.cards.filter(right(x)).length, 1); if (x.now.from) { assert.notEqual(...x.now.name); assert.ok(!x.met.some(m => key(m.name) === key(x.now.name))); } } was = x.step; }); } });
test('叫錯的人被罵倒，一路躺到最後；頭就錯的先倒，身體才錯的後來才暈', () => {
  const g = toAsk(make(5), 2), [h, b] = g.now.name, act = no => g.poses().find(p => p[0] === no)[5], bad = g.P.get(1).cards.find(c => c[0] === h && c[1] !== b); for (const no of [1, 2]) g.input(no, { k: 'pick', i: g.P.get(no).cards.findIndex(c => key(c) === key(bad)) }); if (g.P.get(2).pick < 0) g.P.get(2).cards[0] = bad, g.input(2, { k: 'pick', i: 0 }); pick(g, 3, right(g)); pick(g, 4, c => c[0] !== h);
  until(g, x => x.step === 'not'); assert.deepEqual(g.tv().wrong, bad); assert.equal(act(1), 0); g.tick(1.5); assert.equal(act(1), 4); until(g, x => x.step === 'head'); assert.deepEqual([1, 3, 4, 5].map(act), [4, 0, 4, 4]); until(g, x => x.step === 'result'); assert.deepEqual([1, 3].map(act), [4, 5]);
});
test('自己取的自己忘了，會特別說', () => { for (let seed = 1; seed < 30; seed++) { const g = toAsk(make(4, { seed }), 1), no = g.now.by[0]; if (!no) continue; pick(g, no, c => !right(g)(c)); for (const p of g.here) if (p.no !== no) pick(g, p.no, right(g)); finish(g); assert.ok(g.tv().gain.find(x => x[0] === no)[2].includes('own')); return; } assert.fail('沒試到'); });

test('分隊：紅隊的詞當頭、藍隊的當身體，分數算平均', () => {
  const g = game.create({ sides: [{ id: 'red', members: [1, 2] }, { id: 'blue', members: [3, 4, 5] }], random: seeded(9), mode: 'team' }); let n = 0, was = ''; until(g, x => x.step === 'end', x => { if (x.step === 'pick') for (const p of x.here) if (p.pick < 0) x.input(p.no, { k: 'pick', i: 2 }); if (x.step === 'name' && was !== 'name') { n++; if (x.now.by[0]) assert.ok([1, 2].includes(x.now.by[0])); if (x.now.by[1]) assert.ok([3, 4, 5].includes(x.now.by[1])); } was = x.step; }); assert.equal(n, 5);
  g.P.get(1).pts = 30; g.P.get(2).pts = 10; for (const no of [3, 4, 5]) g.P.get(no).pts = 21; for (const p of g.here) p.full = 0; const r = g.result(); assert.equal(r[0].score, 20); assert.equal(r[1].score, 21);
});
test('同分比全對的題數，還一樣就並列', () => { const g = until(make(3), x => x.step === 'end'); for (const p of g.here) Object.assign(p, { pts: 30, full: 2 }); g.P.get(1).full = 3; const r = g.result(); assert.ok(r[0].score > r[1].score); assert.equal(r[1].score, r[2].score); });
test('取名字的人離開了也不會卡住', () => { const g = until(make(3), x => x.step === 'pick'); g.input(1, { k: 'pick', i: 0 }); g.drop(1); g.drop(2); until(g, x => x.step === 'end'); g.drop(3); g.tick(DT); assert.ok(g.done); });
test('一起喊：按了會跳，按太快不會塞爆', () => { const g = until(make(2), x => x.step === 'yell'); assert.equal(g.phone(1).panel, 'tap'); g.events.length = 0; for (let i = 0; i < 20; i++) g.input(1, { k: 'tap', n: 1 }); assert.equal(g.events.length, 1); assert.equal(g.poses()[0][5], 5); });
test('試玩：取一次、選一次，時間內玩完', () => { const g = make(4, { practice: true }), steps = new Set(); let t = 0; for (; !g.done; t += DT) { g.tick(DT); steps.add(g.step); } assert.ok(t < TRY && t > 8, t); assert.ok(steps.has('name') && steps.has('ask') && !steps.has('end')); });
test('電腦玩家會玩，偶爾會錯', () => { let all = 0, full = 0; for (let seed = 1; seed < 20; seed++) { const g = make(4, { seed }); until(g, x => x.step === 'end', x => { for (const p of x.here) x.bot(p.no, DT); }); for (const p of g.here) { full += p.full; all += 6; } } assert.ok(full / all > .5 && full / all < .95, full / all); });
test('最久也不會超過表定的秒數', () => { const T = TIME, neu = T.come + T.pick + T.name + T.yell, show = T.ask + T.show + T.not + T.head + T.body + T.result, total = 5 * neu + 4 * (T.back + show) + 2 * (T.swap + show) + T.end; assert.ok(total < game.sec, total); });
