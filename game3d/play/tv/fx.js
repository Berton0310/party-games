// 特效：彩帶、灰塵、星星。一種方塊、一次畫完，最多 700 片
import * as THREE from 'three';
export const PARTY = ['#ff4d6a', '#ffc62a', '#33d0c2', '#8a63f2', '#3aa8ff', '#ffffff'];
const N = 700, R = a => (Math.random() - .5) * 2 * a;
export function makeFx() {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, .3), new THREE.MeshBasicMaterial(), N), P = Array.from({ length: N }, () => ({ life: 0 })), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(); let i = 0;
  mesh.frustumCulled = false; m.makeScale(0, 0, 0); for (let k = 0; k < N; k++) { mesh.setMatrixAt(k, m); mesh.setColorAt(k, c); }
  const spawn = (x, y, z, vx, vy, vz, o) => { const k = i++ % N, p = P[k]; Object.assign(p, { x, y, z, vx, vy, vz, a: R(3), b: R(3), wa: R(9), wb: R(9), life: o.life * (.7 + Math.random() * .6), g: o.g, drag: o.drag || 0, size: o.size * (.7 + Math.random() * .6) }); p.max = p.life; mesh.setColorAt(k, c.set(o.colors[Math.random() * o.colors.length | 0])); mesh.instanceColor.needsUpdate = true; };
  const F = {
    enter(scene) { scene.add(mesh); for (const p of P) p.life = 0; },
    burst(at, { n = 30, colors = PARTY, speed = 6, up = 8, size = .24, life = 1.2, g = 17, spread = .3 } = {}) { for (let k = 0; k < n; k++) spawn(at.x + R(spread), at.y + R(spread), at.z + R(spread), R(speed), up * (.4 + Math.random() * .8), R(speed), { life, g, size, colors }); },
    dust(at, n = 3) { F.burst(at, { n, colors: ['#ffffff', '#ffe9f2', '#fff3d6'], speed: 1.3, up: 1.8, size: .2, life: .4, g: 3, spread: .25 }); },
    confetti(n = 6, w = 16) { for (let k = 0; k < n; k++) spawn(R(w), 13 + R(2), R(5), R(1.5), -1, R(1), { life: 4, g: 3, drag: 1.2, size: .3, colors: PARTY }); },
    frame(dt) {
      for (let k = 0; k < N; k++) {
        const p = P[k]; if (p.life <= 0) { if (p.shown) { p.shown = false; m.makeScale(0, 0, 0); mesh.setMatrixAt(k, m); } continue; }
        p.life -= dt; p.vy -= p.g * dt; if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.wa * dt; p.b += p.wb * dt; p.shown = true;
        const z = p.size * Math.min(1, Math.max(0, p.life / p.max) * 2.5); mesh.setMatrixAt(k, m.compose(v.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.a, p.b, 0)), s.set(z, z, z)));
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  return F;
}
