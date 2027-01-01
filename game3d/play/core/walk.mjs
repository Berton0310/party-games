// 走路：搖桿走、跳、擋住、掉下去、互相推擠
import { heightAt } from './scenes.mjs';
const SPEED = 7.2, ACC = 14, JUMP = 9.2, G = 22, RAD = .62, STEP = .35;      // STEP：多高以內可以直接走上去，再高就要跳
const turn = d => Math.atan2(Math.sin(d), Math.cos(d));

export function walk(p, sc, dt, lost) {
  const can = (x, z) => heightAt(sc, x, z) <= p.y + STEP, k = 1 - Math.exp(-ACC * dt);
  p.vx += (p.ix * SPEED - p.vx) * k; p.vz += (p.iz * SPEED - p.vz) * k;
  if (Math.hypot(p.ix, p.iz) > .12) p.ry += turn(Math.atan2(p.ix, p.iz) - p.ry) * (1 - Math.exp(-16 * dt));
  const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
  if (can(nx + Math.sign(p.vx) * .4, p.z)) p.x = nx; else p.vx = 0;
  if (can(p.x, nz + Math.sign(p.vz) * .4)) p.z = nz; else p.vz = 0;
  p.hop = Math.max(0, p.hop - dt); if (p.hop && !p.air) { p.vy = JUMP; p.air = true; p.hop = 0; }
  const h = heightAt(sc, p.x, p.z); p.vy -= G * dt; p.y += p.vy * dt;
  if (p.y <= h && p.vy <= 0 && p.y > h - 1) { p.y = h; p.vy = 0; p.air = false; } else if (p.y > h + .02) p.air = true;
  if (p.y < -9) lost(p);
}

export function push(all, sc) {
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, over = RAD * 2 - d;
    if (over <= 0 || Math.abs(a.y - b.y) >= 1.6) continue;
    const q = over / d * .25;
    for (const [p, s] of [[a, -1], [b, 1]]) { const x = p.x + s * dx * q, z = p.z + s * dz * q; if (heightAt(sc, x, z) <= p.y + STEP) { p.x = x; p.z = z; } }
  }
}

// 電腦玩家在大廳亂走：偶爾停、偶爾跳，大致往場地中間回來。有 goal 就直直走過去，被台階擋到就跳，到了就站著
export function wander(p, sc, dt) {
  p.think = (p.think || 0) - dt; if (p.think > 0) return null;
  p.think = .6 + Math.random() * 1.8;
  if (p.goal) { const dx = p.goal[0] - p.x, dz = p.goal[1] - p.z, l = Math.hypot(dx, dz), m = l > 2.2 ? 1 / l : 0; p.think = .15; return { x: dx * m, y: dz * m, hop: m ? Math.hypot(p.vx, p.vz) < 3 : Math.random() < .08 }; }
  const [x, z] = sc.spawn, a = Math.atan2(z - p.z, x - p.x) + (Math.random() - .5) * 4, m = Math.random() < .3 ? 0 : 1;
  return { x: Math.cos(a) * m, y: Math.sin(a) * m, hop: Math.random() < .3 };
}
