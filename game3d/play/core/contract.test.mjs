// 每個遊戲都要過的格式檢查。新遊戲放進 games/ 就會自動測到，不用改這裡
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { folders, problem } from './games.mjs';
const PANELS = fs.readdirSync(new URL('../phone/panels/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3));
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const JUNK = [null, undefined, 0, 'x', [], {}, { k: null }, { k: 'tap', n: NaN }, { k: 'tap', n: 1e9, mark: {}, age: -1 }, { k: 'pick', i: -1 }, { k: 'pick', i: 1e9 }, { k: 'pick', i: 'constructor' }, { k: '__proto__' }, { k: 'say' }, { k: 'say', v: {} }, { k: 'say', v: '  ' }, { k: 'say', v: '貓' }, { k: 'cards' }];
const solo = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), members: [i + 1] }));
const team = (a, b) => [{ id: 'red', members: Array.from({ length: a }, (_, i) => i + 1) }, { id: 'blue', members: Array.from({ length: b }, (_, i) => a + i + 1) }];

for (const f of folders()) {
  const g = (await import(`../games/${f}/rules.mjs`)).default;
  test(f + '：介紹資料', () => { assert.equal(problem(g, f), ''); assert.ok(fs.existsSync(new URL(`../games/${f}/rules.test.mjs`, import.meta.url)), '少了 rules.test.mjs'); assert.ok(fs.existsSync(new URL(`../games/${f}/cover.webp`, import.meta.url)), '少了選單用的圖 cover.webp'); });
  test(f + '：電視畫面有示範', () => { const s = fs.readFileSync(new URL(`../games/${f}/tv.js`, import.meta.url), 'utf8'); assert.match(s, /\bdemo\(/, '要有 demo()，在場上演一遍給大家看'); });
  const cases = [...(g.modes.includes('solo') ? [g.min, 5, 10].map(n => [n + ' 人各自', solo(Math.max(g.min, n))]) : []), ...(g.modes.includes('team') ? [['2 對 2', team(2, 2)], ['3 對 2', team(3, 2)], ['10 對 10', team(10, 10)]] : [])];
  for (const [name, sides] of cases) test(`${f}：${name}，亂按、有人離開也玩得完`, () => {
    const ids = sides.flatMap(s => s.members), random = seeded(7), mode = sides[0].id === 'red' ? 'team' : 'solo', m = g.create({ sides: structuredClone(sides), random, mode }); let t = 0, out = new Set();
    for (; !m.done; t += 1 / 60) {
      assert.ok(t < g.sec + 3, `超過 ${g.sec} 秒還沒結束`);
      for (const no of ids) if (!out.has(no)) m.bot(no, 1 / 60); if (random() < .3) m.input(ids[Math.floor(random() * ids.length)], JUNK[Math.floor(random() * JUNK.length)]); m.input(999, { k: 'tap', n: 1 });
      if (ids.length > 4 && !out.size && t > 5) { m.drop(ids[1]); out.add(ids[1]); } m.tick(1 / 60);
      assert.ok(Array.isArray(m.events)); for (const e of m.events.splice(0)) assert.equal(typeof e.k, 'string');
      if (Math.round(t * 60) % 30) continue;
      assert.deepEqual(JSON.parse(JSON.stringify(m.tv())), m.tv(), 'tv() 要能轉成 JSON');
      for (const no of ids) if (!out.has(no)) { const p = m.phone(no); assert.deepEqual(JSON.parse(JSON.stringify(p)), p); assert.ok(PANELS.includes(p.panel), '沒有這個手機面板：' + p.panel); if (p.panel === 'tap') assert.ok([...p.big].length <= 2, '手機是遙控器，最多兩個字：' + p.big); }
      if (m.poses) { const P = m.poses(); assert.equal(new Set(P.map(p => p[0])).size, P.length); for (const p of P) { assert.equal(p.length, 6); assert.ok(p.every(Number.isFinite)); assert.ok(p[5] >= 0 && p[5] <= 6); } }
    }
    const r = m.result(); assert.deepEqual(r.map(x => x.side).sort(), sides.map(s => s.id).sort(), '每一邊都要有成績'); for (const x of r) { assert.ok(Number.isFinite(x.score)); assert.equal(typeof x.text, 'string'); assert.ok(x.text.length > 0 && x.text.length <= 8, '要放得進名次的柱子：' + x.text); }
  });
}
for (const f of folders()) { const g = (await import(`../games/${f}/rules.mjs`)).default; if (g.try) test(f + '：試玩，亂按也會自己結束', () => { const m = g.create({ sides: solo(4), random: seeded(3), mode: 'solo', practice: true }); let t = 0; for (; !m.done && t < g.try; t += 1 / 60) { for (const no of [1, 2]) m.bot(no, 1 / 60); m.input(3, { k: 'tap', n: 1, mark: m.phone(3).mark, age: 900 }); m.tick(1 / 60); m.tv(); m.poses?.(); } assert.ok(t > 5, '至少讓大家玩 5 秒'); }); }
test('手機面板的資料夾有東西', () => assert.ok(PANELS.includes('tap') && PANELS.includes('info')));
