// 流程：大廳 → 選玩法 → 選關卡 →（分隊才有）選邊站 → 示範 → 試玩 → 倒數 → 玩 → 誰贏了 → 長柱子 → 下一關…… → 頒獎
// 選單都在電視上，房主的手機只是遙控器。開始後自己跑完，不用主持
// 只知道遊戲的固定格式（games/README.md），不知道任何一個遊戲的規則。不碰網路
import { Score } from './score.mjs';
import { podium } from './podium.mjs';
import { tower } from './tower.mjs';
import { rank } from './rank.mjs';
import { winners } from './winner.mjs';
import { TEAMS, COLORS } from './teams.mjs';
import { SCENES } from './scenes.mjs';
export const TIME = { sides: 10, count: 5, win: 5, rank: 8, result: 6.5, reveal: 2.8 };      // count：先喊「正式開始」2 秒，再 3、2、1
const MODES = ['solo', 'team'], MENU = ['lobby', 'mode', 'pick', 'sides'], TEACH = ['demo', 'try'], LIVE = ['try', 'play'], ROUND = [...TEACH, 'count', 'play', 'win', 'rank'], MID = SCENES.lobby.spawn[0];      // 大廳左半邊紅隊、右半邊藍隊

const order = id => { const t = TEAMS.findIndex(x => x.id === id); return t < 0 ? +id.slice(1) : t; };      // 紅隊永遠在左邊，各自玩照編號

export class Flow {
  constructor(room, games, random = Math.random) { this.room = room; this.games = games; this.random = random; this.mode = 'solo'; this.picked = games.map(g => g.id); this.events = []; this.inked = []; this.rev = 0; this.seen = new Map(); this.reset(); }
  reset() { this.phase = 'lobby'; this.cursor = 0; this.list = []; this.at = 0; this.left = 0; this.since = 0; this.ready = new Set(); this.fast = false; this.paused = ''; this.sides = []; this.inst = null; this.score = null; this.rows = []; this.won = []; this.shown = 4; }
  get meta() { return this.list[this.at]; }
  get last() { return this.at === this.list.length - 1; }
  get mult() { return this.last && this.list.length > 1 ? 2 : 1; }
  get menu() { return MENU.includes(this.phase); }
  set(phase, left = 0) { this.phase = phase; this.left = left; this.since = 0; this.rev++; this.events.push({ k: 'phase', phase }); }

  // ---- 開始前：電視上的選單 ----
  usable(g, mode = this.mode) { return g.modes.includes(mode) && this.room.players.size >= g.min; }
  get cards() { return this.games.filter(g => g.modes.includes(this.mode)); }
  get chosen() { return this.picked.map(id => this.games.find(g => g.id === id)).filter(g => g && this.usable(g)); }
  canMode(m) { return this.games.some(g => this.usable(g, m)) && (m === 'solo' || this.room.players.size >= 2); }

  // 房主的手機（和測試台）按的鍵
  key(k) {
    if (ROUND.includes(this.phase) || this.phase === 'result') {
      if (k === 'home') this.home(); else if (k === 'pause') this.paused = this.paused ? '' : 'leader'; else if (k === 'skip') { this.paused = ''; if (TEACH.includes(this.phase)) this.count3(); else if (this.phase === 'win') this.after(); else this.next(); } else return;      // 教學時跳過的是教學；跳過的關還沒算分就不給分
      this.rev++; return;
    }
    const move = k === 'left' ? -1 : k === 'right' ? 1 : 0, ok = k === 'ok', back = k === 'back' || k === 'home'; if (!move && !ok && !back) return;
    const was = this.phase, at = this.cursor;
    if (was === 'lobby') { if (ok && this.room.players.size) { this.set('mode'); this.cursor = MODES.indexOf(this.mode); if (!this.canMode(this.mode)) this.cursor = 0; } }
    else if (was === 'mode') {
      if (move) { const c = Math.min(1, Math.max(0, at + move)); if (this.canMode(MODES[c])) this.cursor = c; }
      else if (back) this.set('lobby'); else if (this.canMode(MODES[at])) { this.mode = MODES[at]; if (this.cards.length > 1) { this.set('pick'); this.cursor = this.cards.length; } else this.go(); }
    } else if (was === 'pick') {
      const L = this.cards; if (move) this.cursor = Math.min(L.length, Math.max(0, at + move)); else if (back) { this.set('mode'); this.cursor = MODES.indexOf(this.mode); }
      else if (at === L.length) this.go(); else if (this.usable(L[at])) { const id = L[at].id; this.picked = this.picked.includes(id) ? this.picked.filter(x => x !== id) : [...this.picked, id]; }      // 先選的先玩
    } else if (was === 'sides') { if (ok) this.left = 0; else if (back) { this.set('mode'); this.cursor = 1; } }
    else if (was === 'final' && (ok || back) && this.shown === 1) this.home();
    this.events.push({ k: 'key', v: this.phase !== was ? 'ok' : this.cursor !== at ? 'move' : ok ? 'ok' : 'no' }); this.rev++;
  }
  go() { if (!this.chosen.length) return; if (this.mode === 'team') this.set('sides', TIME.sides); else this.begin(); }
  // 選邊站：站在哪一半就是哪一隊
  stand(dt) {
    for (const p of this.room.all) { const d = p.x - MID; if (Math.abs(d) > .3) this.room.setTeam(p, d < 0 ? 0 : 1); if (p.bot) p.goal = [MID + (p.no % 2 ? -6 : 6), 4]; }
    this.left = Math.max(0, this.left - dt); const n = this.count; if (this.left <= 0 && n[0] && n[1]) this.begin();      // 有一邊沒人就一直等
  }
  get count() { return [0, 1].map(t => this.room.all.filter(p => p.team === t).length); }

