// 看全部角色（在瀏覽器裡跑，由 look.mjs 打開）。點一個放大、左右拖著轉，下面換動作
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Character } from '../src/character.js';
import { toy, topOf } from '../src/toy.js';
const { list, glb } = window.LOOK, q = new URLSearchParams(location.search), MOVES = [['idle', '站'], ['run', '跑'], ['jump', '跳'], ['cheer', '歡呼'], ['fall', '跌倒'], ['freeze', '定住'], ['dizzy', '頭暈']];
const UP = { jump: 1.35, cheer: .55, run: .12, fall: .5 };      // 會離地的動作，鏡頭多留一點天空
const el = (t, c, x = '') => { const e = document.createElement(t); e.className = c; e.textContent = x; return e; };
document.head.append(el('style', '', `*{box-sizing:border-box;margin:0}html,body{height:100%;background:#a9cdef;font-family:"Microsoft JhengHei","Noto Sans TC",sans-serif;font-weight:800;color:#1f2550}canvas{position:fixed;inset:0;pointer-events:none}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(${q.get('cell') || 190}px,1fr));padding:0 0 84px}.cell{height:${q.get('h') || 250}px;border:0;background:none;font:inherit;color:inherit;font-size:19px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:6px;cursor:pointer;position:relative}.cell.big{position:fixed;inset:0 0 84px;height:auto;width:100%;font-size:34px;touch-action:none;cursor:grab}.one{overflow:hidden}.one .cell:not(.big){visibility:hidden}
.bar{position:fixed;left:0;right:0;bottom:0;height:84px;display:flex;gap:10px;justify-content:center;align-items:center;background:#1f2550;z-index:2;overflow:auto}.bar button{font:inherit;font-size:20px;padding:12px 18px;border:0;border-radius:14px;background:#fff;color:#1f2550;cursor:pointer;white-space:nowrap}.bar button.on{background:#ffd23a}`));
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setClearColor(0, 0);
const stage = new THREE.Scene(); stage.add(new THREE.HemisphereLight('#e6f4ff', '#a99be8', 1.95)); const sun = new THREE.DirectionalLight('#fff4dc', 2); sun.position.set(-5, 11, 9); stage.add(sun);
const plate = new THREE.Mesh(new THREE.CylinderGeometry(.86, .92, .1, 48), new THREE.MeshLambertMaterial({ color: '#f4f7ff' })); plate.position.y = -.06; stage.add(plate);
const blob = new THREE.Mesh(new THREE.CircleGeometry(.5, 32), new THREE.MeshBasicMaterial({ color: '#8fa0c8', transparent: true, opacity: .55 })); blob.rotation.x = -Math.PI / 2; blob.position.y = .004; stage.add(blob);
const cam = new THREE.PerspectiveCamera(20, 1, .1, 60), all = new Map();
async function load(n) { const g = (await new GLTFLoader().loadAsync(await glb(n))).scene, c = new Character('', .2 + all.size * .13 % .7, false, g); c.group.traverse(o => { if (o.isMesh) o.material = toy; }); c.top = topOf(g); c.high = new THREE.Box3().setFromObject(g).max.y; c.yaw = -.42; all.set(n, c); return c; }
const look = (c, asp, top, lie) => { const h = Math.max(top, 1.95) + .25, H = Math.max(h, 2.1 / asp); cam.aspect = asp; const x = lie ? Math.sin(c.group.rotation.y) * .8 : 0, z = lie ? Math.cos(c.group.rotation.y) * .8 : 0, y = lie ? .45 : h / 2; cam.position.set(x, y + H * .9, z + H * 2.95); cam.lookAt(x, y - .08, z); cam.updateProjectionMatrix(); };

