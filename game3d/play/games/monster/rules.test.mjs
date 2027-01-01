// 驗收：投票取綽號、選綽號、頭身對調、計分、大人小孩的選項
import test from 'node:test';
import assert from 'node:assert/strict';
import game, { PLAN, TIME, FULL, HALF, FAST, ONLY, KID, KINDS, TRY } from './rules.mjs';
import { WORDS, HABITS, LOOKS, FITS, TITLES } from './words.mjs';
import { HEADS, BODIES } from './monsters.js';
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, solo = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), members: [i + 1] })), DT = 1 / 60, key = n => n.join();
const make = (n = 4, o = {}) => game.create({ sides: solo(n), random: seeded(o.seed || 5), mode: 'solo', ...o });
const until = (g, f, each) => { for (let i = 0; i < 60 * 260 && !g.done; i++) { if (f(g)) return g; each?.(g); g.tick(DT); } assert.ok(f(g), '沒有走到'); return g; };
const pick = (g, no, f) => { const i = g.P.get(no).cards.findIndex(f); assert.ok(i >= 0, '找不到這個選項'); g.input(no, { k: 'pick', i }); }, right = g => c => key(c) === key(g.now.name);
const vote = g => g.step === 'trait' || g.step === 'title';
// 讓大家取好名字，停在第幾次要選名字的時候
const toAsk = (g, nth = 1) => { let n = 0, was = ''; return until(g, x => { if (x.step === 'ask' && was !== 'ask') n++; was = x.step; return n === nth; }, x => { if (vote(x)) for (const p of x.here) if (p.pick < 0) x.input(p.no, { k: 'pick', i: x.round % 4 }); }); };
const finish = g => until(g, x => x.step === 'result');

test('一場五隻怪物、六題，最後兩題頭身對調，時間不超過', () => {
  assert.equal(PLAN.filter(x => x === 'new').length, 5); assert.deepEqual(PLAN.slice(-2), ['mix', 'mix2']); for (const n of [1, 4, 10]) { const g = make(n), seen = []; let t = 0; for (; !g.done; t += DT) { if (g.step === 'end' && !seen.length) seen.push(...g.met.map(m => m.id)); g.tick(DT); } assert.ok(t <= game.sec, t); assert.equal(new Set(seen).size, 5, '五隻都不一樣'); }
});
test('八隻怪物，頭和身體一樣多，都有嘴巴和脖子', () => { assert.equal(HEADS.length, KINDS); assert.equal(BODIES.length, KINDS); for (const h of HEADS) assert.ok(h.face.every(Number.isFinite) && h.top > 2); for (const b of BODIES) assert.ok(b.neck > 3 && b.neck < 4.5); });


test('不問剛剛才取名的那一隻，也不會一直問同一隻', () => { for (let seed = 1; seed < 30; seed++) { const g = make(2, { seed }), asked = []; let was = ''; until(g, x => x.step === 'end', x => { if (x.step === 'back' && was !== 'back') { asked.push(x.now.id); assert.notEqual(x.now.id, x.met.at(-1).id); } was = x.step; }); assert.equal(new Set(asked).size, asked.length); } });
test('答案公布前，電視和別人的手機都看不到', () => { const g = toAsk(make(3), 2); pick(g, 1, right(g)); const s = JSON.stringify(g.tv()); for (const w of g.now.name) assert.ok(!s.includes(w) && !s.includes(WORDS[w])); assert.ok(g.tv().ready.includes(1)); until(g, x => x.step === 'head'); assert.equal(g.tv().name.length, 1); until(g, x => x.step === 'body'); assert.deepEqual(g.tv().name, g.now.name); });

