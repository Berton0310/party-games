// 木頭人電視演出的驗收：示範夠慢、講得完、演得對；各種狀況都演過一遍不會壞。好不好看要用眼睛看
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { Kit, mapMaterial } from '../../../src/mapkit.js';
const node = () => { const e = { style: { setProperty() {} }, dataset: {}, children: [], hidden: false, textContent: '', className: '', offsetWidth: 10, offsetHeight: 10, append(...k) { e.children.push(...k); }, prepend(...k) { e.children.unshift(...k); }, replaceChildren(...k) { e.children = k; }, remove() {}, setAttribute() {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false } }; return e; };
globalThis.document = { createElement: node, createTextNode: t => ({ textContent: t }) }; globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
const { default: tv } = await import('./tv.js');
const SOUNDS = new Set([...fs.readFileSync(new URL('../../tv/sound.js', import.meta.url), 'utf8').matchAll(/^ {4}([a-z]+\d?): \(\) =>/gm)].map(m => m[1])), SONGS = ['', 'lobby', 'run', 'score', 'win'];

function stage() {
  const S = { t: 0, caps: [], says: [], slams: [], plays: [], poses: {}, extras: [], props: {}, notes: {}, pads: 0, shots: 0, nears: 0 }, g = new THREE.Group(), at = new Map(); let seq = 0;
  S.env = { g, root: node(), build: f => { const k = new Kit(); f(k); const m = k.build(mapMaterial()); g.add(m); return m; }, flow: () => null, hello: () => null,
    hud: { slam(t) { assert.ok([...String(t)].length <= 4, '大字最多四個字：' + t); S.slams.push([S.t, t]); }, hush() {}, tag() { assert.fail('牌子由外殼管'); }, cap(t) { S.caps.push([S.t, t]); }, title() {}, clock() {}, pad() { S.pads++; return { tap() {}, color() {}, mark() {}, remove() { S.pads--; } }; } },
    actors: { extra(face) { const no = --seq, a = { no, face, pose(x, y, z, ry, act) { const p = [S.t, x, y, z, ry, act]; assert.ok(p.every(Number.isFinite), String(p)); (S.poses[face] ||= []).push(p); at.set(no, new THREE.Vector3(x, y, z)); }, remove() { a.gone = true; at.delete(no); } }; S.extras.push(a); return a; }, at: no => at.get(no) || null, face: no => (no > 0 ? 'boba' : S.extras.find(a => a.no === no)?.face), note(no, t) { S.notes[no] = t; }, prop(no, m) { S.props[no] = m; }, crown() {} },
    cam: { home() {}, shot() { S.shots++; }, cut() { S.shots++; }, near() { S.nears++; }, back() {}, busy: false, shake() {}, screen: () => [400, 300] },
    fx: { burst(p) { assert.ok(Number.isFinite(p.x + p.y + p.z)); }, dust() {}, confetti() {} },
    sound: { play(n) { assert.ok(SOUNDS.has(n), '沒有這個音效：' + n); S.plays.push([S.t, n]); }, music(n) { assert.ok(SONGS.includes(n), '沒有這首歌：' + n); }, say(t) { S.says.push([S.t, t]); }, hush() {} } };
  S.put = poses => { for (const p of poses) at.set(p[0], new THREE.Vector3(p[1], p[2], p[3])); }; S.show = tv.make(S.env); return S;
}
const LONG = 34 - 1.2;      // 示範 34 秒，前 1.2 秒是遊戲名稱
function demo() { const S = stage(); for (let i = 0; i <= LONG * 60; i++) { S.t = i / 60; S.show.demo(S.t, 1 / 60); S.show.frame(1 / 60, S.t); } return S; }
const shown = S => S.caps.filter(c => c[1]), x = p => p[1];