  // ---- 手機 ----
  // 第一次玩的人一定要看完示範。在場的人全部玩過這一關，手機才會出現「點滿一圈就跳過」
  get known() { const s = this.seen.get(this.meta?.id); return !!s && this.room.all.every(p => p.bot || s.has(p.no) || !this.plays(p.no)); }
  setReady(no) { if (this.phase === 'demo' && this.known && this.plays(no) && !this.ready.has(no)) { this.ready.add(no); this.events.push({ k: 'ready', no }); this.rev++; } }
  get moving() { return this.menu || (LIVE.includes(this.phase) && !this.paused); }      // 搖桿和跳什麼時候有用
  input(no, msg) { if (LIVE.includes(this.phase) && !this.paused && this.inst && this.plays(no)) this.safe(() => this.inst.input(no, msg)); }
  // 畫布上的一筆。遊戲想知道有沒有人在畫，就寫 ink()
  draw(p, m) { const s = this.room.draw(p, m); if (s && LIVE.includes(this.phase) && this.inst?.ink) this.safe(() => this.inst.ink(s)); return s; }
  plays(no) { return this.sides.some(s => s.members.includes(no)); }

  // ---- 開始後，一步一步自己往下走 ----
  begin() { const L = this.chosen; if (!L.length) return this.home(); for (const p of this.room.all) p.goal = null; this.list = L; this.at = 0; this.score = new Score(this.mode); this.enter(); }
  home() { this.reset(); this.room.go('lobby'); this.set('lobby'); }
  enter() { this.ready.clear(); this.fast = false; this.room.go(this.meta.scene); this.deal(); this.set('demo', this.meta.demo); }
  // 各自玩時一個人就是一邊。中途加入的人從下一關開始算
  deal(practice = false) {
    const all = this.room.all, side = (s, members) => ({ ...s, members: members.map(p => p.no) });
    this.sides = this.mode === 'team' ? TEAMS.map((t, i) => side(t, all.filter(p => p.team === i))).filter(s => s.members.length) : all.map(p => side({ id: 'p' + p.no, name: p.name, color: COLORS[p.color] }, [p]));
    this.inst = null; this.safe(() => { this.inst = this.meta.create({ sides: this.sides.map(s => ({ id: s.id, members: [...s.members] })), random: this.random, mode: this.mode, practice, kids: all.filter(p => p.kid).map(p => p.no) }); });
  }
  advance() {
    if (this.phase === 'demo' && this.meta.try && !this.fast) { this.deal(true); this.set('try', this.meta.try); }      // 換大家試試看，不算分
    else if (TEACH.includes(this.phase)) this.count3();
    else if (this.phase === 'count') this.set('play');
    else if (this.phase === 'win') this.after();
    else if (this.phase === 'rank' || this.phase === 'result') this.next();
  }
  count3() { this.deal(); this.set('count', TIME.count); }      // 重新發一場新的，試玩走的路不算
  next() { if (this.last) return this.finale(); this.at++; this.enter(); }
  finish() {
    const res = this.safe(() => this.inst.result()); if (!Array.isArray(res)) return;
    const s = this.seen.get(this.meta.id) || new Set(); for (const x of this.sides) for (const no of x.members) s.add(no); this.seen.set(this.meta.id, s);
    const given = new Map(res.map(r => [r.side, r])), rows = this.score.add(this.at, this.sides.map(s => ({ side: s.id, score: given.get(s.id)?.score ?? 0, text: String(given.get(s.id)?.text ?? '') })), this.mult);
    this.round = rows; this.won = this.named(rows.filter(r => r.place === 1)).filter(r => r.members.length); if (this.won.length) this.set('win', TIME.win); else this.after();      // 人還留在場上，先看清楚這一關誰贏
  }
  after() {
    if (this.last) return this.finale();      // 最後一關直接頒獎，先看柱子就知道總冠軍是誰
    const by = new Map(this.round.map(r => [r.side, r])), T = this.standing();
    this.rows = this.named(T.map(t => ({ side: t.side, place: by.get(t.side)?.place || 0, gain: by.get(t.side)?.gain || 0, total: t.total }))).sort((a, b) => order(a.side) - order(b.side));      // 順序固定，才看得出誰追過誰
    this.inst = null; this.room.go('tower'); this.set('result', TIME.result);
  }
  finale() {
    this.inst = null; const T = this.standing(); if (!T.length) return this.home();
    this.rows = this.named(T); this.room.go('podium'); this.shown = Math.min(3, Math.max(...T.map(t => t.place))) + 1; this.set('final', TIME.reveal);
  }
  // 總成績。中途加入、還沒有分數的人也要有位置站，排在最後
  standing() { const T = this.score.totals().filter(t => this.members(t.side).length); if (!T.length || this.mode === 'team') return T; const late = this.room.all.filter(p => !T.some(t => t.side === 'p' + p.no)); return [...T, ...late.map(p => ({ side: 'p' + p.no, place: T.length + 1, total: 0 }))]; }
  members(id) { const t = TEAMS.findIndex(x => x.id === id); return this.room.all.filter(p => (t < 0 ? 'p' + p.no === id : p.team === t)).map(p => p.no); }
  named(rows) { return rows.map(r => { const members = this.members(r.side), t = TEAMS.find(x => x.id === r.side), p = this.room.byNo(members[0]); return { side: r.side, place: r.place, gain: r.gain || 0, total: r.total, text: r.text || '', members, name: t?.name || p?.name || '', color: t?.color || COLORS[p?.color || 0] }; }); }

