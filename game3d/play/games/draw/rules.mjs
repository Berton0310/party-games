// 你畫我猜的規則：輪流畫，其他人一起猜。對答案在 judge.mjs，題目在 words.mjs
import { WORDS } from './words.mjs';
import { judge, cards, shown } from './judge.mjs';
import { DOODLES, replay } from './doodles.mjs';
export const TIME = { pick: 8, draw: 60, fast: 45, show: 5.5, wall: 6, cards: 10, wrong: 8, blank: 20 };      // 秒。fast：超過四題時每題畫短一點；cards：開始畫幾秒後才能按「給我選」；wrong：選錯要等幾秒；blank：一直沒畫就換下一題
export const GUESS = [10, 8, 6, 4], DRAW = 10, HARD = 2, TRIES = 2;      // 第幾個猜對拿幾分；畫的人：全部猜對 10 分，題目難一級再加 2；四選一最多選兩次，選對拿一半
export const TRY = 18;
const EASEL = [-8.9, 1, -2.4], FAST = 9, r2 = v => Math.round(v * 100) / 100;
const recent = [];      // 這個晚上出過的題，先不再出

class Draw {
  // practice：試玩。畫面上已經有一張太陽，大家都猜，練習怎麼把答案送出去
  constructor(sides, random, practice) {
    this.random = random; this.events = []; this.pen = []; this.done = false; this.step = ''; this.t = 0; this.round = 0; this.page = 0; this.drawer = 0; this.word = null;
    this.sides = this.mix(sides).map(s => ({ id: s.id, turns: 0, members: [...s.members] })); this.P = new Map(); for (const s of sides) for (const no of s.members) this.P.set(no, { no, side: s.id, turns: 0, pts: 0, quick: 0, bot: null, luck: random(), x: 0, y: 0, z: 0, act: 0, ry: 0 });
    const n = this.P.size, big = Math.max(...sides.map(s => s.members.length)); this.rounds = big > 1 ? 2 * Math.min(3, Math.max(2, big)) : n < 3 ? 4 : Math.min(6, n); this.sec = this.rounds > 4 ? TIME.fast : TIME.draw;
    [...this.P.values()].forEach((p, i) => { p.x = 8.4 - (i % 5) * 1.9; p.z = 5 - Math.floor(i / 5) * 2; });      // 示範時先在右邊看
    if (practice) { this.practice = true; this.sec = TRY; this.word = WORDS.find(q => q.w === '太陽'); this.art = replay('太陽', 4); this.inked = true; this.fresh(); this.spots(); this.step = 'draw'; }
  }
  mix(L) { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  get soon() { return this.practice ? 3 : TIME.cards; }
  get here() { return [...this.P.values()].filter(p => !p.gone); }
  get guessers() { return this.here.filter(p => p.no !== this.drawer); }
  go(step) { this.step = step; this.t = 0; this.events.push({ k: 'step', step }); }

  // ---- 一題：選題目 → 畫和猜 → 公布答案。全部畫完有畫展 ----
  next() {
    if (this.here.length < 2) return void (this.done = true); if (this.round >= this.rounds) return this.go('wall');
    const alive = this.sides.filter(s => s.members.some(no => !this.P.get(no).gone)), human = s => s.members.some(no => !this.P.get(no).gone && !this.P.get(no).bot) ? 0 : 1, side = alive.sort((a, b) => a.turns - b.turns || human(a) - human(b))[0];      // 畫最少次的那一邊先
    const who = side.members.map(no => this.P.get(no)).filter(p => !p.gone).sort((a, b) => a.turns - b.turns || !!a.bot - !!b.bot || a.luck - b.luck)[0];
    side.turns++; who.turns++; this.round++; this.page++; this.drawer = who.no; this.word = null; this.inked = false; this.act = null; this.won = 0; this.fresh();
    const fresh = lv => { const L = WORDS.filter(q => q.lv === lv && (!who.bot || DOODLES[q.w])), N = L.filter(q => !recent.includes(q.w)); return (N.length ? N : L)[Math.floor(this.random() * (N.length || L.length))]; };
    this.offer = [1, 2, 3].map(fresh).filter(Boolean); this.spots(); this.go('pick');
  }
  fresh() { for (const p of this.P.values()) Object.assign(p, { ok: 0, gain: 0, say: 0, last: '', cards: null, out: [], wait: 0, next: 0, plan: null }); }
  begin(q) { this.word = q; recent.push(q.w); if (recent.length > 120) recent.shift(); this.hint = this.mix([...q.w].map((_, i) => i))[0]; this.go('draw'); }
  show() {
    const G = this.guessers, n = G.filter(p => p.ok).length, d = this.P.get(this.drawer); if (n && !d.gone) { d.gain = Math.round(DRAW * n / G.length) + HARD * (this.word.lv - 1); d.pts += d.gain; }
    this.go('show'); this.events.push({ k: 'answer', n, all: n > 0 && n === G.length });
  }

  // ---- 手機 ----
  input(no, m) {
    const p = this.P.get(no); if (!p || p.gone || !m || typeof m !== 'object') return;
    if (this.step === 'pick') { if (no === this.drawer && m.k === 'pick' && Number.isInteger(m.i) && this.offer[m.i]) this.begin(this.offer[m.i]); return; }
    if (this.step !== 'draw' || no === this.drawer || p.ok) return;
    if (m.k === 'say' && typeof m.v === 'string') this.say(p, m.v.slice(0, 40));
    else if (m.k === 'cards' && this.t >= this.soon && p.out.length < TRIES) p.cards ||= cards(this.word, this.random);
    else if (m.k === 'pick' && p.cards && this.t >= p.wait && Number.isInteger(m.i) && p.cards[m.i] && !p.out.includes(m.i)) {
      if (p.cards[m.i] === this.word) return this.right(p, .5); p.out.push(m.i); p.wait = this.t + TIME.wrong; p.last = 'no'; p.say++; this.events.push({ k: 'say', no, v: p.cards[m.i].w });
    }
  }
  say(p, v) {
    if (this.t < p.next || !v.trim()) return; p.next = this.t + .4; const r = judge(this.word, v); if (r === 'ok') return this.right(p, 1);
    p.say++; p.last = r; this.events.push(r === 'near' ? { k: 'near', no: p.no } : { k: 'say', no: p.no, v: shown(v) || '？' });      // 差一點的字不上電視，免得被別人撿去
  }
  right(p, part) { const at = this.guessers.filter(q => q.ok).length; p.ok = at + 1; p.gain = GUESS[Math.min(at, 3)] * part; p.pts += p.gain; p.quick += Math.max(0, this.sec - this.t); p.last = 'ok'; p.cards = null; this.events.push({ k: 'right', no: p.no, place: p.ok }); }
  ink() { this.inked = true; }      // 地基通知：有人在畫了
  drop(no) { const p = this.P.get(no); if (p) p.gone = true; }

  // ---- 電腦玩家：會畫幾種簡筆畫，猜的時候偶爾亂猜 ----
  bot(no, dt) {
    const p = this.P.get(no); if (!p || p.gone) return; p.bot ||= { say: 0 }; const R = this.random;
    if (no === this.drawer) { if (this.step === 'pick' && this.t > 1.6) this.begin(this.offer[Math.floor(R() * this.offer.length)]); else if (this.step === 'draw') { this.act ||= DOODLES[this.word.w] && replay(this.word.w, 14); if (this.act && Math.floor(this.t * 12) !== this.beat) { this.beat = Math.floor(this.t * 12); const L = this.act(this.t); if (L.length) { this.pen.push(...L); this.inked = true; } } } return; }
    if (this.step !== 'draw' || p.ok) return; p.plan ||= { at: R() < .75 ? 9 + R() * (this.sec - 12) : 999, say: 5 + R() * 9 };
    if (this.t > p.plan.at) this.say(p, this.word.w); else if (this.t > p.plan.say) { p.plan.say = this.t + 7 + R() * 9; const L = WORDS.filter(q => q.kind === this.word.kind && judge(this.word, q.w) === 'no'); if (L.length) this.say(p, L[Math.floor(R() * L.length)].w); }
  }

  // ---- 時間 ----
  tick(dt) {
    if (this.done) return; if (!this.step) return this.next(); this.t += dt; this.walk(dt); const d = this.P.get(this.drawer);
    if (this.here.length < 2 && this.step !== 'wall') return void (this.done = true);
    if (this.practice) { this.pen.push(...this.art(this.t)); if (this.guessers.every(p => p.ok)) this.won = (this.won || 0) + dt; this.done = this.t >= TRY || this.won > 1.5; return; }
    if (this.step === 'pick') { if (d.gone) this.next(); else if (this.t >= TIME.pick) this.begin(this.offer[0]); }
    else if (this.step === 'draw') { const G = this.guessers; if (G.every(p => p.ok)) this.won = (this.won || 0) + dt; if (d.gone || this.t >= this.sec || this.won > 1 || (!this.inked && this.t >= TIME.blank)) this.show(); }
    else if (this.step === 'show') { if (this.t >= TIME.show) this.next(); }
    else if (this.t >= TIME.wall) this.done = true;
  }

  // ---- 站哪裡：畫的人上左邊的台子，其他人在前面排一排 ----
  spots() {
    const G = this.guessers, rows = G.length > 10 ? 2 : 1, per = Math.ceil(G.length / rows), gap = Math.min(3.1, 16 / Math.max(1, per - 1)), mid = Math.max(0, (per - 1) * gap / 2 - 5);      // 左邊留空，不要擋到台上的人
    G.forEach((p, i) => { const r = Math.floor(i / per), n = Math.min(per, G.length - r * per); p.spot = [mid + ((i % per) - (n - 1) / 2) * gap, 0, rows === 1 ? 4.2 : 2.8 + r * 2.4]; }); const d = this.P.get(this.drawer); if (d) d.spot = EASEL;
  }
  walk(dt) {
    for (const p of this.here) { const dx = p.spot[0] - p.x, dz = p.spot[2] - p.z, d = Math.hypot(dx, dz), m = Math.min(d, FAST * dt); if (d > .02) { p.x += dx / d * m; p.z += dz / d * m; p.ry = Math.atan2(dx, dz); } else p.ry = p.no === this.drawer ? .5 : 0; const e = Math.hypot(p.x - EASEL[0], p.z - EASEL[2]); p.y = Math.min(1, Math.max(0, (3.2 - e) / 1.3)); p.go = d > .05; }
  }
  pose(p) { if (p.y > 0 && p.y < 1) return 2; if (p.go) return 1; if (this.step === 'draw') return p.ok ? 5 : 0; if (this.step === 'show') return p.gain ? 5 : p.no === this.drawer ? 4 : 0; return this.step === 'wall' ? 5 : 0; }
  poses() { return this.here.map(p => [p.no, r2(p.x), r2(p.y), r2(p.z), r2(p.ry), this.pose(p)]); }

  // ---- 給電視：答案只有公布後才放 ----
  tv() {
    const o = { step: this.step, round: this.round, rounds: this.rounds, drawer: this.drawer }, q = this.word; if (this.step === 'draw') { const k = this.t / this.sec; Object.assign(o, { left: Math.max(1, Math.ceil(this.sec - this.t)), sec: this.sec, kind: k > 1 / 3 ? q.kind : '', tiles: [...q.w].map((c, i) => (k > 2 / 3 && q.w.length > 1 && i === this.hint ? c : '')), right: this.guessers.filter(p => p.ok).map(p => p.no) }); }
    if (this.step === 'show') Object.assign(o, { answer: q.w, icon: q.icon, gain: this.here.map(p => [p.no, p.gain]) }); return o;
  }
  phone(no) {
    const p = this.P.get(no); if (!p || !['pick', 'draw'].includes(this.step)) return { panel: 'info' }; const me = no === this.drawer;
    if (this.step === 'pick') return me ? { panel: 'choice', title: '', options: this.offer.map(q => ({ icon: q.icon, label: q.w, small: '★'.repeat(q.lv) })) } : { panel: 'info' };
    if (me) return { panel: 'draw', word: this.word.w, icon: this.word.icon, page: this.page };
    return { panel: 'guess', page: this.page, n: p.say, last: p.last, ok: !!p.ok, can: this.t >= this.soon && p.out.length < TRIES, cards: p.cards && p.out.length < TRIES ? p.cards.map(q => ({ icon: q.icon, label: q.w })) : null, out: p.out, wait: Math.max(0, Math.ceil(p.wait - this.t)) };
  }
  // 分隊拿平均，人數不一樣也公平。同分比誰猜得快
  result() {
    return this.sides.map(s => { const L = s.members.map(no => this.P.get(no)).filter(p => !p.gone), avg = k => L.reduce((n, p) => n + p[k], 0) / (L.length || 1), pts = Math.round(avg('pts') * 10) / 10; return { side: s.id, score: pts + avg('quick') / 1e5, text: pts + ' 分' }; });
  }
}
export default { id: 'draw', name: '你畫我猜', scene: 'draw', min: 2, modes: ['solo', 'team'], sec: 375, demo: 37, try: TRY, create({ sides, random, practice }) { return new Draw(sides, random, practice); } };