test('示範：一次教一件事，每句話停夠久，字少、旁白講得完', () => {
  const S = demo(), C = shown(S); assert.ok(C.length >= 5 && C.length <= 7, '字幕 ' + C.length + ' 句'); assert.ok(C[0][0] < .5, '一開始就說現在是示範'); assert.match(C[0][1], /示範/);
  C.forEach(([t, text], i) => { const end = C[i + 1]?.[0] ?? LONG; assert.ok([...text].length <= 6, text); assert.ok(end - t >= 3, `「${text}」只停了 ${(end - t).toFixed(1)} 秒`); });
  assert.ok(S.says.length >= 5); S.says.forEach(([t, text], i) => { const end = S.says[i + 1]?.[0] ?? LONG; assert.ok(end - t >= text.length / 4.2 + .4, `「${text}」講不完，只有 ${(end - t).toFixed(1)} 秒`); });
});
test('示範：珍奶人走、停、拿糖、回到起點；恐龍亂動跌倒', () => {
  const S = demo(), A = S.poses.boba, B = S.poses.dino; assert.ok(A && B, '演員是 boba 和 dino'); const grab = A.findIndex(p => x(p) > 10.8); assert.ok(grab > 0, '要走到木頭人旁邊'); assert.ok(A[grab][0] > 18, '前面要慢慢教'); assert.ok(x(A.at(-1)) < -8, '要走回起點'); assert.ok(A.slice(-60).every(p => p[5] === 5), '最後在歡呼');
  assert.ok(A.filter(p => p[5] === 3).length > 150, '停住的樣子至少看 2.5 秒'); assert.ok(!A.some(p => p[5] === 4)); assert.ok(B.filter(p => p[5] === 4).length > 60, '恐龍要跌倒');
  for (const P of [A, B]) for (let i = 1; i < P.length; i++) { const v = Math.abs(x(P[i]) - x(P[i - 1])) * 60; assert.ok(v < 8, `第 ${P[i][0].toFixed(1)} 秒瞬間移動了`); if (P[i][0] < 17 && P[i][5] === 1) assert.ok(v < 2.6, `第 ${P[i][0].toFixed(1)} 秒走太快：每秒 ${v.toFixed(1)}`); if (P[i][5] === 3) assert.ok(v < .6, '定住的時候不能滑'); }
  assert.ok(S.props[S.extras.find(a => a.face === 'boba').no], '珍奶人身上要有糖果'); assert.ok(S.plays.some(p => p[1] === 'caught') && S.plays.some(p => p[1] === 'grab') && S.plays.some(p => p[1] === 'finish'));
});
test('示範演完或中途跳過，臨時演員和手機圖都收乾淨', () => { for (const sec of [0, 4, 12, 19, LONG]) { const S = stage(); for (let i = 0; i <= sec * 60; i++) { S.t = i / 60; S.show.demo(S.t, 1 / 60); S.show.frame(1 / 60, S.t); } S.show.demoEnd(); assert.ok(S.extras.every(a => a.gone)); assert.equal(S.pads, 0); S.show.reset(); for (let i = 0; i < 60; i++) S.show.frame(1 / 60, sec + i / 60); } const E = stage(); E.show.demoEnd(); E.show.reset(); });

