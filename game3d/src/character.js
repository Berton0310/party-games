// 角色：外觀（四種口味）＋ 程式化動作。每個動作把數值寫進姿勢陣列，切換時做混合。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import glb from '../assets/boba.glb';
import glbLow from '../assets/boba_low.glb';
import brown from '../assets/skin_brown.webp';
import taro from '../assets/skin_taro.webp';
import matcha from '../assets/skin_matcha.webp';
import berry from '../assets/skin_berry.webp';
import rough from '../assets/skin_rough.webp';
import { SATURATE } from './baked.js';

export const FLAVORS = { brown: '黑糖', taro: '芋頭', matcha: '抹茶', berry: '草莓' };
const { sin, cos, PI, abs, min, max, exp, floor, pow } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const sm = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

const BONES = ['root','pelvis','hips','chest','eyeL','eyeR','mouthA','mouthB','straw','armL','foreL','armR','foreR','legL','shinL','footL','legR','shinR','footR'];
const N = BONES.length, IX = Object.fromEntries(BONES.map((b, i) => [b, i]));
// 每根骨頭 9 個數：位移 3、旋轉 3、縮放 3
class Pose {
  constructor() { this.a = new Float32Array(N * 9); this.reset(); }
  reset() { this.a.fill(0); for (let i = 0; i < N; i++) this.a.fill(1, i * 9 + 6, i * 9 + 9); this.s('mouthB', 0, 0, 0); return this; }
  p(b, x, y, z) { const i = IX[b] * 9; this.a[i] = x; this.a[i+1] = y; this.a[i+2] = z; return this; }
  r(b, x = 0, y = 0, z = 0) { const i = IX[b] * 9 + 3; this.a[i] = x; this.a[i+1] = y; this.a[i+2] = z; return this; }
  s(b, x, y, z = x) { const i = IX[b] * 9 + 6; this.a[i] = x; this.a[i+1] = y; this.a[i+2] = z; return this; }
  squash(k) { const w = 1 / Math.sqrt(k); return this.s('hips', w, k, w); }   // 壓扁拉長時體積不變
  eyes(h, w = 1) { return this.s('eyeL', w, h, 1).s('eyeR', w, h, 1); }
  mouth(o, w = 1) { return o ? this.s('mouthA', 0, 0, 0).s('mouthB', w, w * o, 1) : this.s('mouthA', w, w, 1).s('mouthB', 0, 0, 0); }
}

const blink = (t, seed) => { const k = (t + seed * 3.7) % 3.4; return k < .14 ? max(.08, abs(k - .07) / .07) : 1; };

