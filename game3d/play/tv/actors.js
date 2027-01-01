// 角色和頭上的名字。位置、面向、動作全部聽伺服器的，這裡只把中間補順，加上灰塵、皇冠、道具
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Character } from '../../src/character.js';
import { TEAMS } from '../core/teams.mjs';
import { el } from '../dom.js';
const ACT = ['idle', 'run', 'jump', 'freeze', 'fall', 'cheer', 'dizzy'], RUN = 1, JUMP = 2, FALL = 4, CHEER = 5, SPIN = 6;      // 編號見 games/README.md
const near = a => Math.atan2(Math.sin(a), Math.cos(a));

const toy = new THREE.MeshLambertMaterial({ vertexColors: true });
toy.onBeforeCompile = x => { x.fragmentShader = x.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * (.14 + .5 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.));\n#include <opaque_fragment>'); };
const loader = new GLTFLoader(), models = {}, model = n => (models[n] ||= loader.loadAsync(`/glb/${n}.glb`).then(g => g.scene));

export function makeActors(layer, { fx, sound, cam, crown }) {
  const who = new Map(), v = new THREE.Vector3(); let scene = null, size = 1, team = false, seq = 0, kings = new Set();
  const paint = w => { w.name.style.background = team && w.team !== undefined ? TEAMS[w.team].color : w.color; };
  async function dress(w, face) {      // 換上角色，模型第一次用才下載
    w.face = face; const g = await model(face); if (w.gone || w.face !== face) return; const old = w.c?.group, c = new Character('', (Math.abs(w.no) * .37) % 1, false, g);
    c.group.traverse(e => { if (e.isMesh) { e.material = toy; e.castShadow = e.receiveShadow = true; } }); c.pace = 1.15; c.group.scale.setScalar(w.size || size);
    if (old) { c.group.position.copy(old.position); c.group.rotation.copy(old.rotation); old.removeFromParent(); } else w.snap = true;
    w.c = c; w.act = -1; for (const o of [w.prop, w.hat]) if (o) c.group.add(o); scene?.add(c.group);
  }
  function add(no, name, color) { const w = { no, color, tag: el('div', 'n'), name: el('span', '', name), note: el('b'), p: null, act: -1, step: 0, lift: 0 }; w.note.hidden = true; w.name.hidden = !name; w.tag.append(w.note, w.name); layer.append(w.tag); who.set(no, w); paint(w); return w; }
  function drop(no) { const w = who.get(no); if (!w) return; who.delete(no); w.gone = true; w.tag.remove(); w.c?.group.removeFromParent(); }
  const puff = w => { if (w.c) { const g = w.c.group; fx.burst(v.set(g.position.x, g.position.y + 1, g.position.z), { n: 18, colors: ['#ffffff', '#fff3d6', w.color], speed: 3.5, up: 4, life: .6, g: 6 }); } };
  const A = {
    enter(s) { scene = s; for (const w of who.values()) if (w.c) { s.add(w.c.group); w.snap = true; } },
    size(k) { if (k === size) return; size = k; for (const w of who.values()) if (!w.size) w.c?.group.scale.setScalar(k); },
    roster(list) {
      const keep = new Set(list.map(p => p.no)); for (const [no, w] of [...who]) if (!w.extra && !keep.has(no)) { puff(w); drop(no); }
      for (const p of list) {
        let w = who.get(p.no); if (!w) { w = add(p.no, p.name, p.color); w.team = p.team; dress(w, p.face); sound.play('join'); } else if (w.face !== p.face) { puff(w); sound.play('pop'); dress(w, p.face); }
        w.name.textContent = p.name; w.team = p.team; paint(w); w.tag.classList.toggle('off', p.off);
      }
    },
    teams(on) { if (on !== team) { team = on; for (const w of who.values()) paint(w); } },
    leader(no) { for (const w of who.values()) w.tag.classList.toggle('leader', w.no === no); },
    poses(list) { const t = performance.now(); for (const a of list) { const w = who.get(a[0]); if (w && !w.extra) { w.p = a; w.at = t; } } },
    // 示範和大廳用的臨時演員
    extra(face, { scale } = {}) { const no = --seq, w = add(no, '', '#1f2550'); w.extra = true; w.size = scale; dress(w, face); return { no, pose(x, y, z, ry, act) { w.p = [no, x, y, z, ry, act]; w.at = performance.now(); }, remove() { drop(no); } }; },
    at(no) { return who.get(no)?.c?.group.position || null; },
    face: no => who.get(no)?.face,
    name: no => who.get(no)?.name.textContent || '',
    color: no => { const w = who.get(no); return w ? w.name.style.background : ''; },
    // 名字上面多一個小字（倒數、名次），空的就收起來
    note(no, text) { const w = who.get(no); if (w && w.note.textContent !== String(text)) { w.note.textContent = text; w.note.hidden = text === ''; w.tag.classList.toggle('noted', text !== ''); } },
    // 身上的道具：水桶、蝸牛殼、星星。給 null 就拿掉
    prop(no, mesh) { const w = who.get(no); if (!w || w.prop === mesh) return; w.prop?.removeFromParent(); w.prop = mesh; if (mesh) w.c?.group.add(mesh); },
    // 皇冠：目前領先的人，下一關也戴著。頭上有道具時先收起來
    crown(nos) { kings = new Set(nos); for (const w of who.values()) { const on = kings.has(w.no); if (on && !w.hat) { w.hat = crown(); w.c?.group.add(w.hat); } else if (!on && w.hat) { w.hat.removeFromParent(); w.hat = null; } } },
    quiet() { for (const no of who.keys()) { A.note(no, ''); A.prop(no, null); } },
    frame(dt) {
      const now = performance.now(), seen = [];
      for (const w of who.values()) {
        if (!w.c || !w.p) { w.tag.style.transform = 'translate(-999px,0)'; continue; }
        const [, x, y, z, ry, act, vx = 0, vz = 0] = w.p, g = w.c.group, age = Math.min(.05, (now - w.at) / 1000), far = Math.hypot(g.position.x - x, g.position.z - z) > 4, k = w.snap || far ? 1 : 1 - Math.exp(-45 * dt); w.snap = false;
        g.position.x += (x + vx * age - g.position.x) * k; g.position.y += (y - g.position.y) * k; g.position.z += (z + vz * age - g.position.z) * k; g.rotation.y += near(ry - g.rotation.y) * (far ? 1 : Math.min(k, 1 - Math.exp(-14 * dt)));
        if (w.act !== act) { if (w.act === JUMP) { fx.dust(g.position, 8); sound.play('land'); } w.act = act; w.c.play(ACT[act] || 'idle', .1); if (act === JUMP) w.c.t = .16; }
        if (act === JUMP) w.c.t = Math.min(w.c.t, .7); if (act === RUN && (w.step -= dt) < 0) { w.step = .16; fx.dust(g.position, 1); }
        if (w.hat) w.hat.visible = !w.prop;
        w.c.update(act === FALL ? dt * 1.35 : dt); if (act === JUMP) w.c.obj.position.y = 0; if (w.prop?.userData.spin) w.prop.rotation.y += dt * 4;
        const o = w.c.obj.rotation; o.y = act === SPIN ? o.y + dt * 7 : near(o.y) * Math.exp(-10 * dt);
        const [sx, sy] = cam.screen(g.position.x, g.position.y + (w.hat || w.prop ? 2.75 : act === CHEER ? 2.55 : 2.2) * g.scale.x, g.position.z); seen.push([w, sx, sy, g.position.z]);
      }
      // 名字疊在一起時，後面的人的名字往上讓
      seen.sort((a, b) => b[3] - a[3]); const put = [];
      for (const [w, x, y] of seen) {
        const W = w.tag.offsetWidth, H = w.tag.offsetHeight; let up = 0; if (W && !w.extra) for (let again = true; again;) { again = false; for (const q of put) if (Math.abs(x - q.x) < (W + q.W) / 2 && y - up > q.y - q.H && y - up - H < q.y) { up = y - q.y + q.H + 1; again = true; } }
        put.push({ x, y: y - up, W, H }); w.lift += (up - w.lift) * (1 - Math.exp(-12 * dt)); w.tag.style.transform = `translate(-50%,-100%) translate(${x}px,${y - w.lift}px)`;
      }
    }
  };
  return A;
}
