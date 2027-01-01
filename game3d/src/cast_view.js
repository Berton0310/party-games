// 角色候選的拍照棚：每次畫一個角色
import * as THREE from 'three'; import './tone.js'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadCharacter, Character, dress } from './character.js';
import onigiri from '../assets/cast/onigiri.glb'; import bao from '../assets/cast/bao.glb'; import pineapple from '../assets/cast/pineapple.glb'; import bear from '../assets/cast/bear.glb'; import cat from '../assets/cast/cat.glb'; import magpie from '../assets/cast/magpie.glb'; import capy from '../assets/cast/capy.glb'; import kidcap from '../assets/cast/kidcap.glb'; import kidbun from '../assets/cast/kidbun.glb'; import astro from '../assets/cast/astro.glb'; import cloud from '../assets/cast/cloud.glb';
const G = { onigiri, bao, pineapple, bear, cat, magpie, capy, kidcap, kidbun, astro, cloud };
document.body.innerHTML = ''; const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(devicePixelRatio); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; document.body.append(r.domElement);
const s = new THREE.Scene(), sky = (k = 1) => new THREE.Mesh(new THREE.SphereGeometry(60, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; void main(){ float h=normalize(d).y; vec3 c=mix(vec3(1.,.50,.62),vec3(.42,.30,.95),smoothstep(-.12,.16,h)); c=mix(c,vec3(.10,.22,.85),smoothstep(.12,.7,h)); c=mix(c,vec3(1.,.66,.60),smoothstep(-.06,-.3,h)); gl_FragColor=vec4(c*${k.toFixed(2)},1.);\n#include <colorspace_fragment>\n}` }));
s.add(sky());
const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(60, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(.62, .58, .72), side: THREE.BackSide })));
for (const [x, y, z, w, h, k] of [[-18, 22, 18, 20, 14, 5], [26, 12, 10, 9, 20, 2.6], [0, 14, -30, 30, 8, 3]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k * .98, k * .94), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); es.add(p); }
s.environment = new THREE.PMREMGenerator(r).fromScene(es, .02).texture; s.environmentIntensity = .75;
const d = new THREE.DirectionalLight('#fff0da', 2.5); d.position.set(-3.2, 6, 5); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.normalBias = .02; d.shadow.radius = 4; const q = d.shadow.camera; q.left = q.bottom = -3; q.right = q.top = 3; s.add(d);
const back = new THREE.DirectionalLight('#ff9ad0', 1.3); back.position.set(3, 3, -5); s.add(back);
const isl = (a, b, y, h, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 72), new THREE.MeshStandardMaterial({ color: c, roughness: .5 })); m.position.y = y; m.receiveShadow = true; s.add(m); };
isl(1.45, 1.45, -.1, .2, '#35d6a4'); isl(1.56, 1.5, -.25, .22, '#ffffff'); isl(1.5, .9, -.72, .75, '#6a35e0');
const puff = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, emissive: '#ff9ac8', emissiveIntensity: .22 });
for (const [x, y, z, k] of [[-3.6, -.9, -5, 1.1], [-2.6, -1.1, -5.4, .9], [3.9, -.5, -6, 1.2], [2.9, -.9, -5.5, .9], [5, -.9, -6, 1], [-4.9, 3.3, -11, .8], [-4, 3.2, -11, 1], [4.4, 4, -12, .9], [5.3, 3.9, -12, .7]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(k, 24, 16), puff); m.position.set(x, y, z); m.scale.y = .75; s.add(m); }
const c = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, .1, 200);
(async () => {
  await loadCharacter(8); const L = {};
  for (const [k, b] of Object.entries(G)) { const g = (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')).scene; g.traverse(o => { if (o.isMesh) { dress(o.material); o.material.envMapIntensity = 1; } }); L[k] = g; }
  let cur; window.shot = (n, mv = 'idle', t = .6, yaw = -.32) => { if (cur) s.remove(cur.group); cur = new Character('brown', .2, false, L[n] || null); cur.play(mv); cur.t = 0; cur.fade = 1; for (let i = 0; i < t * 60; i++) cur.update(1 / 60); cur.group.rotation.y = yaw; s.add(cur.group); c.position.set(0, 1.55, 7.0); c.lookAt(0, .98, 0); r.render(s, c); };
  window.ready = 1;
})().catch(e => console.error(e));