export const MOVES = {
  idle(P, t, c) {
    const b = sin(t * 2.6 + c.seed * 6);
    P.squash(1 + .022 * b).r('hips', 0, .05 * sin(t * .9 + c.seed), .035 * sin(t * 1.3 + c.seed * 9)).r('chest', .02 * b, .1 * sin(t * .7 + c.seed * 4), 0);
    P.r('armL', .1, 0, -.18 + .06 * b).r('armR', .1, 0, .18 - .06 * b).r('foreL', -.25, 0, -.1).r('foreR', -.25, 0, .1);
    P.r('legL', 0, .12, .04).r('legR', 0, -.12, -.04).eyes(blink(t, c.seed));
  },
  run(P, t, c) {
    const f = t * 10.5 * (c.pace || 1), s = sin(f), k = cos(f), bob = abs(s);
    P.p('pelvis', .035 * s, .05 + .12 * bob - .05, 0).r('pelvis', .16, .16 * k, .07 * s);
    P.squash(.95 + .09 * bob).r('hips', .1, -.1 * k, -.1 * s).r('chest', .03 + .04 * cos(f * 2), -.14 * k, -.05 * s);
    const leg = (L, p) => { const a = sin(p), d = cos(p); P.r('leg' + L, -.98 * a - .1, 0, 0).r('shin' + L, .25 + .95 * clamp(-d * .8 + .25 - a * .25), 0, 0).r('foot' + L, .22 * d - .05, 0, 0); };
    leg('L', f + PI / 2); leg('R', f - PI / 2);
    P.r('armL', 1.0 * k, .1, .28 + .16 * bob).r('armR', -1.0 * k, -.1, -.28 - .16 * bob).r('foreL', -.75, 0, .25).r('foreR', -.75, 0, -.25);
    P.eyes(blink(t, c.seed)).mouth(.75 + .2 * bob, .9);
  },
  jump(P, t, c) {        // 0～.16 蓄力，.16～.80 在空中，之後落地
    const T = t, air = clamp((T - .16) / .64), h = 4 * air * (1 - air) * 1.35;
    const wind = sm(T, 0, .13) * (1 - sm(T, .13, .2)), land = T > .8 ? exp(-(T - .8) * 9) * cos((T - .8) * 17) : 0, up = sm(T, .15, .24) * (1 - sm(T, .7, .82));
    c.lift = h;
    P.squash(1 - .3 * wind + .16 * up * (1 - 1.6 * air * (1 - air)) - .3 * land).p('pelvis', 0, -.13 * wind - .12 * max(0, land), 0).r('pelvis', .18 * wind - .1 * up * cos(air * PI), 0, 0);
    P.r('armL', -.3 * up + .7 * wind, 0, .2 + 1.75 * up - .1 * wind).r('armR', -.3 * up + .7 * wind, 0, -.2 - 1.75 * up + .1 * wind).r('foreL', 0, 0, .35 * up).r('foreR', 0, 0, -.35 * up);
    P.r('legL', -.75 * up * sm(air, .05, .4) - .5 * wind, 0, .12 * up).r('legR', .45 * up * sm(air, .05, .4) - .5 * wind, 0, -.12 * up).r('shinL', .95 * up + .9 * wind, 0, 0).r('shinR', .9 * up + .9 * wind, 0, 0).r('footL', .3 * up - .4 * wind, 0, 0).r('footR', .4 * up - .4 * wind, 0, 0);
    P.eyes(1 + .12 * up - .35 * wind).mouth(up > .3 ? 1.1 : 0, 1);
  },
  fall(P, t, c) {        // 絆倒 → 臉朝下滑行彈兩下 → 爬起來
    const go = sm(t, 0, .34), up = sm(t, 1.55, 2.05), d = go * (1 - up);
    const b1 = t > .34 && t < .66 ? sin((t - .34) / .32 * PI) * .34 : 0, b2 = t > .66 && t < .86 ? sin((t - .66) / .2 * PI) * .1 : 0;
    const hit = (t > .34 ? exp(-(t - .34) * 11) : 0) + .6 * (t > .66 ? exp(-(t - .66) * 12) : 0), fl = exp(-max(0, t - .3) * 1.5) * d;
    const hop = sin(clamp(t / .34) * PI) * .42, push = sin(clamp((t - 1.5) / .55) * PI);
    P.p('root', 0, hop + b1 + b2 + .47 * d + .1 * push, .15 * d).r('root', 1.5 * d + .25 * sin(clamp(t / .34) * PI), 0, .12 * sin(t * 15) * fl);
    P.squash(1 + .1 * hop - .05 * hit).s('chest', 1 + .08 * hit, 1, 1 - .16 * hit).r('chest', -.22 * d, 0, .07 * sin(t * 5) * d);
    const a = 2.1 * d, w = sin(t * 26) * fl;
    P.r('armL', -.2 * d + .7 * push, 0, a - .5 * d + .35 * w).r('armR', -.2 * d + .7 * push, 0, -a + .5 * d + .35 * w).r('foreL', 0, 0, .3 * w).r('foreR', 0, 0, .3 * w);
    P.r('legL', .35 * d + .7 * w - .5 * push, 0, .22 * d).r('legR', .35 * d - .7 * w - .5 * push, 0, -.22 * d).r('shinL', .4 * d + .5 * abs(w) + .5 * push, 0, 0).r('shinR', .4 * d + .5 * abs(w) + .5 * push, 0, 0);
    P.eyes(mix(1.1, .12, sm(t, .2, .36) * (1 - sm(t, 1.2, 1.35))), 1.05).mouth(d > .1 ? 1.2 : .8, 1.15);
  },
  freeze(P, t, c) {      // 聽到紅燈：煞住，單腳站著忍住不晃
    const j = sin(t * 31) * .018 + sin(t * 3.1 + c.seed * 9) * .05, in_ = exp(-t * 7) * cos(t * 16), side = c.seed > .5 ? 1 : -1;
    P.p('pelvis', .04 * side, 0, 0).r('pelvis', -.1 - .3 * in_, 0, j + .07 * side).squash(1 + .1 * in_ + .008 * sin(t * 30)).r('chest', -.05 - .2 * in_, 0, -j * 1.4);
    P.r('armL', 0, 0, 1.0 + j * 3 + .3 * in_).r('armR', 0, 0, -1.0 + j * 3 - .3 * in_).r('foreL', 0, 0, .25).r('foreR', 0, 0, -.25);
    const A = side > 0 ? 'R' : 'L', B = side > 0 ? 'L' : 'R';
    P.r('leg' + A, -.95, 0, 0).r('shin' + A, 1.15, 0, 0).r('foot' + A, .3, 0, 0).r('leg' + B, .08, 0, -j - .07 * side).r('foot' + B, .02, 0, 0);
    P.eyes(1.16, 1.14).mouth(.35, .8);
  },
  cheer(P, t, c) {
    const q = t * 1.75 + c.seed, f = q % 1, air = clamp((f - .18) / .6), h = 4 * air * (1 - air), g = f < .18 || f > .78 ? 1 : 0, w = sin(t * 15);
    c.lift = h * .55;
    P.squash(g ? .84 + .1 * abs(f - .98) : 1.07).r('hips', 0, .35 * sin(q * PI), .1 * sin(q * PI)).r('chest', -.12, 0, .06 * w);
    P.r('armL', 0, 0, 1.95 + .22 * w).r('armR', 0, 0, -1.95 + .22 * w).r('foreL', 0, 0, .3 + .25 * w).r('foreR', 0, 0, -.3 + .25 * w);
    P.r('legL', -.25 * h, 0, .3 * h).r('legR', -.25 * h, 0, -.3 * h).r('shinL', .6 * h, 0, 0).r('shinR', .6 * h, 0, 0);
    P.eyes(mix(1, .2, sm(sin(t * 2.1), .1, .3))).mouth(0, 1.25);
  },
};
MOVES.dizzy = (P, t) => {      // 頭暈：手張開、身體晃，轉圈由外面轉
  const w = sin(t * 5), v = cos(t * 5);
  P.p('pelvis', .08 * w, 0, .08 * v).r('pelvis', .16 * v, 0, .16 * w).squash(1 + .04 * sin(t * 10)).r('hips', 0, 0, .12 * v).r('chest', .1 * w, 0, -.1 * v);
  P.r('armL', .2 * w, 0, 1.25 + .3 * v).r('armR', -.2 * w, 0, -1.25 + .3 * w).r('foreL', 0, 0, .3 * w).r('foreR', 0, 0, .3 * v);
  P.r('legL', .25 * w, 0, .16).r('legR', -.25 * w, 0, -.16).r('shinL', .25, 0, 0).r('shinR', .25, 0, 0).eyes(.3 + .15 * w, 1.1).mouth(.5, .7);
};
export const LENGTH = { jump: 1.25, fall: 2.15 };