  // 一個遊戲寫壞了就跳過這一關，整套繼續
  safe(f) { try { return f(); } catch (e) { console.error(`遊戲 ${this.meta?.id} 出錯：`, e); this.broken = true; } }
  tick(dt) {
    const humans = this.room.all.filter(p => !p.bot), away = humans.length > 0 && humans.every(p => p.off);
    if (away && !this.paused && !this.menu) { this.paused = 'away'; this.rev++; } else if (!away && this.paused === 'away') { this.paused = ''; this.rev++; }      // 全部人都斷線就先停，有人回來再繼續
    this.room.tick(dt, this.menu || (!this.paused && this.phase !== 'win' && !!this.inst && !this.inst.poses));      // 誰贏了的時候大家都不動
    for (const no of this.room.gone.splice(0)) { for (const r of [...this.rows, ...this.won]) r.members = r.members.filter(n => n !== no); if (this.inst) this.safe(() => this.inst.drop(no)); }
    if (this.phase !== 'lobby' && !this.room.players.size) return this.home();
    if (this.paused) return; this.since += dt;
    if (this.phase === 'sides') this.stand(dt);
    else if (LIVE.includes(this.phase)) this.play(dt);
    else if (this.phase === 'final') this.reveal(dt);
    else if (!this.menu) {
      this.left -= dt; const here = humans.filter(p => !p.off && this.plays(p.no));
      if (this.phase === 'demo' && here.length && here.every(p => this.ready.has(p.no))) { this.fast = true; this.left = Math.min(this.left, .8); }      // 大家都說會玩，示範和試玩都跳過
      if (this.left <= 0) this.advance();
    }
    if (this.broken) { this.broken = false; if (ROUND.includes(this.phase)) this.next(); }
  }
  reveal(dt) {
    if (this.shown <= 1 || (this.left -= dt) > 0) return;
    do this.shown--; while (this.shown > 1 && !this.rows.some(r => r.place === this.shown)); this.since = 0; this.left = TIME.reveal; this.events.push({ k: 'reveal', place: this.shown }); this.rev++;
  }
  play(dt) {
    if (!this.inst) return this.next();
    this.safe(() => { for (const s of this.sides) for (const no of s.members) if (this.room.byNo(no)?.bot) this.inst.bot(no, dt); this.inst.tick(dt); if (this.inst.drawer !== undefined) this.room.hand(this.inst.drawer, this.inst.page); for (const m of this.inst.pen?.splice(0) || []) { const s = this.room.board.add(m); if (s) this.inked.push(s); } if (this.inst.events.length) { this.events.push(...this.inst.events.splice(0)); this.rev++; } });
    if (this.broken) return; if (this.phase === 'play') { if (this.inst.done) this.finish(); } else if ((this.left -= dt) <= 0 || this.inst.done) this.count3();
  }