// 各種狀況都演一遍。資料用寫死的，不靠規則
const P = (no, o = {}) => ({ no, pct: 20, back: false, done: false, pen: null, dash: 0, leaf: false, got: 0, ...o }), V = (o, ...players) => ({ light: 'green', mark: 1, dur: 3, left: 120, angry: false, boxes: [-1.4, 3.2, -4.9], players, ...o });
const SOLO = { mode: 'solo', phase: 'play', sides: [1, 2, 3].map(n => ({ id: 'p' + n, members: [n] })) }, TEAM = { mode: 'team', phase: 'play', sides: [{ id: 'red', members: [1, 2] }, { id: 'blue', members: [3] }] };
for (const [name, flow] of [['各自', SOLO], ['分隊', TEAM]]) test('玩的時候：每一種狀況都演過一遍不會壞（' + name + '）', () => {
  const S = stage(), s = S.show, step = (v, e, sec = 1.5) => { S.put(v.players.map(p => [p.no, p.back ? 11.3 - (p.pct - 50) * .46 : -11.8 + p.pct * .46, 0, p.no - 2])); s.update(v, flow); for (const x of [].concat(e || [])) s.event(x, flow); for (let i = 0; i < sec * 60; i++) { S.t += 1 / 60; if (i % 6 === 0) s.update(v, flow); s.frame(1 / 60, S.t); } };
  s.reset(); step(V({}, P(1), P(2), P(3))); step(V({ light: 'yellow', mark: 2, dur: .8 }, P(1), P(2), P(3)), { k: 'light', light: 'yellow' }); const n0 = S.nears; step(V({ light: 'red', mark: 3 }, P(1, { pen: { k: 'stand', name: '', left: 2.5 } }), P(2, { pen: { k: 'dizzy', name: '', need: 10 } }), P(3)), [{ k: 'light', light: 'red' }, { k: 'caught', no: 1, pen: 'stand' }, { k: 'caught', no: 2, pen: 'dizzy' }, { k: 'caught', no: 3, pen: 'slip' }]); assert.ok(S.nears - n0 <= 1, '一次紅燈鏡頭只推近一個人'); assert.ok(S.props[1]);
  step(V({ mark: 4 }, P(1, { got: 1, dash: 3.5 }), P(2, { got: 1, leaf: true }), P(3, { got: 1, pct: 40 })), [{ k: 'light', light: 'green' }, { k: 'item', no: 1, item: 'dash' }, { k: 'item', no: 2, item: 'leaf' }]); assert.ok(S.props[2], '葉子要戴在身上'); step(V({ mark: 4 }, P(1, { got: 1 }), P(2, { got: 1 }), P(3, { got: 1, pct: 38, pen: { k: 'peel', name: '', left: 1 } })), [{ k: 'item', no: 1, item: 'banana', to: 3 }, { k: 'block', no: 2 }, { k: 'hit', no: 3, by: 1 }]);
  step(V({ mark: 4, angry: true }, P(1, { pct: 50, back: true, got: 1 }), P(2), P(3, { pen: { k: 'slow', name: '', left: 4 } })), [{ k: 'grab', no: 1 }, { k: 'tease' }]); assert.ok(S.props[1], '糖果要扛在身上'); step(V({ angry: true, mark: 4 }, P(1, { pct: 100, back: true, done: true, got: 3 }), P(2, { dash: 2.5 }), P(3)), [{ k: 'finish', no: 1, place: 1 }, { k: 'call', no: 1 }, { k: 'cheer', no: 1, to: 2 }]); s.event({ k: 'item', no: 9, item: 'banana', to: 8 }, flow); s.event({ k: '沒聽過' }, flow);
  step(V({ angry: true, mark: 5 }, P(1, { pct: 100, back: true, done: true }), P(2)), null); s.reset(); for (const no of [1, 2, 3]) { assert.ok(!S.props[no], no + ' 號身上的東西要收掉'); assert.ok(!S.notes[no]); } step(V({}, P(1, { pct: 0 }), P(2, { pct: 0 }), P(3, { pct: 0 }))); s.close?.();
});
test('試玩：沒有箱子也演得出來', () => { const S = stage(); S.show.reset(); const v = V({ boxes: [] }, P(1, { pct: 3 })); S.put([[1, -11, 0, 0]]); for (let i = 0; i < 300; i++) { S.show.update(v, { ...SOLO, phase: 'try' }); S.show.frame(1 / 60, i / 60); } assert.equal(S.caps.filter(c => c[1]).length, 0); });
test('箱子的說明只在第一次打開時用旁白講，不一直重複', () => { const S = stage(), v = V({}, P(1, { got: 1, dash: 4 }), P(2)); S.put([[1, 0, 0, 0], [2, 0, 0, 1]]); S.show.reset(); S.show.update(v, SOLO); for (let n = 0; n < 4; n++) { S.show.event({ k: 'item', no: 1, item: 'dash' }, SOLO); for (let i = 0; i < 300; i++) { S.t += 1 / 60; S.show.frame(1 / 60, S.t); } } assert.equal(S.says.length, 1); });
