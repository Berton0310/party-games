// 示範夠慢、講得完、收得乾淨；每一種狀況都演過一遍不會壞。好不好看要用眼睛看
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { Kit, mapMaterial } from '../../../src/mapkit.js';
import game from './rules.mjs';
const node = () => { const e = { style: { setProperty() {} }, dataset: {}, children: [], hidden: false, textContent: '', className: '', offsetWidth: 10, offsetHeight: 10, append(...k) { e.children.push(...k); }, replaceChildren(...k) { e.children = k; }, remove() { e.gone = true; }, getContext: () => ({ drawImage() {} }), classList: { toggle() {}, add() {}, remove() {} }, get firstChild() { return e.children[0]; } }; return e; };
globalThis.document = { createElement: (t) => node() }; globalThis.innerWidth = 1280; globalThis.innerHeight = 720; const clock = { t: 0 }; Object.defineProperty(globalThis, 'performance', { value: { now: () => clock.t * 1000 }, configurable: true });
const { default: tv } = await import('./tv.js'), src = fs.readFileSync(new URL('../../tv/sound.js', import.meta.url), 'utf8'), SOUNDS = new Set([...src.matchAll(/^ {4}([a-z]+\d?): \(\) =>/gm)].map(m => m[1])), SONGS = ['', ...[...src.matchAll(/^ {2}([a-z]+): \{ bpm/gm)].map(m => m[1])];
function stage(n = 4) {
  const S = { caps: [], says: [], extras: [], props: {}, notes: {}, pads: 0, strokes: 0 }, at = new Map(); let seq = 0; clock.t = 0;
  S.env = { root: node(), build: f => { const k = new Kit(); f(k); return k.build(mapMaterial()); }, flow: () => ({ sides: [] }),
    hud: { slam(t) { assert.equal(typeof t, 'string'); }, hush() { S.caps.push([clock.t, '']); }, cap(t) { S.caps.push([clock.t, t]); }, pad() { S.pads++; return { tap() {}, color() {}, mark() {}, put() {}, remove() { S.pads--; } }; } },
    actors: { extra(face) { const a = { no: --seq, face, pose(x, y, z, ry, act) { assert.ok([x, y, z, ry, act].every(Number.isFinite)); at.set(a.no, new THREE.Vector3(x, y, z)); }, remove() { a.gone = true; at.delete(a.no); } }; S.extras.push(a); return a; }, at: no => at.get(no) || null, name: no => '第' + no, color: () => '#123456', note(no, t) { S.notes[no] = t; }, prop(no, m) { S.props[no] = m; }, quiet() { S.props = {}; S.notes = {}; } },
    cam: { home() {}, shot() {}, back() {}, shake() {}, screen: () => [400, 300] }, fx: { burst(p) { assert.ok(Number.isFinite(p.x + p.y + p.z)); }, confetti() {} }, board: { canvas: node(), pen: [600, 300], ink(m) { S.strokes = m.all ? 0 : S.strokes + m.list.length; } },
    sound: { play(x) { assert.ok(SOUNDS.has(x), '沒有這個音效：' + x); }, music(x) { assert.ok(SONGS.includes(x), '沒有這首歌：' + x); }, say(t) { S.says.push([clock.t, t]); } } };
  S.place = P => { for (const p of P) at.set(p[0], new THREE.Vector3(p[1], p[2], p[3])); }; S.show = tv.make(S.env); S.frame = () => S.show.frame(1 / 60, clock.t); return S;
}
const LONG = game.demo - 1.2, demo = sec => { const S = stage(); for (let i = 0; i <= sec * 60; i++) { clock.t = i / 60; S.show.demo(clock.t, 1 / 60); S.frame(); } return S; };
test('示範：一次教一件事，每句話停夠久，字少、旁白講得完', () => {
  const S = demo(LONG), C = S.caps.filter(c => c[1]); assert.ok(C[0][0] < .5); assert.match(C[0][1], /示範/); C.forEach(([t, text], i) => { const end = C[i + 1]?.[0] ?? LONG; assert.ok([...text].length <= 6, text); assert.ok(end - t >= 3, `「${text}」只停了 ${(end - t).toFixed(1)} 秒`); });
  assert.equal(S.says.length, C.length); S.says.forEach(([t, text], i) => { const end = S.says[i + 1]?.[0] ?? LONG; assert.ok(end - t >= text.length / 4.2 + .3, `「${text}」講不完，只有 ${(end - t).toFixed(1)} 秒`); }); assert.ok(S.strokes > 20, '要看到畫畫');
});
test('示範演完或中途跳過都收乾淨', () => { for (const sec of [0, 6, 12, 21, 30, LONG]) { const S = demo(sec); S.show.demoEnd(); assert.ok(S.extras.every(a => a.gone)); assert.equal(S.pads, 0); assert.equal(S.strokes, 0); S.show.reset(); for (let i = 0; i < 300; i++) { clock.t += 1 / 60; S.frame(); } } const E = stage(); E.show.demoEnd(); E.show.reset(); });
for (const practice of [true, false]) test(practice ? '試玩從頭演到尾' : '整場從頭演到尾：有人猜對、有人猜錯、沒人猜對', () => {
  let s = 9; const random = () => (s = (s * 16807) % 2147483647) / 2147483647, sides = [1, 2, 3, 4].map(n => ({ id: 'p' + n, members: [n] })), g = game.create({ sides, random, practice, mode: 'solo' }), S = stage(), steps = new Set(); S.show.reset();
  for (let i = 0; i < 60 * 400 && !g.done; i++) { clock.t += 1 / 60; if (g.round !== 2) for (const no of [1, 2, 3, 4]) g.bot(no, 1 / 60); g.ink(); g.tick(1 / 60); S.place(g.poses()); if (i % 6 === 0) { const v = g.tv(); steps.add(v.step); S.show.update(v, {}); } for (const e of g.events.splice(0)) S.show.event(e); S.frame(); if (g.step === 'show' && g.round === 2 && g.t > 4) assert.ok(S.props[g.drawer], '沒人猜對，畫的人頭上要打結'); }
  assert.ok(g.done); assert.deepEqual([...steps], practice ? ['draw'] : ['pick', 'draw', 'show', 'wall']); S.show.close();
});
