import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS } from './words.mjs';
test('每一行的格式都對', () => { for (const q of WORDS) { assert.match(q.w, /^[\p{Script=Han}]{1,6}$/u, q.w); assert.ok([1, 2, 3].includes(q.lv), q.w); assert.ok(q.kind && q.icon, q.w); for (const s of q.same) assert.ok(s.length <= 8 && s !== q.w, q.w + ' ' + s); } });
test('每個難度至少 50 個，答案不重複', () => { for (const lv of [1, 2, 3]) assert.ok(WORDS.filter(q => q.lv === lv).length >= 50, '難度 ' + lv); assert.equal(new Set(WORDS.map(q => q.w)).size, WORDS.length); });
test('每一類至少 4 個，「給我選」才湊得出四個同類的選項', () => { const n = {}; for (const q of WORDS) n[q.kind] = (n[q.kind] || 0) + 1; for (const [k, v] of Object.entries(n)) assert.ok(v >= 4, k + ' 只有 ' + v); });
