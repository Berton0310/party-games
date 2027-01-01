// 房間：誰在場、在哪個場地、哪一隊。走路在 walk.mjs，畫布在 board.mjs。不碰網路，所以可以單獨測試
import { SCENES, CAST } from './scenes.mjs';
import { walk, push, wander } from './walk.mjs';
import { Board } from './board.mjs';
import { COLORS } from './teams.mjs';
import { num } from './num.mjs';
const MAX = 10, KEEP = 30, FACES = Object.keys(CAST), r2 = v => Math.round(v * 100) / 100;
const HIDDEN = /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;      // 看不見的字元，會弄亂畫面

export class Room {
  constructor() { this.players = new Map(); this.next = 1; this.scene = 'lobby'; this.board = new Board(); this.drawer = 0; this.time = 0; this.rev = 0; this.gone = []; }
  get sc() { return SCENES[this.scene]; }
  get all() { return [...this.players.values()]; }
  byNo(no) { return this.all.find(p => p.no === no); }
  // 第一個還在線上的人是房主
  get leader() { return this.all.find(p => !p.bot && !p.off)?.no || 0; }

  // ---- 進出 ----
  // 同一支手機斷線回來（id 一樣）就接回原本的角色。kid：勾了「小朋友」，只給遊戲的規則用，不送到電視
  join(id, name, face, bot = false, kid = false) {
    let p = this.players.get(id); if (!p && this.players.size >= MAX) return null;
    if (!p) { p = { no: this.next++, bot, ix: 0, iz: 0, ry: 0, hop: 0, ms: 0, team: this.smaller(), color: this.rarest(COLORS.map((_, i) => i), 'color') }; this.players.set(id, p); this.place(p); }
    p.name = [...String(name ?? '').replace(HIDDEN, '').trim()].slice(0, 6).join('') || '玩家' + p.no;
    p.face = FACES.includes(face) ? face : p.face || this.rarest(FACES, 'face', p.no * 5); p.kid = kid; p.off = 0; if (this.sc.draw) this.pick(); this.rev++; return p;
  }
  // 大家盡量不要撞角色、撞顏色：挑最少人用的
  rarest(list, key, from = 0) { const n = v => this.all.filter(p => p[key] === v).length, L = list.map((_, i) => list[(i + from) % list.length]); return L.reduce((a, b) => (n(b) < n(a) ? b : a)); }
  turn(p) { const i = FACES.indexOf(p.face), L = FACES.map((_, k) => FACES[(i + 1 + k) % FACES.length]).slice(0, -1); p.face = L.find(f => !this.all.some(q => q.face === f)) || L[0]; this.rev++; }      // 換下一個角色
  leave(id) { const p = this.players.get(id); if (p) { p.off = this.time || .001; p.ix = p.iz = 0; this.rev++; } }
  remove(id) { const p = this.players.get(id); if (!p) return; this.players.delete(id); this.gone.push(p.no); this.pick(); this.rev++; }
  kick(no) { for (const [id, p] of this.players) if (p.no === no) { this.remove(id); return id; } }
  bots(d) {
    if (d > 0) { const n = this.next; return !!this.join('bot' + n, '電腦' + n, undefined, true); }
    for (const [id, p] of [...this.players].reverse()) if (p.bot) { this.remove(id); return true; } return false;
  }

  // ---- 隊伍：0 紅隊、1 藍隊 ----
  smaller() { const n = [0, 0]; for (const p of this.players.values()) n[p.team]++; return n[1] < n[0] ? 1 : 0; }
  setTeam(p, t) { if ((t === 0 || t === 1) && p.team !== t) { p.team = t; this.rev++; } }

  // ---- 場地和走路 ----
  place(p) { const [x, z, w, d] = this.sc.spawn; p.x = x + (Math.random() - .5) * 2 * w; p.z = z + (Math.random() - .5) * 2 * d; p.y = 5 + Math.random() * 2; p.vx = p.vy = p.vz = p.ix = p.iz = 0; p.air = true; }
  go(scene) { if (!Object.hasOwn(SCENES, scene)) return false; this.scene = scene; this.board.clear(); this.drawer = 0; this.pick(); this.home(); this.rev++; return true; }
  home() { for (const p of this.players.values()) this.place(p); }
  input(p, x, y) { x = num(x, -1, 1); y = num(y, -1, 1); const l = Math.max(1, Math.hypot(x, y)); p.ix = x / l; p.iz = y / l; p.at = this.time; }
  hop(p) { p.hop = .15; }                       // 早按一點點也算，落地就跳
  // moving = false：場地由遊戲控制，只處理斷線
  tick(dt, moving = true) {
    this.time += dt;
    for (const [id, p] of this.players) if (p.off && this.time - p.off > KEEP) this.remove(id);
    if (!moving) return;
    const all = this.all;
    for (const p of all) {
      if (p.bot) { const m = wander(p, this.sc, dt); if (m) { this.input(p, m.x, m.y); if (m.hop) this.hop(p); } } else if (this.time - (p.at || 0) > 1) p.ix = p.iz = 0;      // 手機一秒沒消息就先停下來，免得一直往前衝
      walk(p, this.sc, dt, q => this.place(q));
    }
    push(all, this.sc);
  }
  snap() { return this.all.map(p => [p.no, r2(p.x), r2(p.y), r2(p.z), r2(p.ry), p.air ? 2 : Math.hypot(p.vx, p.vz) > .9 ? 1 : 0, r2(p.vx), r2(p.vz)]); }

  // ---- 輪到誰畫 ----
  pick(no) {
    const ok = p => p && !p.bot && !p.off;
    if (!this.sc.draw) { this.drawer = 0; return; }
    if (no !== undefined) { if (ok(this.byNo(no)) && no !== this.drawer) { this.drawer = no; this.board.clear(); this.rev++; } return; }
    if (!ok(this.byNo(this.drawer))) { this.drawer = this.all.find(ok)?.no || 0; this.rev++; }
  }
  // 遊戲中由遊戲決定誰拿畫筆。page 換了就是新的一張紙
  hand(no, page) { if (page !== this.page) { this.page = page; this.board.clear(); } if (no !== this.drawer) { this.drawer = no; this.rev++; } }
  draw(p, m) { return this.sc.draw && p.no === this.drawer ? this.board.add(m) : null; }

  roster() { return this.all.map(p => ({ no: p.no, name: p.name, face: p.face, color: COLORS[p.color], team: p.team, bot: p.bot, off: !!p.off, ms: p.ms, worst: p.worst || 0 })); }
}