let proto, protoLow, mats;
export async function loadCharacter(maxAniso = 4) {
  const get = async b => (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')).scene;
  [proto, protoLow] = await Promise.all([get(glb), get(glbLow)]);
  const tl = new THREE.TextureLoader(), tex = async (u, srgb) => { const t = await tl.loadAsync(u); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const ro = await tex(rough); ro.magFilter = ro.minFilter = THREE.NearestFilter; ro.generateMipmaps = false;
  mats = {};
  for (const [k, u] of Object.entries({ brown, taro, matcha, berry })) {
    const m = new THREE.MeshStandardMaterial({ map: await tex(u, true), roughnessMap: ro, roughness: 1, metalness: 0, envMapIntensity: 1 });
    dress(m); mats[k] = m;
  }
}
export function dress(m) {
    m.onBeforeCompile = s => {            // 邊緣光：讓角色從背景浮出來
      s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', SATURATE).replace('#include <opaque_fragment>',
        `float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
         outgoingLight += diffuseColor.rgb * rim * (.3 + .55 * saturate(normal.y)) + vec3(1.,.95,.9) * rim * .07;
         #include <opaque_fragment>`);
    };
}

export class Character {
  constructor(flavor, seed = Math.random(), low = false, custom = null) {
    this.seed = seed; this.obj = clone(custom ? custom : low ? protoLow : proto); this.bones = [];
    this.obj.traverse(o => { if (o.isSkinnedMesh) { if (!custom) o.material = mats[flavor]; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; this.mesh = o; } const i = IX[o.name]; if (i !== undefined && o.isBone) this.bones[i] = o; });
    this.rest = this.bones.map(b => b.position.clone());
    this.group = new THREE.Group(); this.group.add(this.obj);
    this.P = new Pose(); this.Q = new Pose(); this.out = new Float32Array(this.P.a);
    this.move = 'idle'; this.t = seed * 5; this.fade = 1; this.lift = 0; this.sway = new THREE.Vector2(); this.sv = new THREE.Vector2(); this.last = new THREE.Vector3(); this.speed = 0;
  }
  set flavor(f) { this.mesh.material = mats[f]; }
  play(m, speed = .14) { if (m === this.move && !LENGTH[m]) return; this.Q.a.set(this.out); this.move = m; this.t = m === 'idle' || m === 'cheer' || m === 'run' ? this.seed * 5 : 0; this.fade = 0; this.fs = speed; this.age = 0; }
  update(dt) {
    this.t += dt; this.age = (this.age || 0) + dt; this.fade = min(1, this.fade + dt / (this.fs || .14)); this.lift = 0;
    MOVES[this.move](this.P.reset(), this.t, this);
    const a = this.P.a, q = this.Q.a, o = this.out, k = sm(this.fade);
    for (let i = 0; i < o.length; i++) o[i] = mix(q[i], a[i], k);
    // 吸管用彈簧跟著身體晃
    const tx = -o[IX.chest * 9 + 3] * 1.1 - o[IX.pelvis * 9 + 3] * .8 - o[IX.pelvis * 9 + 1] * 1.6, tz = -o[IX.hips * 9 + 5] * 1.3 - o[IX.pelvis * 9 + 5];
    const n = max(1, Math.ceil(dt / .012)), h = dt / n;
    for (let i = 0; i < n; i++) { this.sv.x += ((tx - this.sway.x) * 260 - this.sv.x * 9) * h; this.sv.y += ((tz - this.sway.y) * 260 - this.sv.y * 9) * h; this.sway.x += this.sv.x * h; this.sway.y += this.sv.y * h; }
    for (let i = 0; i < N; i++) {
      const b = this.bones[i], j = i * 9, r = this.rest[i];
      b.position.set(r.x + o[j], r.y + o[j+1], r.z + o[j+2]); b.rotation.set(o[j+3], o[j+4], o[j+5]); b.scale.set(max(.001, o[j+6]), max(.001, o[j+7]), max(.001, o[j+8]));
    }
    const s = this.bones[IX.straw]; s.rotation.x += clamp(this.sway.x, -.35, .35); s.rotation.z += clamp(this.sway.y, -.35, .35);
    this.obj.position.y = this.lift * k;
  }
}
