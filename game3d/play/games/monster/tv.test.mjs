// 示範夠慢、講得完、收得乾淨；整場演一遍不會壞，台上的怪物、牌子跟規則說的一樣。好不好看要用眼睛看
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { Kit, mapMaterial } from '../../../src/mapkit.js';
import game from './rules.mjs';
const node = () => { const e = { style: { setProperty() {} }, dataset: {}, children: [], hidden: false, text: '', className: '', get textContent() { return e.text + e.children.map(c => c.textContent ?? c).join(''); }, set textContent(v) { e.text = String(v); e.children = []; }, append(...k) { for (const c of k) if (c && typeof c === 'object') c.up = e; e.children.push(...k); }, replaceChildren(...k) { e.text = ''; e.children = k; }, remove() { e.gone = true; if (e.up) e.up.children = e.up.children.filter(c => c !== e); } }; return e; };
globalThis.document = { createElement: node }; globalThis.innerWidth = 1280; globalThis.innerHeight = 720; const clock = { t: 0 }; Object.defineProperty(globalThis, 'performance', { value: { now: () => clock.t * 1000 }, configurable: true });
const { default: tv } = await import('./tv.js'), src = fs.readFileSync(new URL('../../tv/sound.js', import.meta.url), 'utf8'), SOUNDS = new Set([...src.matchAll(/^ {4}([a-z]+\d?): \(.*?\) =>/gm)].map(m => m[1])), SONGS = ['', ...[...src.matchAll(/^ {2}([a-z]+): \{ bpm/gm)].map(m => m[1])];
function stage() {
  const S = { caps: [], says: [], slams: [], extras: [], notes: {}, pads: 0, group: new THREE.Group() }, at = new Map(); let seq = 0; clock.t = 0; const root = node();
  S.env = { root, build: f => { const k = new Kit(); f(k); const m = k.build(mapMaterial()); S.group.add(m); return m; }, flow: () => ({ sides: [] }),
    hud: { slam(t) { S.slams.push(t); }, hush() { S.caps.push([clock.t, '']); }, cap(t) { S.caps.push([clock.t, t]); }, pad() { S.pads++; return { tap() {}, color() {}, mark() {}, put() {}, remove() { S.pads--; } }; } },
    actors: { extra(face) { const a = { no: --seq, face, pose(x, y, z, ry, act) { assert.ok([x, y, z, ry, act].every(Number.isFinite)); at.set(a.no, new THREE.Vector3(x, y, z)); }, remove() { a.gone = true; at.delete(a.no); } }; S.extras.push(a); return a; }, at: no => at.get(no) || null, color: () => '#123456', note(no, t) { S.notes[no] = t; }, quiet() { S.notes = {}; } },
    cam: { home() {}, shot() {}, near() {}, back() {}, shake() {}, screen: (...p) => { assert.ok(p.every(Number.isFinite), '位置不是數字 ' + p); return [400, 300]; } }, fx: { burst(p) { assert.ok(Number.isFinite(p.x + p.y + p.z)); }, dust(p) { assert.ok(Number.isFinite(p.x + p.y + p.z)); }, confetti() {} },
    sound: { play(x) { assert.ok(SOUNDS.has(x), '沒有這個音效：' + x); }, music(x) { assert.ok(SONGS.includes(x), '沒有這首歌：' + x); }, say(t, o) { S.says.push([clock.t, t, !!o]); } } };
  S.place = P => { for (const p of P) at.set(p[0], new THREE.Vector3(p[1], p[2], p[3])); }; S.show = tv.make(S.env); S.root = root; S.pets = () => S.group.children.filter(m => m.visible);
  S.frame = () => { S.show.frame(1 / 60, clock.t); for (const m of S.pets()) { assert.ok([...m.position, ...m.scale].every(Number.isFinite) && m.scale.x > 0 && m.scale.x < 3 && m.scale.y < 3, '怪物大小不對 ' + m.scale.x); assert.ok(m.position.y > -.1 && m.position.y < 8, '怪物跑到 ' + m.position.y); } }; S.of = c => root.children.filter(e => !e.hidden && (' ' + e.className + ' ').includes(' ' + c + ' ')); return S;
}
const LONG = game.demo - 1.2, demo = sec => { const S = stage(); for (let i = 0; i <= sec * 60; i++) { clock.t = i / 60; S.show.demo(clock.t, 1 / 60); S.frame(); } return S; };
test('示範：一次教一件事，每句話停夠久，字少、旁白講得完', () => {
  const S = demo(LONG), C = S.caps.filter(c => c[1]), N = S.says.filter(s => !s[2]); assert.ok(C[0][0] < .5); assert.match(C[0][1], /示範/); C.forEach(([t, text], i) => { const end = C[i + 1]?.[0] ?? LONG; assert.ok([...text].length <= 6, text); assert.ok(end - t >= 3, `「${text}」只停了 ${(end - t).toFixed(1)} 秒`); });
  assert.equal(N.length, C.length); S.says.forEach(([t, text], i) => { const end = S.says[i + 1]?.[0] ?? LONG; assert.ok(end - t >= text.length / 4.2 + .3, `「${text}」講不完，只有 ${(end - t).toFixed(1)} 秒`); });
});
test('示範演完或中途跳過都收乾淨', () => { for (const sec of [0, 4, 8, 11.3, 14, 16.2, 19, 24, 28, LONG]) { const S = demo(sec); S.show.demoEnd(); assert.ok(S.extras.every(a => a.gone)); assert.equal(S.pads, 0); S.show.reset(); for (let i = 0; i < 200; i++) { clock.t += 1 / 60; S.frame(); } assert.equal(S.pets().length, 0, '還有怪物留在場上'); assert.equal(S.root.children.filter(e => !e.hidden).length, 0, '還有牌子留在畫面上'); } const E = stage(); E.show.demoEnd(); E.show.reset(); });
for (const [name, mode, practice, seed] of [['各自', 'solo', false, 5], ['各自（另一場）', 'solo', false, 11], ['分隊', 'team', false, 7], ['試玩', 'solo', true, 3]]) test(name + '：從頭演到尾，台上的怪物和名字跟規則一樣', () => {
  let s = seed; const random = () => (s = (s * 16807) % 2147483647) / 2147483647, sides = mode === 'team' ? [{ id: 'red', members: [1, 2] }, { id: 'blue', members: [3, 4] }] : [1, 2, 3, 4].map(n => ({ id: 'p' + n, members: [n] })), g = game.create({ sides, random, practice, mode }), S = stage(), steps = new Set(); S.show.reset();
  for (let i = 0; i < 60 * 260 && !g.done; i++) {
    clock.t += 1 / 60; for (const no of [1, 2, 3, 4]) g.bot(no, 1 / 60); g.tick(1 / 60); S.place(g.poses()); if (i % 6 === 0) { const v = g.tv(); steps.add(v.step); S.show.update(v, { sides, mode }); } for (const e of g.events.splice(0)) S.show.event(e); S.frame(); if (g.t < .5) continue;
    const words = S.of('plate').map(e => e.textContent); if (g.step === 'pick') assert.equal(words.length, 0); if (g.step === 'ask' || g.step === 'show') assert.deepEqual(words, ['？', '？']); if (g.step === 'head') assert.ok(words[0].includes(g.now.name[0]) && words[1] === '？'); if (['yell', 'body', 'result'].includes(g.step)) assert.ok(words.every((w, k) => w.includes(g.now.name[k])));
    if (['pick', 'yell', 'ask', 'result'].includes(g.step) && g.t > .9) assert.equal(S.pets().length, 1, g.step + ' 台上有 ' + S.pets().length + ' 隻'); if (g.step === 'end' && g.t > 1.5) { assert.equal(S.pets().length, 5); assert.equal(S.of('under').length, 5); } if (g.step === 'result' && g.t > .5) assert.equal(Object.keys(S.notes).length, 4); if (g.step === 'not' && g.t > .5) assert.equal(S.of('say')[0].textContent, `你才叫${g.worst.join('')}！`); if (g.step === 'show' && g.t > .7) assert.equal(S.of('num').length, 4);
  }
  assert.ok(g.done); for (const x of practice ? ['come', 'pick', 'name', 'yell', 'back', 'ask', 'result'] : ['come', 'pick', 'name', 'yell', 'back', 'swap', 'ask', 'show', 'not', 'head', 'body', 'result', 'end']) assert.ok(steps.has(x), '沒演到 ' + x); if (!practice) { assert.equal(S.slams.at(-1), '總分'); assert.ok([1, 2, 3, 4].every(no => /^\d+ 分$/.test(S.notes[no]))); } S.show.close();
});
test('每一句旁白都講得完，才輪到下一句', () => {      // 怪物自己的聲音會被下一句打斷沒關係，規則的旁白不行
  let s = 21; const g = game.create({ sides: [1, 2, 3, 4].map(n => ({ id: 'p' + n, members: [n] })), random: () => (s = (s * 16807) % 2147483647) / 2147483647, mode: 'solo' }), S = stage(); for (let i = 0; i < 60 * 260 && !g.done; i++) { clock.t += 1 / 60; for (const no of [1, 2, 3, 4]) g.bot(no, 1 / 60); g.tick(1 / 60); S.place(g.poses()); S.show.update(g.tv(), {}); g.events.length = 0; S.frame(); }
  S.says.forEach(([t, text, pet], i) => { const end = S.says[i + 1]?.[0] ?? 1e9; if (!pet) assert.ok(end - t >= text.length / 4.6, `「${text}」只有 ${(end - t).toFixed(1)} 秒`); });
});
