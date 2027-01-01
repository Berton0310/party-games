// 平常的流程：大廳 → 挑一個遊戲 → 各自或分隊 → 玩 → 誰贏了 → 名次 → 回來再挑。每個遊戲自己算分、自己排名，不跟別的遊戲累加
// 中間怎麼玩全部照 flow.mjs，這裡只換選單和結尾
import { Flow, TIME } from './flow.mjs';
const MODES = ['solo', 'team'];

export class Single extends Flow {
  get game() { return this.games.find(g => g.id === this.picked[0]); }
  can(g, m) { return !!g && this.usable(g, m) && (m === 'solo' || this.room.players.size >= 2); }
  canMode(m) { return this.can(this.game, m); }
  modes(g) { return MODES.filter(m => this.can(g, m)); }

  // 停在剛剛玩的那個，想再玩一次直接按確定
  choose() { this.reset(); this.room.go('lobby'); this.set('pick'); this.cursor = Math.max(0, this.games.indexOf(this.game)); }
  // 贏家的特寫演完，讓每一邊都看到自己第幾名、拿多少
  after() { const rows = this.named(this.round).filter(r => r.members.length); if (!rows.length) return this.finale(); this.rows = rows; this.inst = null; this.room.go('tower'); this.set('rank', TIME.rank); }
  finale() { this.choose(); }

  key(k) {
    const was = this.phase, at = this.cursor, move = k === 'left' ? -1 : k === 'right' ? 1 : 0, ok = k === 'ok', back = k === 'back' || k === 'home';
    if (!this.menu) { if (k === 'home') this.choose(); else super.key(k); return; }      // 玩到一半離開，是回來挑別的遊戲
    if (was === 'sides' || (!move && !ok && !back)) return super.key(k);
    if (was === 'lobby') { if (ok && this.room.players.size && this.games.length) this.choose(); }
    else if (was === 'pick') {
      const g = this.games[at], M = this.modes(g);
      if (move) this.cursor = Math.min(this.games.length - 1, Math.max(0, at + move)); else if (back) this.home();
      else if (M.length) { this.picked = [g.id]; if (M.length > 1) { this.set('mode'); this.cursor = MODES.indexOf(this.mode); } else { this.mode = M[0]; this.go(); } }
    } else if (move) { const c = Math.min(1, Math.max(0, at + move)); if (this.canMode(MODES[c])) this.cursor = c; }
    else if (back) { this.set('pick'); this.cursor = Math.max(0, this.games.indexOf(this.game)); }
    else if (this.canMode(MODES[at])) { this.mode = MODES[at]; this.go(); }
    this.events.push({ k: 'key', v: this.phase !== was ? 'ok' : this.cursor !== at ? 'move' : 'no' }); this.rev++;
  }

  tv() {
    const o = super.tv(); if (this.phase !== 'pick') return o;
    return { ...o, one: true, cards: this.games.map(g => ({ id: g.id, name: g.name, min: g.modes.includes('solo') ? g.min : Math.max(2, g.min), ok: this.modes(g).length > 0, on: 0 })) };
  }
}
