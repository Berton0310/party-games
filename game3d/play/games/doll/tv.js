// 木頭人的電視畫面
// 綠燈：背對大家，放音樂，唸「一、二、三……」。黃燈：「木頭人！」轉身。紅燈：音樂停掉，探照燈掃過大家。被照到的人頂水桶、踩香蕉皮、背蝸牛殼、頭上冒星星
import * as THREE from 'three';
import { woodenDoll } from '../../../src/maps.js';
import { STAR } from '../../../src/mapkit.js';
import { TEAMS } from '../../core/teams.mjs';
import { el, face } from '../../dom.js';
import { cues, path } from '../../tv/cues.js';
const COLOR = { green: '#25b36b', yellow: '#e5a100', red: '#dc3b3b' }, AWAY = Math.PI / 2, WATCH = -Math.PI / 2 + .62, EYE = [14.2, 5.6, .9], BAD = '#8b5cf6';
const CHANT = [[.15, '一', 'chant1'], [.85, '二', 'chant2'], [1.55, '三', 'chant3']], SOUND = { stand: 'splash', slip: 'slip', slow: 'shell', dizzy: 'spin' };

const PROPS = {
  stand: k => { k.cyl(0, 1.95, 0, .42, .56, .62, '#3aa8ff', { c2: '#7cc8ff', p: 'band', s: .2, all: 1, fade: .1 }); k.cyl(0, 2.5, 0, .48, .48, .06, '#d8f4ff'); k.torus(0, 2.56, 0, .5, .05, '#ffffff', { up: 1, n: 20 }); },      // 頂水桶
  slow: k => { k.ball(0, 1.05, -.72, [.42, .78, .78], '#e0964f', { c2: '#c9772f', p: 'wave', s: .5, all: 1 }); for (const s of [-1, 1]) for (const r of [.52, .28]) k.torus(s * .36, 1.05, -.72, r, .07, '#9a5b2e', { up: 1, ry: Math.PI / 2, n: 22 }); },      // 蝸牛殼
  dizzy: k => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; k.at(Math.sin(a) * .85, 2.35, Math.cos(a) * .85, a, q => q.sign(STAR(.27), .1, '#ffd633')); } }      // 頭上的星星
};
const peel = k => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; k.at(0, .1, 0, a, q => q.ball(0, 0, .45, [.17, .07, .5], '#ffd633', { n: 10 })); } k.cyl(0, .1, 0, .12, .07, .35, '#8a5a3c', { n: 8 }); };