  // ---- 給電視看的 ----
  poses() {
    if (this.phase === 'final') return podium(this.rows, this.shown, this.since);
    if (this.phase === 'result') return tower(this.rows, this.since);
    if (this.phase === 'rank') return rank(this.rows, this.since, this.room.all.map(p => p.no).filter(no => !this.rows.some(r => r.members.includes(no))));
    const P = !this.menu && this.inst?.poses && this.safe(() => this.inst.poses()); if (this.phase === 'win') return winners(P || this.room.snap(), this.won, this.since);
    if (!P) return this.room.snap();
    return this.phase === 'demo' ? P.map(p => (this.ready.has(p[0]) ? [...p.slice(0, 5), 5] : p)) : P;      // 準備好的人在起點歡呼
  }
  tv() {
    const o = { phase: this.phase, mode: this.mode, paused: this.paused, leader: this.room.leader, at: this.at + 1, total: this.list.length, mult: this.mult, left: Math.ceil(Math.max(0, this.left)) };
    if (this.phase === 'lobby') return o;
    if (this.phase === 'mode') return { ...o, cursor: this.cursor, can: MODES.map(m => this.canMode(m)) };
    if (this.phase === 'pick') return { ...o, cursor: this.cursor, cards: this.cards.map(g => ({ id: g.id, name: g.name, min: g.min, ok: this.usable(g), on: this.usable(g) ? this.chosen.indexOf(g) + 1 : 0 })) };
    if (this.phase === 'sides') return { ...o, count: this.count };
    if (this.phase === 'final') return { ...o, shown: this.shown, next: Math.max(0, ...this.rows.map(r => r.place).filter(p => p < this.shown && p <= 3)), rows: this.rows.filter(r => r.place >= this.shown) };      // 還沒公布的不送
    Object.assign(o, { game: this.meta.id, name: this.meta.name });
    if (this.phase === 'result' || this.phase === 'rank') return { ...o, rows: this.rows };
    return { ...o, ...(this.phase === 'win' && { won: this.won }), ready: [...this.ready], sides: this.sides.map(s => ({ id: s.id, members: s.members })), view: (this.inst && this.safe(() => this.inst.tv())) || null };
  }

  // ---- 給手機看的：只有按鈕和顏色。遊戲畫面、名次、分數都在電視上 ----
  phone(no) {
    const p = this.room.byNo(no); if (!p) return { panel: 'info' };
    const leader = this.room.leader === no, team = this.mode === 'team' && (this.phase === 'sides' || !this.menu), base = { color: team ? TEAMS[p.team].color : COLORS[p.color], leader, paused: this.paused, menu: leader && (ROUND.includes(this.phase) || this.phase === 'result') };
    if (this.menu) {
      if (this.phase === 'lobby' && this.room.drawer === no) return { ...base, panel: 'draw' };
      if (leader && (this.phase === 'mode' || this.phase === 'pick')) return { ...base, panel: 'pad' };
      return { ...base, panel: 'walk', start: leader && (this.phase === 'lobby' || this.phase === 'sides') };
    }
    if (this.phase === 'final' && leader && this.shown === 1) return { ...base, panel: 'info', again: true };
    if (this.phase === 'demo' && this.known && this.plays(no)) return { ...base, panel: 'ready', ready: this.ready.has(no) };
    if (LIVE.includes(this.phase) && this.plays(no) && this.inst) return { ...base, panel: 'info', ...this.safe(() => this.inst.phone(no)) };
    return { ...base, panel: 'info' };      // 什麼都不用按：抬頭看電視
  }
}
