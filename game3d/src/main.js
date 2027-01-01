import * as THREE from 'three';
import { loadCharacter, Character, FLAVORS, LENGTH } from './character.js';
import { buildWorld, SUN } from './world.js';

const $ = s => document.querySelector(s), { sin, cos, PI, abs, min, max, exp, random } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), sm = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const manual = location.hash.includes('manual');
const R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
// 自訂色調：亮部柔和收斂但不褪色，中間調加一點對比和飽和
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 c ) {
  c *= toneMappingExposure; float p = max( c.r, max( c.g, c.b ) ), q = p < .6 ? p : .6 + .4 * ( 1. - exp( - ( p - .6 ) / .4 ) );
  c *= q / max( p, 1e-4 ); c = mix( c, vec3( q ), smoothstep( 1.2, 5., p ) * .6 );
  float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = max( mix( vec3( l ), c, 1.1 ), 0. ); return saturate( pow( c, vec3( 1.1 ) ) * 1.04 ); }`);
if (!THREE.ShaderChunk.tonemapping_pars_fragment.includes('smoothstep( 1.2')) console.error('色調函式沒有套用');
R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; $('#view').append(R.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .3, 900);
const sun = new THREE.DirectionalLight('#ffedd0', 2.9); sun.castShadow = true; sun.shadow.normalBias = .035; sun.shadow.bias = -.0004; sun.shadow.radius = 3; scene.add(sun, sun.target);

// ---------- 畫質 ----------
const Q = { high: { px: 2, sh: 4096, t: '高' }, mid: { px: 1, sh: 2048, t: '中' }, low: { px: .75, sh: 0, t: '低' } };
let quality = 'mid';
function setQuality(q) {
  quality = q; const k = Q[q]; R.setPixelRatio(q === 'high' ? min(devicePixelRatio * 1.25, 2) : k.px); sun.castShadow = k.sh > 0;
  if (k.sh) { sun.shadow.mapSize.set(k.sh, k.sh); sun.shadow.map?.dispose(); sun.shadow.map = null; } size(); mark('q', q);
}
function size() { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size);

// ---------- 特效 ----------
class Pool {
  constructor(geo, mat, n) { this.m = new THREE.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.l = Array.from({ length: n }, () => ({ life: 0 })); this.i = 0; this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.s = new THREE.Vector3(); for (let i = 0; i < n; i++) this.m.setColorAt(i, new THREE.Color('#fff')); scene.add(this.m); }
  add(p, v, life, size, color, g = 0, grow = 0) { const i = this.i = (this.i + 1) % this.l.length; Object.assign(this.l[i], { p: p.clone(), v, life, max: life, size, g, grow, r: random() * 6, w: (random() - .5) * 14 }); if (color) { this.m.setColorAt(i, new THREE.Color(color)); this.m.instanceColor.needsUpdate = true; } }
  update(dt) {
    this.l.forEach((o, i) => {
      if (o.life > 0) { o.life -= dt; o.v.y -= o.g * dt; o.v.multiplyScalar(exp(-dt * (o.g ? .9 : 3))); o.p.addScaledVector(o.v, dt); const k = clamp(o.life / o.max); this.q.setFromEuler(this.e.set(o.r + o.w * o.life, o.r * 2, o.w * .7 * o.life)); this.s.setScalar(o.size * (o.grow ? sm(1 - k, 0, .25) * sm(k, 0, .7) : min(1, k * 5))); this.m.setMatrixAt(i, this.M.compose(o.p, this.q, this.s)); }
      else this.m.setMatrixAt(i, this.M.makeScale(0, 0, 0));
    }); this.m.instanceMatrix.needsUpdate = true;
  }
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
let dust, conf, stars, blobs;
function starGeo() { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = i % 2 ? .5 : 1; s[i ? 'lineTo' : 'moveTo'](r * sin(a), r * cos(a)); } return new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }); }
function effects() {
  dust = new Pool(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#aab6ee', emissiveIntensity: .35, roughness: 1 }), 120);
  conf = new Pool(new THREE.PlaneGeometry(.2, .3), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .5, emissive: '#555' }), 320);
  stars = new Pool(starGeo(), new THREE.MeshStandardMaterial({ color: '#ffd23c', emissive: '#ffae00', emissiveIntensity: .6, roughness: .3 }), 40);
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(38,28,100,.62)'); g.addColorStop(.45, 'rgba(38,28,100,.34)'); g.addColorStop(1, 'rgba(38,28,100,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const bg = new THREE.PlaneGeometry(1, 1); bg.rotateX(-PI / 2); blobs = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 64); blobs.frustumCulled = false; scene.add(blobs);
}
const puff = (p, n = 5, k = 1) => { for (let i = 0; i < n; i++) { const a = random() * 6.28; dust.add(V3(p.x + cos(a) * .25, .12, p.z + sin(a) * .25), V3(cos(a) * 2.2 * k, .9 + random(), sin(a) * 2.2 * k), .5 + random() * .3, (.13 + random() * .13) * k, null, 0, 1); } };
const party = (x, z, n) => { const C = ['#ff5f7e', '#ffd23c', '#37c9b6', '#6f8cff', '#ffffff', '#b27bff']; for (let i = 0; i < n; i++) conf.add(V3(x, 1, z), V3((random() - .5) * 9, 8 + random() * 8, (random() - .5) * 9), 2.6 + random() * 1.4, .8 + random() * .5, C[i % 6], 9); };

// ---------- 示範比賽 ----------
const FL = Object.keys(FLAVORS); let count = 12, racers = [], hero, world;
const race = { ph: 'ready', t: 0, turn: 1, round: 0 };
function makeRacers(n) {
  racers.forEach(r => scene.remove(r.c.group)); racers = [];
  for (let i = 0; i < n; i++) {
    const c = new Character(FL[(i * 7 + (i >> 2)) % 4], (i * .618) % 1, n > 6); c.group.traverse(o => { if (o.isMesh) o.castShadow = n <= 24 || i < 24; }); scene.add(c.group); racers.push({ c, i });
  } restart();
}
function restart() {
  const n = racers.length, per = n > 24 ? 10 : n > 8 ? Math.ceil(n / 2) : max(1, n);
  racers.forEach((r, i) => { const row = Math.floor(i / per), k = min(per, n - row * per), col = i % per; Object.assign(r, { x: k > 1 ? (col / (k - 1) - .5) * min(12.6, k * 2.1) * (row % 2 ? .88 : 1) : 0, z: -1.6 - row * 1.5, v: 0, sp: 4.7 + ((i * .37) % 1) * 1.5 - row * .1, busy: 0, done: 0, yaw: 0, step: 0, slip: 0, kx: 0, kz: 0 }); r.c.pace = r.sp / 5.3; r.c.play('idle'); });
  Object.assign(race, { ph: 'ready', t: 0, round: 0 }); banner('');
}
const DUR = { ready: 2.2, green: [3.0, 2.3, 2.6, 2.0, 2.4], red: 2.7 };
let bannerTxt = null;
function banner(t, k = '') { if (t === bannerTxt) return; bannerTxt = t; const b = $('#banner'); b.textContent = t; b.className = t ? 'on ' + k : ''; }
function phase(p) {
  race.ph = p; race.t = 0;
  if (p === 'green') { banner('綠燈，快跑！', 'g'); racers.forEach(r => { r.wait = .05 + random() * .22; }); }
  if (p === 'red') { race.round++; banner('紅燈，不准動！', 'r'); const a = racers.filter(r => !r.done && !r.busy); racers.forEach(r => r.slip = 0);
    const k = max(1, Math.round(a.length / 9)); for (let i = 0; i < k && a.length > 1; i++) a.splice(Math.floor(random() * a.length), 1)[0].slip = .75 + random() * .6; }
  if (p === 'end') banner('抵達終點！', 'g');
}
function stepRace(dt) {
  race.t += dt; const red = race.ph === 'red', go = race.ph === 'green' || race.ph === 'end', alive = racers.filter(r => !r.done);
  if (race.ph === 'ready' && race.t > DUR.ready) phase('green');
  else if (race.ph === 'green' && race.t > DUR.green[race.round % 5]) phase(alive.length ? 'red' : 'end');
  else if (red && race.t > DUR.red) phase('green');
  else if (race.ph === 'end' && race.t > 6) restart();
  if (race.ph !== 'end' && !alive.length) phase('end');
  for (const r of racers) {
    const c = r.c; let want = 0;
    if (r.busy > 0) {
      r.busy -= dt; if (c.move === 'fall') { const k = exp(-c.t * 2.4); r.z -= 7.5 * k * dt * (c.t > .1); if (c.t > .34 && !r.hit) { r.hit = 1; puff(V3(r.x, 0, r.z), 9, 1.5); for (let i = 0; i < 6; i++) stars.add(V3(r.x, .8, r.z), V3((random() - .5) * 6, 3 + random() * 3, (random() - .5) * 6), .8, .16, null, 8); } }
      if (r.busy <= 0) c.play(r.done ? 'cheer' : red ? 'freeze' : 'idle');
    } else if (r.done) {
      const dx = r.gx - r.x, dz = r.gz - r.z, d = Math.hypot(dx, dz);
      if (d > .15) { const s = min(r.sp, d * 4); r.x += dx / d * s * dt; r.z += dz / d * s * dt; r.yaw = Math.atan2(dx, dz); c.play('run'); } else { r.yaw += (PI - r.yaw) * min(1, dt * 7); c.play('cheer'); }
    } else if (go && race.t > (r.wait || 0)) { want = r.sp; c.play('run'); if (random() < dt * .1 && r.v > 3) { c.play('jump', .07); r.busy = .95; r.air = 1; } }
    else if (red && race.t > .12 + (r.wait || 0) * .6) { c.play(r.slip && race.t > r.slip - .5 && race.t < r.slip ? 'run' : 'freeze', .09); if (r.slip && race.t > r.slip) { r.slip = 0; r.hit = 0; c.play('fall', .06); r.busy = LENGTH.fall; r.v = 0; } }
    else if (race.ph === 'ready') c.play('idle');
    if (c.move === 'jump') want = r.sp * .95;
    const stop = red && want === 0; r.v += (want - r.v) * min(1, dt * (want ? 6 : 9)); if (stop && r.v > 2.5 && !r.sk) { r.sk = 1; puff(V3(r.x, 0, r.z + .3), 4, .9); } if (want) r.sk = 0;
    if (!r.done) r.z += r.v * dt;
    if (c.move === 'run') { r.step += dt * 10.5 * c.pace; if (r.step > PI) { r.step -= PI; if (r.i < 24) puff(V3(r.x, 0, r.z - .25), 1, .65); } }
    if (!r.done && r.z > 37.6) { r.done = 1; const o = racers.filter(q => q.done).length - 1, ring = Math.floor(o / 11), a = (o % 11 - 5) * .17; r.gx = sin(a) * (10.3 - ring * 1.5); r.gz = 51 - cos(a) * (10.3 - ring * 1.5); party(r.x, 38.5, racers.length > 24 ? 16 : 46); }
  }
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {     // 不要疊在一起
    const a = racers[i], b = racers[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = 1.18; if (d < m && d > .001 && !a.done && !b.done) { const k = (m - d) / d * .5 * min(1, dt * 12); a.x -= dx * k; b.x += dx * k; a.z -= dz * k * .6; b.z += dz * k * .6; }
  }
  const M = new THREE.Matrix4(); 
  racers.forEach((r, i) => { if (!r.done) { r.x = clamp(r.x, -7.1, 7.1); r.yaw *= exp(-dt * 8); } const y = r.z > 46 && Math.hypot(r.x, r.z - 53) < 6.9 ? .55 : 0; r.c.group.position.set(r.x, y, r.z); r.c.group.rotation.y = r.yaw; r.c.update(dt); const s = (c => c.move === 'fall' ? 2.2 : 1.75 / (1 + c.lift * .5))(r.c); blobs.setMatrixAt(i, M.makeScale(s, 1, s).setPosition(r.x, y + .015, r.z)); });
  blobs.count = racers.length; blobs.instanceMatrix.needsUpdate = true;
  // 木頭人：綠燈背對，紅燈猛回頭
  const face = red || race.ph === 'end' ? 0 : 1, g = world.giant; race.tv = (race.tv || 0) + ((face - race.turn) * (face ? 90 : 210) - (race.tv || 0) * (face ? 15 : 17)) * dt; race.turn += race.tv * dt;
  g.rotation.y = race.turn * PI; const sp = clamp(abs(race.tv) * .012, 0, .09); g.scale.set(1 - sp * .5, 1 + sp, 1 - sp * .5);
  g.rotation.z = race.ph === 'green' ? .03 * sin(race.t * 5) : red ? .012 * sin(race.t * 40) * exp(-race.t * 3) : race.ph === 'end' ? .05 * sin(race.t * 6) : 0;
  const on = red ? sm(race.t, .12, .35) : 0; world.iris.emissiveIntensity = on * 2.2; world.glyph.emissiveIntensity = race.ph === 'green' ? .75 : .12; world.beam.uniforms.a.value = on; world.beams.forEach((b, i) => { b.visible = on > .01; b.rotation.y = (i ? -1 : 1) * .1 + .16 * sin(race.t * 2.2 + i * 2); });
}

// ---------- 鏡頭 ----------
let view = 'auto', cutT = 0, cut = 0, orbit = { a: .35, h: .22, d: 6.2 }, cp = V3(0, 9, -20), cl = V3(0, 2, 8), snap = true, fov = 38;
function leadZ() { const a = racers.filter(r => !r.done).map(r => r.z).sort((p, q) => q - p); return a.length ? a[Math.floor(a.length / 3)] : 42; }
let lz = 0;
function camera(dt) {
  const tall = clamp(1.5 / cam.aspect, 1, 2.6); let P, L, f = 38, v = view;
  const z = leadZ(); lz = snap ? z : lz + (z - lz) * min(1, dt * 2.2);
  if (v === 'auto') { cutT += dt; const shots = ['game', 'front', 'game', 'side', 'giant']; if (race.ph === 'end') v = 'finish'; else { if (cutT > [5.5, 4.6, 6, 4.2, 3.2][cut]) { cut = (cut + 1) % 5; cutT = 0; } v = shots[cut]; if (v === 'giant' && race.ph !== 'red') v = 'game'; if ((v === 'front' || v === 'side') && lz > 31) v = 'game'; } }
  if (v !== camera.last) { snap = true; camera.last = v; lz = z; }
  if (v === 'game') { P = V3(0, 7.6 * (.8 + .2 * tall), lz - 13.5 * tall); L = V3(0, 2.2, lz + 10); f = 42; }
  else if (v === 'front') { P = V3(4.6, 2.1, lz + 9.5 * tall); L = V3(-.3, 1.5, lz - 1); f = 36; }
  else if (v === 'side') { P = V3(-7.6, 2.6, lz - 6.5 * tall); L = V3(2, 1.9, lz + 5); f = 40; }
  else if (v === 'giant') { P = V3(-4, 3.2, 33 - 6 * (tall - 1)); L = V3(0, 6.1, 53); f = 40; }
  else if (v === 'finish') { const a = race.t * .12 - .3; P = V3(sin(a) * 15 * tall, 4.6, 46.5 - cos(a) * 15 * tall); L = V3(0, 3.4, 47); f = 42; }
  else { const d = orbit.d * clamp(1.15 / cam.aspect, 1, 1.9); P = V3(sin(orbit.a) * d * cos(orbit.h), 1.1 + sin(orbit.h) * d, 17 - cos(orbit.a) * d * cos(orbit.h)); L = V3(0, 1.22, 17); f = 30; }
  const k = snap || v === 'hero' ? 1 : min(1, dt * 5); cp.lerp(P, k); cl.lerp(L, k); fov = snap ? f : fov + (f - fov) * k; snap = false;
  cam.position.copy(cp); cam.lookAt(cl); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  // 影子只算鏡頭附近，省效能又清楚
  const c = v === 'hero' ? V3(0, 0, 17) : v === 'giant' || v === 'finish' ? V3(0, 0, 47) : V3(0, 0, lz + (v === 'game' ? 9 : 0)), e = v === 'hero' ? 5 : v === 'front' || v === 'side' ? 15 : 24, s = sun.shadow.camera;
  const tx = e * 2 / (Q[quality].sh || 1); c.x = Math.round(c.x / tx) * tx; c.z = Math.round(c.z / tx) * tx; sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN, 60);
  if (s.right !== e) { s.left = s.bottom = -e; s.right = s.top = e; s.near = 5; s.far = 110; s.updateProjectionMatrix(); }
}

// ---------- 介面 ----------
const mark = (k, v) => document.querySelectorAll(`[data-${k}]`).forEach(b => b.setAttribute('aria-pressed', b.dataset[k] === String(v)));
let heroMove = 'idle', heroT = 0;
function setView(v) { view = v; snap = true; cut = 0; cutT = 0; const h = v === 'hero'; document.body.classList.toggle('hero', h); hero.group.visible = h; racers.forEach(r => r.c.group.visible = !h); if (h) banner(''); mark('v', v); }
function act(m) { heroMove = m; heroT = 0; hero.play(m, .1); mark('m', m); }
function ui() {
  const on = (k, f) => document.querySelectorAll(`[data-${k}]`).forEach(b => b.onclick = () => f(b.dataset[k]));
  on('v', setView); on('q', setQuality); on('m', act); on('f', f => { hero.flavor = f; mark('f', f); });
  on('n', n => { count = +n; makeRacers(count); mark('n', n); if (view === 'hero') setView('auto'); else snap = true; });
  mark('v', 'auto'); mark('n', 12); mark('m', 'idle'); mark('f', 'brown');
  let d = null; const el = R.domElement;
  el.onpointerdown = e => { d = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); }; el.onpointerup = el.onpointercancel = () => d = null;
  el.onpointermove = e => { if (!d || view !== 'hero') return; orbit.a -= (e.clientX - d[0]) * .008; orbit.h = clamp(orbit.h + (e.clientY - d[1]) * .005, -.08, 1.2); d = [e.clientX, e.clientY]; };
  el.addEventListener('wheel', e => { if (view === 'hero') orbit.d = clamp(orbit.d * (1 + e.deltaY * .001), 3.2, 11); }, { passive: true });
  $('#hide').onclick = () => document.body.classList.toggle('clean');
  addEventListener('keydown', e => { if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('clean'); if (e.key === 'f' || e.key === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); });
  const gl = R.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); let name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); const m = name.match(/ANGLE \([^,]+, (.+?)( Direct3D| \(0x|, |\)$)/); $('#gpu').textContent = m ? m[1] : name.slice(0, 48);
}
let T = 0, fr = [], fpsT = 0;
function step(dt) {
  T += dt; world.update(T);
  if (view === 'hero') { heroT += dt; const len = LENGTH[heroMove]; if (len && heroT > len + .5) { heroT = 0; hero.play(heroMove, .1); } else if (len && heroT > len && hero.move !== 'idle') hero.play('idle', .15); hero.update(dt); blobs.count = 1; const s = 1.75 / (1 + hero.lift * .5); blobs.setMatrixAt(0, new THREE.Matrix4().makeScale(s, 1, s).setPosition(0, .015, 17)); blobs.instanceMatrix.needsUpdate = true; world.giant.rotation.y = .12 * sin(T * .7); world.beams.forEach(b => b.visible = false); world.iris.emissiveIntensity = .3; }
  else stepRace(dt);
  for (const p of [dust, conf, stars]) p.update(dt); camera(dt); world.dome.position.copy(cam.position);
}
(async () => {
  const an = min(8, R.capabilities.getMaxAnisotropy());
  await Promise.all([loadCharacter(an), buildWorld(scene, R, an).then(w => world = w)]);
  effects(); hero = new Character('brown', .2); hero.group.position.set(0, 0, 17); hero.group.rotation.y = PI; hero.group.visible = false; scene.add(hero.group);
  ui(); makeRacers(count); setQuality('mid'); step(1 / 60); R.compile(scene, cam); $('#load').remove();
  const draw = () => R.render(scene, cam);
  if (manual) { Object.assign(window, { adv: (s) => { for (let i = 0; i < s * 60; i++) step(1 / 60); draw(); return R.info.render; }, setView, act, race, makeRacers, orbit, setQuality }); return; }
  let last = performance.now();
  R.setAnimationLoop(now => {
    const ms = now - last; last = now; step(min(ms / 1000, .05)); draw(); fr.push(ms); fpsT += ms;
    if (fpsT > 700) { const a = fr.reduce((p, q) => p + q, 0) / fr.length; $('#fps').textContent = Math.round(1000 / a); $('#worst').textContent = Math.round(1000 / [...fr].sort((p, q) => q - p)[Math.floor(fr.length * .02)]); $('#dc').textContent = R.info.render.calls; $('#tri').textContent = Math.round(R.info.render.triangles / 1000) + 'K'; fr = []; fpsT = 0; }
  });
})().catch(e => { $('#load').textContent = '載入失敗：' + e.message; console.error(e); });