test('計分：全對、對一半、最快', () => {
  const g = toAsk(make(4), 2), [h, b] = g.now.name; pick(g, 1, c => c[0] === h && c[1] !== b); g.tick(.5); pick(g, 2, right(g)); g.tick(.5); pick(g, 3, right(g)); pick(g, 4, c => c[1] === b && c[0] !== h); finish(g);
  assert.deepEqual([1, 2, 3, 4].map(n => g.P.get(n).gain), [HALF, FULL + FAST, FULL, HALF]);
});
test('計分：時間到之前都能改，快慢算最後一次按的', () => { const g = toAsk(make(3), 2); pick(g, 1, right(g)); g.tick(.3); pick(g, 2, right(g)); g.tick(.3); pick(g, 1, c => !right(g)(c)); g.tick(.05); pick(g, 1, right(g)); finish(g); assert.deepEqual([1, 2].map(n => g.P.get(n).gain), [FULL, FULL + FAST]); });
test('計分：全場只有一個人對，多 5 分；兩個人玩沒有', () => { const g = toAsk(make(3), 2); pick(g, 1, right(g)); pick(g, 2, c => !right(g)(c)); finish(g); assert.equal(g.P.get(1).gain, FULL + ONLY); assert.equal(g.P.get(3).gain, 0); const d = toAsk(make(2), 2); pick(d, 1, right(d)); finish(d); assert.equal(d.P.get(1).gain, FULL); });
test('計分：小朋友算最快時打折', () => { const g = toAsk(make(3, { kids: [2] }), 2); g.tick(1); pick(g, 1, right(g)); g.tick(.5); pick(g, 2, right(g)); finish(g); assert.deepEqual([1, 2].map(n => g.P.get(n).gain), [FULL, FULL + FAST]); });
test('叫錯的人被罵倒，一路躺到最後；頭就錯的先倒，身體才錯的後來才暈', () => {
  const g = toAsk(make(5), 2), [h, b] = g.now.name, act = no => g.poses().find(p => p[0] === no)[5], bad = g.P.get(1).cards.find(c => c[0] === h && c[1] !== b); for (const no of [1, 2]) g.input(no, { k: 'pick', i: g.P.get(no).cards.findIndex(c => key(c) === key(bad)) }); if (g.P.get(2).pick < 0) g.P.get(2).cards[0] = bad, g.input(2, { k: 'pick', i: 0 }); pick(g, 3, right(g)); pick(g, 4, c => c[0] !== h);
  until(g, x => x.step === 'not'); assert.deepEqual(g.tv().wrong, bad); assert.equal(act(1), 0); g.tick(1.5); assert.equal(act(1), 4); until(g, x => x.step === 'head'); assert.deepEqual([1, 3, 4, 5].map(act), [4, 0, 4, 4]); until(g, x => x.step === 'result'); assert.deepEqual([1, 3].map(act), [4, 5]);
});

test('同分比全對的題數，還一樣就並列', () => { const g = until(make(3), x => x.step === 'end'); for (const p of g.here) Object.assign(p, { pts: 30, full: 2 }); g.P.get(1).full = 3; const r = g.result(); assert.ok(r[0].score > r[1].score); assert.equal(r[1].score, r[2].score); });
test('電腦玩家會玩，偶爾會錯', () => { let all = 0, full = 0; for (let seed = 1; seed < 20; seed++) { const g = make(4, { seed }); until(g, x => x.step === 'end', x => { for (const p of x.here) x.bot(p.no, DT); }); for (const p of g.here) { full += p.full; all += 6; } } assert.ok(full / all > .5 && full / all < .95, full / all); });
test('詞庫：特色三個字、稱呼兩個字，都有圖，圖不重複', () => {
  const size = (L, n) => { for (const w of L) { assert.equal([...w].length, n, w); assert.ok(WORDS[w] && !/[\u4e00-\u9fff]/.test(WORDS[w]), w); } }; size(HABITS, 3); size(LOOKS.flat(), 3); size(TITLES, 2); assert.ok(HABITS.length >= 24 && TITLES.length >= 24); assert.equal(LOOKS.length, KINDS); assert.equal(FITS.length, KINDS);
  for (const L of [...LOOKS, ...FITS]) assert.ok(L.length >= 3); const all = [...HABITS, ...LOOKS.flat(), ...TITLES]; assert.equal(new Set(all).size, all.length, '有重複的詞'); assert.equal(Object.keys(WORDS).length, all.length); assert.equal(new Set(Object.values(WORDS)).size, all.length, '有重複的圖');
  for (const w of all) assert.ok(!/胖|瘦|矮|醜|禿|笨|臭|牙|鼻|殘|瞎|聾/.test(w), '會拿來笑人：' + w);
});