async function faces() {      // 選角色用的大頭照：透明背景，帽子再高也要拍到
  r.setPixelRatio(1); r.setSize(440, 440); plate.visible = blob.visible = false; r.shadowMap.enabled = true; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03; Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.8, bottom: -2.5 });
  const out = {}, c2 = document.createElement('canvas'); c2.width = c2.height = 220; const x = c2.getContext('2d'); x.imageSmoothingQuality = 'high';
  for (const [n] of list) { const c = await load(n); c.group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); c.play('idle'); c.fade = 1; c.update(.4); c.group.rotation.y = -.5; stage.add(c.group); const b = .86, t = Math.max(1.98, Math.min(c.high, c.top + .35) + .06), w = t - b, k = new THREE.OrthographicCamera(-w / 2, w / 2, w / 2, -w / 2, .1, 40); k.position.set(0, (b + t) / 2 + 2.4, 12); k.lookAt(0, (b + t) / 2, 0); r.render(stage, k); x.clearRect(0, 0, 220, 220); x.drawImage(r.domElement, 0, 0, 220, 220); out[n] = c2.toDataURL('image/webp', .88); c.group.removeFromParent(); }
  const p = el('pre', '', JSON.stringify(out)); p.id = 'faces'; document.body.replaceChildren(p);
}
async function gallery() {
  const grid = el('div', 'grid'), bar = el('div', 'bar'), cells = new Map(); let move = q.get('m') || 'idle', big = null; document.body.append(r.domElement, grid, bar); const at = +(q.get('t') || 0), yaw = +(q.get('yaw') || 0), pick = (q.get('n') || '').split(',').filter(Boolean);
  const play = m => { move = m; for (const c of all.values()) { c.play(m); } for (const b of bar.children) b.classList.toggle('on', b.dataset.m === m); };
  const open = n => { big = n; document.body.classList.toggle('one', !!n); for (const [k, d] of cells) d.classList.toggle('big', k === n); back.hidden = !n; };
  const back = el('button', '', '看全部'); back.hidden = true; back.onclick = () => open(null); for (const [m, t] of MOVES) { const b = el('button', '', t); b.dataset.m = m; b.onclick = () => play(m); bar.append(b); } bar.append(back);
  for (const [n, label] of list) { if (pick.length && !pick.includes(n)) continue; const d = el('button', 'cell', label); grid.append(d); cells.set(n, d); let x0 = null, moved = 0; d.onpointerdown = e => { if (big) { x0 = e.clientX; d.setPointerCapture(e.pointerId); } moved = 0; }; d.onpointermove = e => { if (x0 !== null) { all.get(n).yaw += (e.clientX - x0) * .012; moved += Math.abs(e.clientX - x0); x0 = e.clientX; } }; d.onpointerup = () => { x0 = null; }; d.onclick = () => { if (!big) open(n); }; }
  const fit = () => r.setSize(innerWidth, innerHeight); addEventListener('resize', fit); fit(); let last = performance.now();
  const draw = dt => {
    r.setScissorTest(false); r.clear(); r.setScissorTest(true);
    for (const [n, d] of cells) { const c = all.get(n); if (!c || (big && big !== n)) continue; const b = d.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) continue; if (dt) { c.update(dt); if ((move === 'jump' && c.t > 1.5) || (move === 'fall' && c.t > 2.6)) c.play(move); }
      const H = b.height - (big ? 46 : 30); c.group.rotation.y = c.yaw + yaw; stage.add(c.group); look(c, b.width / H, c.high + (UP[move] || 0), move === 'fall'); r.setViewport(b.left, innerHeight - b.top - H, b.width, H); r.setScissor(b.left, innerHeight - b.top - H, b.width, H); r.render(stage, cam); c.group.removeFromParent(); }
  };
  await Promise.all([...cells.keys()].map(load)); play(move); if (q.get('big')) open(q.get('big'));
  if (at) { for (const c of all.values()) { c.fade = 1; for (let i = 0; i < at * 60; i++) { c.update(1 / 60); } } r.setAnimationLoop(() => draw(0)); } else r.setAnimationLoop(now => { draw(Math.min(.05, Math.max(.001, (now - last) / 1000))); last = now; });
}
(q.has('faces') ? faces() : gallery()).catch(e => { document.body.append(el('pre', '', String(e.stack || e))); });