export default { make({ g, build, root, hud, actors, cam, fx, sound, flow }) {
  const doll = build(woodenDoll), edge = el('div', 'edge'), say = el('b', 'say'); doll.position.set(15.6, .5, 0); doll.rotation.y = AWAY; say.hidden = true; root.append(edge, say); cam.home([1.4, 25, 28], [1.1, 1.2, 0]);      // 從高一點看，一人一條線才分得開
  const cone = new THREE.ConeGeometry(1, 1, 28, 1, true); cone.translate(0, -.5, 0); cone.rotateX(-Math.PI / 2); const beam = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: '#ffe45c', transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide })); beam.position.set(...EYE); beam.visible = false; g.add(beam);
  let now = '', first = true, lt = 0, step = 0, heart = 0, lock = null, turn = AWAY, peels = []; const aim = new THREE.Vector3(), kinds = new Map(), made = {}, places = new Map(), race = [];

  function light(l) {
    if (l === now) return; now = l; lt = step = heart = 0; edge.style.setProperty('--c', COLOR[l]); edge.className = 'edge ' + l; say.hidden = true;
    if (l === 'green') { turn = AWAY; lock = null; cam.back(4); sound.music('run'); if (first) { hud.slam('衝！', { color: COLOR.green, hold: .6 }); sound.play('go'); first = false; } }
    else if (l === 'yellow') { turn = WATCH; speak('木頭人！'); sound.play('turn'); }
    else { turn = WATCH; sound.music(''); sound.play('stop'); hud.slam('停！', { color: COLOR.red, hold: .45 }); cam.shake(.25); }
  }
  function speak(t) { say.textContent = t; say.hidden = false; say.style.animation = 'none'; void say.offsetWidth; say.style.animation = ''; }
  // 抓到：探照燈鎖住、鏡頭推近、懲罰上身
  function caught(no, pen) {
    const at = actors.at(no); if (!at) return; lock = { no, left: 1.15 }; fx.burst({ x: at.x, y: at.y + 2, z: at.z }, { n: 26, colors: ['#ffd633', '#ffffff', BAD] }); sound.play('caught'); hud.slam('抓到！', { color: BAD, hold: .8, cls: 'low' }); if (!cam.busy || A) cam.near(at, 10.5, 9.5, 8);
    setTimeout(() => sound.play(SOUND[pen]), 300); if (pen === 'slip') { const m = build(peel); m.scale.setScalar(1.5); m.position.set(at.x + .7, at.y, at.z + .2); peels.push([m, 1.6]); }
  }
  function arrive(no, place) { const at = actors.at(no); places.set(no, place); if (!at) return; fx.burst({ x: 12.4, y: 2, z: at.z }, { n: place === 1 ? 110 : 45, up: 11, speed: 7 }); sound.play('finish'); if (place === 1) { sound.play('cheer'); cam.shake(.2); } }
  function wear(no, k) { if (kinds.get(no) === k) return; kinds.set(no, k); let m = null; if (PROPS[k]) { made[k] ||= build(PROPS[k]); made[k].visible = false; m = made[k].clone(); m.visible = true; m.userData.spin = k === 'dizzy'; } actors.prop(no, m); }
  // 分隊：兩隊的臉排在左右上角，到了就亮起來
  function team(v, f) { if (f.mode !== 'team') return; if (!race.length) f.sides.forEach(s => { const i = TEAMS.findIndex(t => t.id === s.id), r = el('div', 'race ' + 'lr'[i]); r.style.setProperty('--c', TEAMS[i].color); for (const no of s.members) { const p = face(actors.face(no)); r.append(p); race.push([no, p]); } root.append(r); }); for (const [no, p] of race) { const q = v.players.find(x => x.no === no); p.classList.toggle('in', !!q?.done); p.hidden = !q; } }

  // ---- 示範：珍奶乖乖停下來，恐龍手太快被抓 ----
  let A, B, pa, pb, cue; const ax = path([.5, -5], [2.8, 3], [5.8, 3], [7.7, 11.6], [7.9, 12.6]), bx = path([.5, -5.6], [3.95, 4.4], [4.9, 1.2], [6.2, 1.2], [9, 9.5]);
  function start() {
    A = actors.extra('boba', { scale: 1.9 }); B = actors.extra('dino', { scale: 1.9 }); pa = hud.pad('one', 'boba'); pb = hud.pad('two', 'dino'); cam.shot([4.5, 8.6, 21], [5, 2.6, 0], 4); const both = (tap, c) => { for (const p of [pa, pb]) { p.tap(tap); p.color(c); } };
    both(false, COLOR.green);
    cue = cues([[.5, () => { light('green'); both(true, COLOR.green); }], [2.6, () => { light('yellow'); both(true, COLOR.yellow); pa.tap(false); }], [3.3, () => { light('red'); pa.color(COLOR.red); pb.color(COLOR.red); pa.mark('✓'); }],
      [3.95, () => { pb.color(BAD); pb.mark('✕'); pb.tap(false); caught(B.no, 'slip'); }], [5.8, () => { light('green'); pa.mark(''); pb.mark(''); both(true, COLOR.green); cam.shot([6.5, 8.6, 20], [7.5, 2.6, 0], 4); }], [7.7, () => { pa.tap(false); pa.mark('✓'); arrive(A.no, 1); }]]);
  }
  return {
    demo(t) {
      if (!A) start(); cue(t); const x = ax(t), y = bx(t), run = v => (v ? 1 : 0);
      A.pose(x, x > 11.6 ? .5 : 0, -1.9, t > 7.9 ? 0 : AWAY, t > 7.9 ? 5 : t > 3.3 && t < 5.8 ? 3 : run((t > .5 && t < 2.8) || t > 5.8)); B.pose(y, 0, 1.9, AWAY, t > 3.95 && t < 5.7 ? 4 : run((t > .5 && t < 3.95) || (t > 6.2 && t < 9)));
    },
    demoEnd() { if (A) { A.remove(); B.remove(); pa.remove(); pb.remove(); A = null; } hud.hush(); sound.music(''); now = ''; first = true; edge.className = 'edge'; say.hidden = true; lock = null; turn = AWAY; places.clear(); },
    update(v, f) {
      light(v.light); team(v, f);
      for (const p of v.players) { const k = p.pen?.k || ''; wear(p.no, k); actors.note(p.no, k === 'stand' ? Math.ceil(p.pen.left) : k === 'dizzy' ? p.pen.need : p.done ? places.get(p.no) || '✓' : ''); }
    },
    event(e) { if (e.k === 'caught') caught(e.no, e.pen); else if (e.k === 'finish') arrive(e.no, e.place); },
    frame(dt, t) {
      lt += dt; if (now === 'green' && step < 3 && lt >= CHANT[step][0]) { speak(CHANT[step][1] + (step === 2 ? '……' : '')); sound.play(CHANT[step][2]); step++; }
      doll.rotation.y += (turn - doll.rotation.y) * (1 - Math.exp(-(now === 'green' ? 7 : 16) * dt)); const dance = now === 'green' ? 1 : 0; doll.rotation.z = Math.sin(t * 8) * .035 * dance; doll.scale.y = 1 + Math.abs(Math.sin(t * 8)) * .03 * dance;
      const red = now === 'red'; beam.visible = red || !!lock;
      if (beam.visible) {
        if (red && (heart -= dt) < 0) { heart = .75; sound.play('heart'); }
        const at = lock && actors.at(lock.no); if (at) aim.lerp(new THREE.Vector3(at.x, at.y + 1, at.z), 1 - Math.exp(-20 * dt)); else aim.set(-.5 + Math.sin(lt * 2.3 - 1.2) * 9.5, 0, 1 + Math.sin(lt * 3.7) * 2.6);
        beam.lookAt(aim); const d = aim.distanceTo(beam.position), r = lock ? 1.5 : 1.9; beam.scale.set(r, r, d); beam.material.color.set(lock ? '#ff5a6e' : '#ffe45c');
      }
      if (lock && (lock.left -= dt) < 0) { lock = null; cam.back(5); }
      peels = peels.filter(p => (p[1] -= dt) > 0 || (p[0].removeFromParent(), false));
      if (!say.hidden) { const [x, y] = cam.screen(15.4, 9.2, 0); say.style.left = Math.min(x, innerWidth - say.offsetWidth / 2 - innerHeight * .04) + 'px'; say.style.top = Math.max(y, 21 * innerHeight / 100) + 'px'; }
    },
    close() { sound.music(''); }
  };
} };
