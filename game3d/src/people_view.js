// 人形角色的拍照棚：透明背景、四分之三側面
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadCharacter, Character } from './character.js';
document.body.innerHTML = ''; document.documentElement.style.background = document.body.style.background = 'transparent'; const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(devicePixelRatio); r.setSize(innerWidth, innerHeight); r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; document.body.append(r.domElement);
const s = new THREE.Scene(); s.add(new THREE.HemisphereLight('#ffffff', '#d3bdb4', 2.55));
const d = new THREE.DirectionalLight('#fffaf0', 2.25); d.position.set(-2.4, 5, 5.2); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.normalBias = .03; d.shadow.radius = 6; const q = d.shadow.camera; q.left = q.bottom = -2.6; q.right = q.top = 2.6; s.add(d);
const b = new THREE.DirectionalLight('#fff', 1.1); b.position.set(3.5, 3, -3.5); s.add(b);
// 玩具質感：邊緣微亮、暗部帶暖色
export const toy = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }); m.onBeforeCompile = x => { x.fragmentShader = x.fragmentShader.replace('#include <opaque_fragment>', 'float rimK = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += diffuseColor.rgb * rimK * .45;\n#include <opaque_fragment>'); }; return m; };
const c = new THREE.PerspectiveCamera(17, innerWidth / innerHeight, .1, 100);
(async () => {
  await loadCharacter(8); const L = {}, mat = toy(); let cur;
  window.shot = async (n, mv = 'idle', t = .6, yaw = -.62) => {
    if (!L[n]) { L[n] = (await new GLTFLoader().loadAsync('glb/p_' + n + '.glb')).scene; L[n].traverse(o => { if (o.isMesh) o.material = mat; }); }
    if (cur) s.remove(cur.group); cur = new Character('brown', .2, false, L[n]); cur.play(mv); cur.t = 0; cur.fade = 1; for (let i = 0; i < t * 60; i++) cur.update(1 / 60); cur.group.rotation.y = yaw; s.add(cur.group); cur.group.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = mat; } });
    c.position.set(0, 2.65, 10.6); c.lookAt(0, 1.26, 0); r.render(s, c); return [r.info.render.calls, r.info.render.triangles]; };
  window.ready = 1;
})().catch(e => console.error(e));
