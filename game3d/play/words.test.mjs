// 01 詞庫的驗收。做詞庫的人不能改這個檔
import test from 'node:test'; import assert from 'node:assert/strict';
const { WORDS } = await import('./words.mjs'), han = /^\p{Script=Han}{1,6}$/u;
test('每個詞的格式都對', () => { for (const q of WORDS) { assert.match(q.w, han, q.w); assert.ok([1, 2, 3].includes(q.lv), q.w); assert.ok(Array.isArray(q.same) && Array.isArray(q.wrong), q.w); assert.equal(q.wrong.length, 3, q.w); for (const x of [...q.same, ...q.wrong]) assert.ok(typeof x === 'string' && x.trim() === x && x.length > 0 && x.length <= 8, q.w + ' ' + x); assert.equal(new Set([q.w, ...q.same, ...q.wrong]).size, 1 + q.same.length + 3, q.w + ' 的選項重複'); } });
test('每個等級至少 50 個，答案不重複', () => { for (const lv of [1, 2, 3]) assert.ok(WORDS.filter(q => q.lv === lv).length >= 50, '等級 ' + lv); assert.equal(new Set(WORDS.map(q => q.w)).size, WORDS.length); });
