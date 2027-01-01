// 大螢幕：只負責畫。位置全部聽伺服器的
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Character } from '../src/character.js'; import { Kit, mapMaterial, paintedSky, toonSea } from '../src/mapkit.js'; import { MAPS } from '../src/maps.js'; import '../src/hub.js'; import { SCENES } from './scenes.mjs';
const $ = s => document.querySelector(s), INK = ['#2a2540', '#ff3f5e', '#ffb52e', '#25b36b', '#2f8cff', '#fffdf8'], WID = [10, 22, 60];
const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); $('#v').append(r.domElement);
const toy = new THREE.MeshLambertMaterial({ vertexColors: true }); toy.onBeforeCompile = x => { x.fragmentShader = x.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * (.14 + .5 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.));\n#include <opaque_fragment>'); };
const LD = new GLTFLoader(), models = {}, model = n => (models[n] ||= LD.loadAsync(`glb/${n}.glb`).then(g => g.scene)), who = new Map();
let scene, cam, now = '', drawer = 0;
// 畫布
const pad = document.createElement('canvas'); pad.width = 1200; pad.height = 740; const cx = pad.getContext('2d'); cx.lineCap = cx.lineJoin = 'round'; const tex = new THREE.CanvasTexture(pad); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; let pen = null;
const ink = m => { if (m.all) { cx.fillStyle = INK[5]; cx.fillRect(0, 0, 1200, 740); pen = null; } for (const s of m.list) { cx.strokeStyle = INK[s.c]; cx.lineWidth = WID[s.w]; cx.beginPath(); let i = 0; if (s.s || !pen) { pen = [s.p[0] * 1.2, s.p[1] * .74]; } cx.moveTo(...pen); for (; i < s.p.length; i += 2) { pen = [s.p[i] * 1.2, s.p[i + 1] * .74]; cx.lineTo(...pen); } cx.stroke(); } tex.needsUpdate = true; };
function stage(name) {
  if (name === now) return; now = name; const m = MAPS[name], k = new Kit(); scene?.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.geometry.dispose(); }); scene?.background?.dispose?.(); scene = new THREE.Scene(); scene.background = paintedSky(m.sky); m.build(k); scene.add(k.build(mapMaterial())); if (m.sea) { const w = toonSea(...(m.seaCol || [])); w.position.y = m.sea; scene.add(w); }
  scene.add(m.hemi ? new THREE.HemisphereLight(...m.hemi) : new THREE.HemisphereLight('#e6f4ff', '#a99be8', 1.95)); const d = new THREE.DirectionalLight(m.sun?.[0] || '#fff4dc', m.sun?.[1] || 2); d.position.set(-13, 30, 15); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.normalBias = .05; d.shadow.radius = 1.5; Object.assign(d.shadow.camera, { left: -24, right: 24, top: 18, bottom: -18, near: 1, far: 80 }); scene.add(d);
  cam = new THREE.PerspectiveCamera(m.fov, innerWidth / innerHeight, .5, 900); const at = new THREE.Vector3(...m.look); cam.position.set(...m.cam).sub(at).multiplyScalar(SCENES[name].back || 1).add(at); cam.lookAt(at); if (SCENES[name].draw) { const b = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.4), new THREE.MeshBasicMaterial({ map: tex })); b.position.set(0, 6.5, -3.82); scene.add(b); }
  for (const w of who.values()) if (w.c) { w.c.group.scale.setScalar(SCENES[name].size); scene.add(w.c.group); w.snap = true; } $('#q').style.display = name === 'lobby' ? '' : 'none';
}
async function add(p) { const w = { el: document.createElement('div'), face: p.face, p: null }; w.el.className = 'n'; $('#l').append(w.el); who.set(p.no, w); const g = await model(p.face); if (who.get(p.no) !== w) return; const c = new Character('', (p.no * .37) % 1, false, g); c.group.traverse(e => { if (e.isMesh) { e.material = toy; e.castShadow = e.receiveShadow = true; } }); c.group.scale.setScalar(SCENES[now].size); c.pace = 1.15; w.c = c; w.snap = true; scene.add(c.group); }
const drop = no => { const w = who.get(no); who.delete(no); w.el.remove(); w.c?.group.removeFromParent(); };
const on = {
  hi(m) { const n = m.qr.length, c = $('#q canvas'), x = c.getContext('2d'); c.width = c.height = n + 4; x.fillStyle = '#fff'; x.fillRect(0, 0, n + 4, n + 4); x.fillStyle = '#1f2550'; m.qr.forEach((row, j) => [...row].forEach((v, i) => v === '1' && x.fillRect(i + 2, j + 2, 1, 1))); $('#q small').textContent = m.url; },
  r(m) { stage(m.scene); const d = m.list.find(p => p.no === m.drawer); $('#t').textContent = SCENES[m.scene].draw ? (d ? d.name + ' 正在畫' : '等人加入') : SCENES[m.scene].name; const keep = new Set(m.list.map(p => p.no)); for (const no of [...who.keys()]) if (!keep.has(no)) drop(no); for (const p of m.list) { if (who.has(p.no) && who.get(p.no).face !== p.face) drop(p.no); if (!who.has(p.no)) add(p); const e = who.get(p.no).el; e.textContent = p.name; e.classList.toggle('off', p.off); } },
  s(m) { const t = performance.now(); window.lastSnap = m.p; for (const a of m.p) { const w = who.get(a[0]); if (w) { w.p = a; w.at = t; } } }, d: ink
};
ink({ all: 1, list: [] });
(function open() { const s = new WebSocket(`ws://${location.host}/ws${location.search}`); let iv; s.onmessage = e => { const m = JSON.parse(e.data); on[m.t]?.(m); }; s.onopen = () => { $('#m').style.display = 'none'; const x = r.getContext(), g = x.getExtension('WEBGL_debug_renderer_info'), gpu = g ? x.getParameter(g.UNMASKED_RENDERER_WEBGL) : ''; iv = setInterval(() => { s.send(JSON.stringify({ t: 'fps', v: fps, gpu })); }, 1000); }; s.onclose = () => { clearInterval(iv); $('#m').style.display = ''; $('#m').textContent = '連線斷了，重新連線中'; setTimeout(open, 1000); }; })();
const fit = () => { r.setSize(innerWidth, innerHeight); if (cam) { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } }; addEventListener('resize', fit); fit();
let last = performance.now(), frames = 0, mark = last, fps = 0; const v = new THREE.Vector3(), ACT = ['idle', 'run', 'jump'];
r.setAnimationLoop(t => {
  t = performance.now(); const dt = Math.min(.05, (t - last) / 1000); last = t; if (++frames && t - mark >= 1000) { fps = Math.round(frames * 1000 / (t - mark)); frames = 0; mark = t; } if (!scene) return;
  for (const w of who.values()) { if (!w.c || !w.p) { w.el.style.transform = 'translate(-999px,0)'; continue; } const [, x, y, z, ry, st, vx, vz] = w.p, g = w.c.group, age = Math.min(.05, (t - w.at) / 1000), k = w.snap ? 1 : 1 - Math.exp(-45 * dt); w.snap = false;
    if (Math.hypot(g.position.x - x, g.position.z - z) > 4) g.position.set(x, y, z); g.position.x += (x + vx * age - g.position.x) * k; g.position.z += (z + vz * age - g.position.z) * k; g.position.y += (y - g.position.y) * k; let d = ry - g.rotation.y; g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k;
    if (w.c.move !== ACT[st]) { w.c.play(ACT[st], .1); if (st === 2) w.c.t = .16; } if (st === 2) w.c.t = Math.min(w.c.t, .7); w.c.update(dt); w.c.obj.position.y = 0;
    v.copy(g.position); v.y += 2.15 * g.scale.x; v.project(cam); w.el.style.transform = `translate(-50%,-100%) translate(${(v.x + 1) * innerWidth / 2}px,${(1 - v.y) * innerHeight / 2}px)`; }
  r.render(scene, cam);
}); window.ready = 1;
