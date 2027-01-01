// 名次柱子的測試
import test from 'node:test';
import assert from 'node:assert/strict';
import { rank, begin, full, height, over } from './rank.mjs';
import { TIME } from './flow.mjs';
const rows = (...P) => P.map((place, i) => ({ side: 'p' + (i + 1), place, members: [i + 1], text: '' })), at = (R, no, t) => rank(R, t).find(p => p[0] === no);

test('最後一名先升，第一名最後升、站最高', () => { const R = rows(1, 2, 3, 4); for (let i = 1; i < 4; i++) { assert.ok(begin(R, R[i]) < begin(R, R[i - 1])); assert.ok(full(R, R[i]) < full(R, R[i - 1])); } assert.ok(at(R, 4, 1.8)[2] > 1); assert.equal(at(R, 1, 1.8)[2], 0); });
test('同名次一起升、一樣高，兩個第一名都歡呼', () => { const R = rows(1, 1, 3); assert.equal(begin(R, R[0]), begin(R, R[1])); assert.equal(full(R, R[0]), full(R, R[1])); assert.deepEqual([1, 2, 3].map(n => at(R, n, 7)[5]), [5, 5, 0]); });
test('十個人也在時間內升完，還留三秒以上看清楚；每個人都站在自己的柱子上', () => { const R = rows(1, 2, 3, 4, 5, 6, 7, 8, 9, 10); assert.ok(over(R, TIME.rank - 3)); const X = rank(R, 9).map(p => p[1]); X.forEach((x, i) => { if (i) assert.ok(x - X[i - 1] > 2, '名字才不會疊在一起'); assert.equal(rank(R, 9)[i][2], height(R, R[i], 9)); }); });
test('分隊時全隊一起站，中途加入的人站在前面的地上', () => { const R = [{ place: 1, members: [1, 3, 5, 7, 9, 11] }, { place: 2, members: [2, 4] }], P = rank(R, 9, [12]); assert.equal(P.length, 9); assert.equal(new Set(P.map(p => p[1] + '/' + p[3])).size, 9); assert.deepEqual(P.at(-1).slice(0, 4), [12, 0, 0, 5]); });