test('取綽號：大家看一樣的四個，最多票的贏；先特色、再稱呼', () => {
  const g = until(make(4), x => x.step === 'trait'), o = g.now.offer; for (const p of g.here) assert.deepEqual(p.cards, o[0]); assert.deepEqual(g.tv().offer, o[0]); assert.equal(g.phone(1).options.length, 4); for (const [no, i] of [[1, 2], [2, 2], [3, 0], [4, 1]]) g.input(no, { k: 'pick', i }); assert.ok(!('votes' in g.tv()), '還沒開票就看得到');
  until(g, x => x.step === 'half'); assert.equal(g.now.name[0], o[0][2]); assert.deepEqual(g.tv().name, [o[0][2]]); assert.equal(g.tv().votes.length, 4); until(g, x => x.step === 'title'); for (const p of g.here) { assert.deepEqual(p.cards, o[1]); assert.equal(p.pick, -1); } g.input(1, { k: 'pick', i: 3 }); g.input(4, { k: 'pick', i: 3 }); g.input(2, { k: 'pick', i: 0 });
  until(g, x => x.step === 'name'); assert.deepEqual(g.now.name, [o[0][2], o[1][3]]); assert.deepEqual(g.now.fans, [[1, 2], [1, 4]]); assert.deepEqual(g.tv().name, g.now.name);
});
test('取綽號：票一樣多用抽的，每一邊都抽得到；沒人投也會有綽號', () => { const won = new Set(); for (let seed = 1; seed < 40; seed++) { const g = until(make(2, { seed }), x => x.step === 'trait'); g.input(1, { k: 'pick', i: 0 }); g.input(2, { k: 'pick', i: 3 }); until(g, x => x.step === 'half'); won.add(g.now.win); } assert.deepEqual([...won].sort(), [0, 3]); const h = until(make(3), x => x.step === 'yell'); assert.ok(h.now.name.length === 2 && h.now.name.every(w => WORDS[w])); assert.deepEqual(h.now.fans, [[], []]); });
test('取綽號：兩個特色看長相想得到、兩個看不出來；從第三隻開始只有一個用過的；綽號不會重複', () => {
  for (let seed = 1; seed < 80; seed++) { const g = make(3, { seed }); let was = ''; until(g, x => x.step === 'end', x => {
    if (x.step === 'trait' && was !== 'trait') { const [A, B] = x.now.offer, used = x.met.flatMap(m => m.name); for (const L of [A, B]) assert.equal(new Set(L).size, 4); assert.equal(A.filter(w => LOOKS[x.now.id].includes(w)).length, 2); assert.equal(A.filter(w => HABITS.includes(w)).length, 2); assert.ok(B.some(w => FITS[x.now.id].includes(w)) && B.every(w => TITLES.includes(w))); assert.ok([...A, ...B].filter(w => used.includes(w)).length <= (x.met.length > 1 ? 1 : 0)); }
    was = x.step; if (vote(x)) { const used = x.met.flatMap(m => m.name), L = x.now.offer[x.step === 'title' ? 1 : 0], i = L.findIndex(w => used.includes(w)); for (const p of x.here) if (p.pick < 0) x.input(p.no, { k: 'pick', i: i < 0 ? 0 : i }); } }); assert.equal(new Set(g.met.map(m => key(m.name))).size, 5); }
});
test('大家都選好就提早往下，不用等時間到', () => { const g = until(make(3), x => x.step === 'trait'); for (const p of g.here) g.input(p.no, { k: 'pick', i: 0 }); let t = 0; for (; g.step === 'trait'; t += DT) g.tick(DT); assert.ok(t < 1 && t > .5, t); });

