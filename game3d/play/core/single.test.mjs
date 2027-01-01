// 測試階段「挑一個遊戲玩」的測試，用假遊戲
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from './room.mjs';
import { Single } from './single.mjs';

const fake = (id, o = {}) => ({
  id, name: '假的' + id, scene: 'doll', min: 1, modes: ['solo', 'team'], sec: 5, demo: 6, ...o,
  create({ sides }) { let t = 0; return { events: [], tick(dt) { t += dt; }, input() {}, drop() {}, bot() {}, tv: () => ({}), phone: () => ({ panel: 'tap' }), get done() { return t >= 5; }, result: () => sides.map(s => ({ side: s.id, score: 1, text: '好' })), ...o.make?.() }; }
});
function set(n, games = [fake('a'), fake('b'), fake('c')]) { const r = new Room(), f = new Single(r, games, () => .5); for (let i = 1; i <= n; i++) r.join('player0000000' + i, 'P' + i, 'boba'); return { r, f }; }
const keys = (f, s) => s.split(' ').forEach(k => f.key(k));
const until = (f, phase, max = 90) => { const seen = []; for (let i = 0; i < max * 60; i++) { if (seen.at(-1) !== f.phase) seen.push(f.phase); if (f.phase === phase) return seen; f.tick(1 / 60); JSON.stringify([f.tv(), f.poses(), f.phone(1)]); } assert.fail('等不到 ' + phase + '，停在 ' + f.phase); };

test('挑第二個遊戲，只玩那一個，玩完回來停在它上面，不頒獎', () => {
  const { f, r } = set(1); keys(f, 'ok'); assert.equal(f.phase, 'pick'); assert.equal(f.phone(1).panel, 'pad'); assert.deepEqual(f.tv().cards.map(c => c.id), ['a', 'b', 'c']); assert.equal(f.tv().one, true);
  keys(f, 'right ok'); assert.equal(f.phase, 'demo', '一個人不用選各自或分隊'); assert.equal(f.meta.id, 'b'); assert.equal(f.tv().total, 1); assert.equal(f.tv().mult, 1);
  const seen = until(f, 'pick'); assert.ok(seen.includes('play')); assert.ok(!seen.includes('result') && !seen.includes('final'), seen.join()); assert.equal(f.cursor, 1); assert.equal(r.scene, 'lobby'); keys(f, 'ok'); assert.equal(f.meta.id, 'b', '再按一次就再玩一次');
});
test('兩個人以上可以選各自或分隊，返回一步一步退', () => {
  const { f } = set(2); keys(f, 'ok ok'); assert.equal(f.phase, 'mode'); assert.deepEqual(f.tv().can, [true, true]); keys(f, 'right ok'); assert.equal(f.phase, 'sides'); assert.equal(f.mode, 'team'); keys(f, 'back'); assert.equal(f.phase, 'mode'); keys(f, 'back'); assert.equal(f.phase, 'pick'); keys(f, 'back'); assert.equal(f.phase, 'lobby'); keys(f, 'ok right right right right'); assert.equal(f.cursor, 2); keys(f, 'ok left ok'); assert.equal(f.phase, 'demo'); assert.equal(f.meta.id, 'c'); assert.equal(f.mode, 'solo');
});
test('人數不夠的、只能分隊的，一個人選不了', () => {
  const { f, r } = set(1, [fake('big', { min: 3 }), fake('duel', { modes: ['team'] })]); keys(f, 'ok'); assert.deepEqual(f.tv().cards.map(c => [c.ok, c.min]), [[false, 3], [false, 2]]); keys(f, 'ok right ok'); assert.equal(f.phase, 'pick'); r.join('player00000002', 'P2'); keys(f, 'ok'); assert.equal(f.phase, 'sides', '只有一種玩法就不問'); assert.equal(f.mode, 'team');
});
test('玩到一半離開或跳過，回來挑遊戲；暫停照樣能用', () => {
  const { f } = set(1); keys(f, 'ok ok'); until(f, 'play'); f.key('pause'); assert.equal(f.paused, 'leader'); f.key('home'); assert.equal(f.phase, 'pick'); assert.equal(f.paused, ''); keys(f, 'ok'); until(f, 'play'); f.key('skip'); assert.equal(f.phase, 'pick');
});
test('遊戲寫壞了就回來挑別的，不會卡住', () => {
  const boom = () => { throw new Error('壞了'); }, log = console.error; console.error = () => {}; try { for (const make of [() => ({ tick: boom }), () => ({ tv: boom }), () => ({ result: boom })]) { const { f } = set(1, [fake('x', { make }), fake('b')]); keys(f, 'ok ok'); until(f, 'pick'); keys(f, 'right ok'); assert.equal(f.meta.id, 'b'); } const { f } = set(1, [fake('x', { create: boom })]); keys(f, 'ok ok'); until(f, 'pick'); } finally { console.error = log; }
});
test('沒有人、沒有遊戲、亂按都不會壞掉，人走光回大廳', () => {
  const e = set(0).f; e.key('ok'); assert.equal(e.phase, 'lobby'); const n = set(1, []).f; n.key('ok'); assert.equal(n.phase, 'lobby'); const { f, r } = set(1); f.key('ok'); for (const k of ['__proto__', null, {}, 5, undefined, 'pause', 'skip']) f.key(k); assert.equal(f.phase, 'pick'); r.leave('player00000001'); for (let i = 0; i < 33 * 60; i++) f.tick(1 / 60); assert.equal(f.phase, 'lobby');
});
