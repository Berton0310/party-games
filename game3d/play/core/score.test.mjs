import test from 'node:test';
import assert from 'node:assert/strict';
import { rank, Score } from './score.mjs';
const R = o => Object.entries(o).map(([side, score]) => ({ side, score, text: '' }));
const pick = (rows, k) => Object.fromEntries(rows.map(r => [r.side, r[k]]));

test('同分同名次，下一名往後跳', () => { assert.deepEqual(pick(rank(R({ a: 5, b: 9, c: 9, d: 1 })), 'place'), { b: 1, c: 1, a: 3, d: 4 }); });
test('分數不是數字就當 0', () => { assert.deepEqual(pick(rank(R({ a: NaN, b: 1, c: undefined })), 'place'), { b: 1, a: 2, c: 2 }); });
test('各自玩照名次給分，第 8 名以後都 1 分', () => {
  const s = new Score('solo'), rows = s.add(0, R(Object.fromEntries(Array.from({ length: 10 }, (_, i) => ['p' + i, 100 - i])))); assert.deepEqual(rows.map(r => r.gain), [10, 8, 6, 5, 4, 3, 2, 1, 1, 1]);
});
test('分隊贏 10 輸 5，平手都 10，最後一關雙倍', () => {
  const s = new Score('team'); assert.deepEqual(pick(s.add(0, R({ red: 3, blue: 1 })), 'gain'), { red: 10, blue: 5 }); assert.deepEqual(pick(s.add(1, R({ red: 3, blue: 3 })), 'gain'), { red: 10, blue: 10 }); assert.deepEqual(pick(s.add(2, R({ red: 1, blue: 3 }), 2), 'gain'), { red: 10, blue: 20 }); assert.deepEqual(pick(s.totals(), 'total'), { red: 30, blue: 35 });
});
test('重玩同一關，用新成績取代', () => { const s = new Score('solo'); s.add(0, R({ a: 2, b: 1 })); s.add(0, R({ a: 1, b: 2 })); assert.deepEqual(pick(s.totals(), 'total'), { b: 10, a: 8 }); });
test('總分平手，先比第一名的次數', () => {
  const s = new Score('solo'); s.add(0, R({ a: 9, b: 8, c: 7, d: 6, e: 5 })); s.add(1, R({ b: 9, d: 8, e: 7, c: 6, a: 5 })); const t = s.totals(); assert.equal(pick(t, 'total').a, 14); assert.equal(t[0].side, 'b');
  const q = new Score('solo'); q.add(0, R({ a: 9, b: 8 })); q.add(1, R({ b: 9, a: 8 })); assert.deepEqual(pick(q.totals(), 'place'), { a: 1, b: 1 });
});
test('中途加入的人也排得進去，沒玩的關不算分', () => { const s = new Score('solo'); s.add(0, R({ a: 1 })); s.add(1, R({ a: 1, z: 2 })); assert.deepEqual(pick(s.totals(), 'total'), { a: 18, z: 10 }); });
test('跳過的關不會壞掉', () => { const s = new Score('solo'); s.add(2, R({ a: 1 })); assert.equal(s.totals()[0].total, 10); });