test('選綽號：大人四個選項是兩個特色配兩個稱呼，大家都看過，看長相刪不掉', () => {
  for (let seed = 1; seed < 80; seed++) for (const nth of [1, 2, 3, 4]) { const g = toAsk(make(3, { seed }), nth), m = g.now, seen = g.met.flatMap(x => x.offer.flat()); for (const p of g.here) { const c = p.cards; assert.equal(c.length, 4); assert.equal(new Set(c.map(key)).size, 4); assert.equal(c.filter(right(g)).length, 1); for (const h of [0, 1]) { const n = {}; for (const o of c) n[o[h]] = (n[o[h]] || 0) + 1; assert.deepEqual(Object.values(n), [2, 2]); } assert.ok(c.flat().every(w => seen.includes(w)), '沒看過的詞 ' + c); assert.ok(c.every(o => HABITS.includes(o[0]) || LOOKS[m.id].includes(o[0])), '別隻的長相 ' + c); if (LOOKS[m.id].includes(m.name[0])) assert.ok(c.every(o => LOOKS[m.id].includes(o[0])), '答案是長相，錯的卻不是'); } assert.deepEqual(g.P.get(1).cards.map(key).sort(), g.P.get(2).cards.map(key).sort()); }
});
test('選綽號：小朋友三個選項，最多一個跟答案有點像，只有自己的手機看得出來', () => {
  for (let seed = 1; seed < 60; seed++) for (const nth of [1, 3, 6]) { const g = toAsk(make(3, { seed, kids: [2] }), nth), L = g.P.get(2).cards, [h, b] = g.now.name; assert.equal(L.length, KID.options); assert.equal(new Set(L.map(key)).size, 3); assert.equal(L.filter(right(g)).length, 1); assert.ok(L.filter(c => !right(g)(c) && (c[0] === h || c[1] === b)).length <= 1, L.join('｜')); assert.equal(g.P.get(1).cards.length, 4); assert.ok(!JSON.stringify(g.tv()).includes('kid')); }
});
test('頭身對調：甲的特色加乙的稱呼，一定有甲自己的綽號來搗亂；最後一題兩倍', () => {
  for (let seed = 1; seed < 120; seed++) { const g = toAsk(make(3, { seed }), 6), [A, B] = g.now.from, c = g.P.get(1).cards.map(key); assert.notEqual(g.now.id, g.now.body); assert.deepEqual(g.now.name, [A.name[0], B.name[1]]); assert.ok(!g.met.some(m => key(m.name) === key(g.now.name)), '跟原本的綽號一樣'); assert.ok(g.twice); assert.ok(c.includes(key(A.name))); assert.ok(g.P.get(1).cards.every(o => HABITS.includes(o[0]) || LOOKS[A.id].includes(o[0]))); for (const p of g.here) pick(g, p.no, right(g)); finish(g); assert.ok(g.P.get(1).gain >= FULL * 2); }
});
test('自己取的自己忘了，會特別說：兩半都是他投中的才算', () => { const g = until(make(4), x => x.step === 'trait'); for (const [no, i] of [[1, 0], [2, 0], [3, 1], [4, 2]]) g.input(no, { k: 'pick', i }); until(g, x => x.step === 'title'); for (const [no, i] of [[1, 1], [2, 2], [3, 1], [4, 3]]) g.input(no, { k: 'pick', i }); until(g, x => x.step === 'name'); toAsk(g, 1); assert.equal(g.now.id, g.met[0].id); pick(g, 1, c => !right(g)(c)); pick(g, 2, c => !right(g)(c)); for (const no of [3, 4]) pick(g, no, right(g)); finish(g); const why = no => g.tv().gain.find(x => x[0] === no)[2]; assert.ok(why(1).includes('own')); assert.ok(!why(2).includes('own')); });

test('分隊：兩隊一起投票，分數算平均', () => {
  const g = game.create({ sides: [{ id: 'red', members: [1, 2] }, { id: 'blue', members: [3, 4, 5] }], random: seeded(9), mode: 'team' }); until(g, x => x.step === 'trait'); for (const no of [1, 4, 5]) g.input(no, { k: 'pick', i: 3 }); for (const no of [2, 3]) g.input(no, { k: 'pick', i: 0 }); until(g, x => x.step === 'half'); assert.equal(g.now.win, 3); until(g, x => x.step === 'end');
  g.P.get(1).pts = 30; g.P.get(2).pts = 10; for (const no of [3, 4, 5]) g.P.get(no).pts = 21; for (const p of g.here) p.full = 0; const r = g.result(); assert.equal(r[0].score, 20); assert.equal(r[1].score, 21);
});
test('投到一半有人離開也不會卡住', () => { const g = until(make(3), x => x.step === 'trait'); g.input(1, { k: 'pick', i: 0 }); g.drop(1); g.drop(2); until(g, x => x.step === 'end'); g.drop(3); g.tick(DT); assert.ok(g.done); });
test('一起喊：按了會跳，按太快不會塞爆', () => { const g = until(make(2), x => x.step === 'yell'); assert.equal(g.phone(1).panel, 'tap'); g.events.length = 0; for (let i = 0; i < 20; i++) g.input(1, { k: 'tap', n: 1 }); assert.equal(g.events.length, 1); assert.equal(g.poses()[0][5], 5); });
test('試玩：取一次、選一次，時間內玩完', () => { const g = make(4, { practice: true }), steps = new Set(); let t = 0; for (; !g.done; t += DT) { g.tick(DT); steps.add(g.step); } assert.ok(t < TRY && t > 8, t); for (const x of ['trait', 'half', 'title', 'name', 'ask', 'result']) assert.ok(steps.has(x), x); assert.ok(!steps.has('end')); });
test('最久也不會超過表定的秒數', () => { const T = TIME, neu = T.come + T.trait + T.half + T.title + T.name + T.yell, show = T.ask + T.show + T.not + T.head + T.body + T.result, total = 5 * neu + 4 * (T.back + show) + 2 * (T.swap + show) + T.end; assert.ok(total < game.sec, total); });
