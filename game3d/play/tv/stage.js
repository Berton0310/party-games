// 場地：天空、地圖、燈光、鏡頭。不知道誰在玩、玩什麼
import * as THREE from 'three';
import { Kit, STAR, mapMaterial, paintedSky, toonSea } from '../../src/mapkit.js';
import { MAPS } from '../../src/maps.js';
import '../../src/hub.js';
import '../../src/farm.js';
import '../../src/den.js';
import { SCENES } from '../core/scenes.mjs';

export function makeStage(mount) {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); mount.append(r.domElement);
  const gold = new Kit(); gold.cyl(0, 1.95, 0, .5, .56, .26, '#ffc62a', { c2: '#ffe07a', p: 'band', s: .1, all: 1, fade: 0 }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; gold.cyl(Math.sin(a) * .5, 2.18, Math.cos(a) * .5, .15, .03, .36, '#ffc62a', { n: 8, r: .01, fade: 0 }); gold.ball(Math.sin(a) * .5, 2.57, Math.cos(a) * .5, .08, '#ff4d6a', { n: 8, fade: 0 }); } gold.at(0, 2.1, .57, 0, q => q.sign(STAR(.17), .06, '#ff4d6a')); const crown = gold.build(mapMaterial());
  const free = o => o.traverse(e => { if (e.isMesh && !e.isSkinnedMesh) e.geometry.dispose(); });
  const S = {
    renderer: r, name: '', scene: null, cam: null, look: null,
    go(name, board) {
      if (name === S.name) return false; const m = MAPS[name], k = new Kit(); k.play = true;
      if (S.scene) { free(S.scene); S.scene.background?.dispose?.(); }
      const s = S.scene = new THREE.Scene(); S.name = name; s.background = paintedSky(m.sky); m.build(k); s.add(k.build(mapMaterial()));
      if (m.sea) { const w = toonSea(...(m.seaCol || [])); w.position.y = m.sea; s.add(w); }
      s.add(m.hemi ? new THREE.HemisphereLight(...m.hemi) : new THREE.HemisphereLight('#e6f4ff', '#a99be8', 1.95));
      const d = new THREE.DirectionalLight(m.sun?.[0] || '#fff4dc', m.sun?.[1] || 2); d.position.set(-13, 30, 15); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.normalBias = .05; d.shadow.radius = 1.5; Object.assign(d.shadow.camera, { left: -24, right: 24, top: 18, bottom: -18, near: 1, far: 80 }); s.add(d);
      const at = S.look = new THREE.Vector3(...m.look), c = S.cam = new THREE.PerspectiveCamera(m.fov, innerWidth / innerHeight, .5, 900); c.position.set(...m.cam).sub(at).multiplyScalar(SCENES[name].back || 1).add(at); c.lookAt(at);
      if (SCENES[name].draw) { const b = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.4), new THREE.MeshBasicMaterial({ map: board })); b.position.set(0, 6.5, -3.82); s.add(b); }
      return true;
    },
    crown: () => crown.clone(),
    // 遊戲要多放的東西都放在這一組裡，收掉時一起清
    group() { const g = new THREE.Group(); S.scene.add(g); return { g, build(f) { const k = new Kit(); f(k); const m = k.build(mapMaterial()); g.add(m); return m; }, close() { free(g); g.removeFromParent(); } }; },
    fit() { r.setSize(innerWidth, innerHeight); if (S.cam) { S.cam.aspect = innerWidth / innerHeight; S.cam.updateProjectionMatrix(); } },
    render() { if (S.scene) r.render(S.scene, S.cam); }
  };
  addEventListener('resize', S.fit); S.fit(); return S;
}
