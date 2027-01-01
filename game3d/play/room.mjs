// 房間：玩家、走路、跳、互相推擠、畫布。不碰網路，所以可以單獨測試
import { SCENES, CAST, heightAt } from './scenes.mjs';
const SPEED = 7.2, ACC = 14, JUMP = 9.2, G = 22, RAD = .62, MAX = 20, KEEP = 30, MAX_POINTS = 30000, FACES = Object.keys(CAST);
const num = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : 0);
export class Room {
  constructor() { this.players = new Map(); this.next = 1; this.scene = 'lobby'; this.strokes = []; this.points = 0; this.drawer = 0; this.time = 0; this.rev = 0; }
  get sc() { return SCENES[this.scene]; }
  byNo(no) { for (const p of this.players.values()) if (p.no === no) return p; }
  place(p) { const [x, z, w, d] = this.sc.spawn; p.x = x + (Math.random() - .5) * 2 * w; p.z = z + (Math.random() - .5) * 2 * d; p.y = 5 + Math.random() * 2; p.vx = p.vy = p.vz = 0; p.air = true; }
  // 同一支手機斷線回來（id 一樣）就接回原本的角色
  join(id, name, face, bot = false) {
    let p = this.players.get(id); if (!p && this.players.size >= MAX) return null;
    name = [...String(name ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()].slice(0, 6).join('');
    if (!p) { p = { no: this.next++, bot, ix: 0, iz: 0, ry: 0, hop: 0, ms: 0 }; this.players.set(id, p); this.place(p); }
    p.name = name || '玩家' + p.no; p.face = FACES.includes(face) ? face : FACES[p.no % FACES.length]; p.off = 0; if (this.sc.draw) this.pick(); this.rev++; return p;
  }
  leave(id) { const p = this.players.get(id); if (p) { p.off = this.time || .001; p.ix = p.iz = 0; this.rev++; } }
  kick(no) { for (const [id, p] of this.players) if (p.no === no) { this.players.delete(id); this.pick(); this.rev++; return id; } }
  bots(d) { if (d > 0) { const n = this.next; return !!this.join('bot' + n, '電腦' + n, FACES[n * 5 % FACES.length], true); } for (const [id, p] of [...this.players].reverse()) if (p.bot) { this.players.delete(id); this.rev++; return true; } return false; }
  input(p, x, y) { x = num(x, -1, 1); y = num(y, -1, 1); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } p.ix = x; p.iz = y; p.at = this.time; }
  hop(p) { p.hop = .15; }                       // 早按一點點也算，落地就跳
  go(scene) { if (!Object.hasOwn(SCENES, scene)) return false; this.scene = scene; this.clear(); this.drawer = 0; this.pick(); for (const p of this.players.values()) this.place(p); this.rev++; return true; }
  home() { for (const p of this.players.values()) this.place(p); }
  // 畫布
  pick(no) { const ok = p => p && !p.bot && !p.off; if (!this.sc.draw) { this.drawer = 0; return; } if (no !== undefined) { if (ok(this.byNo(no)) && no !== this.drawer) { this.drawer = no; this.clear(); this.rev++; } return; } if (ok(this.byNo(this.drawer))) return; this.drawer = [...this.players.values()].find(ok)?.no || 0; this.rev++; }
  clear() { this.strokes = []; this.points = 0; }
  draw(p, m) {      // 一段筆畫：s 新的一筆、c 顏色編號、w 粗細編號、p 座標（0～1000）
    if (!this.sc.draw || p.no !== this.drawer || !Array.isArray(m.p) || m.p.length < 2 || m.p.length > 400 || m.p.length % 2) return null;
    if (this.points + m.p.length > MAX_POINTS) return null;
    const o = { s: m.s ? 1 : 0, c: num(m.c, 0, 5) | 0, w: num(m.w, 0, 2) | 0, p: m.p.map(v => num(v, 0, 1000) | 0) }; this.strokes.push(o); this.points += o.p.length; return o;
  }
  tick(dt) {
    this.time += dt; const sc = this.sc, all = [...this.players.values()];
    for (const [id, p] of this.players) if (p.off && this.time - p.off > KEEP) { this.players.delete(id); this.pick(); this.rev++; }
    for (const p of all) {
      if (!p.bot && this.time - (p.at || 0) > 1) p.ix = p.iz = 0;      // 手機一秒沒消息就先停下來，免得一直往前衝
      if (p.bot) { p.think = (p.think || 0) - dt; if (p.think <= 0) { p.think = .6 + Math.random() * 1.8; const [x, z] = sc.spawn, home = Math.atan2(z - p.z, x - p.x), a = home + (Math.random() - .5) * 4, m = Math.random() < .3 ? 0 : 1; this.input(p, Math.cos(a) * m, Math.sin(a) * m); if (Math.random() < .3) this.hop(p); } }
      const k = 1 - Math.exp(-ACC * dt); p.vx += (p.ix * SPEED - p.vx) * k; p.vz += (p.iz * SPEED - p.vz) * k; if (Math.hypot(p.ix, p.iz) > .12) { let d = Math.atan2(p.ix, p.iz) - p.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); p.ry += d * (1 - Math.exp(-16 * dt)); }
      const step = p.y + .35, can = (x, z) => heightAt(sc, x, z) <= step;       // 前面比腳高就擋住，要用跳的
      const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt; if (can(nx + Math.sign(p.vx) * .4, p.z)) p.x = nx; else p.vx = 0; if (can(p.x, nz + Math.sign(p.vz) * .4)) p.z = nz; else p.vz = 0;
      p.hop = Math.max(0, p.hop - dt); if (p.hop && !p.air) { p.vy = JUMP; p.air = true; p.hop = 0; }
      const h = heightAt(sc, p.x, p.z); p.vy -= G * dt; p.y += p.vy * dt; if (p.y <= h && p.vy <= 0 && p.y > h - 1) { p.y = h; p.vy = 0; p.air = false; } else if (p.y > h + .02) p.air = true; if (p.y < -9) this.place(p);
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, o = RAD * 2 - d; if (o > 0 && Math.abs(a.y - b.y) < 1.6) { const q = o / d * .5 * .5; for (const [p, s] of [[a, -1], [b, 1]]) { const x = p.x + s * dx * q, z = p.z + s * dz * q; if (heightAt(sc, x, z) <= p.y + .35) { p.x = x; p.z = z; } } } }
  }
  snap() { const r = v => Math.round(v * 100) / 100, a = []; for (const p of this.players.values()) a.push([p.no, r(p.x), r(p.y), r(p.z), r(p.ry), p.air ? 2 : Math.hypot(p.vx, p.vz) > .9 ? 1 : 0, r(p.vx), r(p.vz)]); return a; }
  roster() { return [...this.players.values()].map(p => ({ no: p.no, name: p.name, face: p.face, bot: p.bot, off: !!p.off, ms: p.ms, worst: p.worst || 0 })); }
}
