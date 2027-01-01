// 幫怪物取名字的規則：新怪物來了，每個人丟一個詞，兩個詞合成牠的名字。牠再回來時，大家選牠叫什麼
// 前一個詞是頭的名字，後一個詞是身體的名字。最後兩題把兩隻怪物的頭和身體對調，要自己把名字拼出來
import { WORDS } from './words.mjs';
export const KINDS = 8;      // 有幾隻怪物可以抽，樣子在 monsters.js
export const PLAN = ['new', 'new', 'ask', 'new', 'ask', 'new', 'ask', 'new', 'ask', 'mix', 'mix2'];      // 一場的順序。mix：頭身對調，mix2：再一次，兩倍分
// 秒。come：怪物進場，pick：挑詞，name：合成名字，yell：大家一起喊，back：牠又來了，swap：兩隻撞在一起換頭，ask：選名字，hold：大家都按了再等一下，
// show：亮出大家選的，not：怪物學叫錯的名字，head、body：名字一半一半公布，result：加分
export const TIME = { come: 1.7, pick: 7, name: 3.9, yell: 2.6, back: 1.5, swap: 4.6, ask: 8, hold: .7, show: 1, not: 2.7, head: 1.4, body: 1.4, result: 2.5, end: 5 };
const QUICK = { ...TIME, come: 1, pick: 4.5, name: 3, yell: 1.6, back: 1, ask: 4.2, show: .5, head: .8, body: .8, result: 1.2 };      // 試玩：一隻怪物，取一次、選一次
export const FULL = 10, HALF = 3, FAST = 3, ONLY = 5;      // 全對、只對一半、全對的人裡最快的多 3、全場只有你對多 5
export const KID = { options: 3, near: 1, pace: .6 };      // 小朋友：三個選項，只有一個錯的跟答案有點像；算誰最快時，花的時間打六折。只有他自己的手機看得出來
export const TRY = 20;
const same = (a, b) => a[0] === b[0] && a[1] === b[1], ALL = Object.keys(WORDS);

class Monster {
  constructor(sides, random, mode, practice, kids) {
    this.random = random; this.events = []; this.done = false; this.step = ''; this.t = 0; this.at = -1; this.round = 0; this.practice = !!practice; this.w = practice ? QUICK : TIME; this.plan = practice ? ['new', 'ask'] : PLAN; this.team = mode === 'team';
    this.sides = sides.map(s => ({ id: s.id, members: [...s.members] })); this.P = new Map(); const kid = new Set(Array.isArray(kids) ? kids : []);
    sides.forEach((s, i) => { for (const no of s.members) this.P.set(no, { no, side: s.id, half: i % 2, kid: kid.has(no), pts: 0, full: 0, used: 0, cards: [], pick: -1, when: 0, gain: 0, why: [] }); });
    this.pool = this.mix(Array.from({ length: KINDS }, (_, i) => i)); this.deck = []; this.met = []; this.now = null; this.spots();      // met：取過名字的怪物 { id, name: [頭, 身體], by: [誰, 誰], asked }
  }
  int(a, b) { return a + Math.floor(this.random() * (b - a + 1)); }
  mix(L) { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = this.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  one(L) { return L[Math.floor(this.random() * L.length)]; }
  get here() { return [...this.P.values()].filter(p => !p.gone); }
  get kind() { return this.plan[this.at]; }
  get twice() { return this.kind === 'mix2'; }
  go(step) { this.step = step; this.t = 0; this.events.push({ k: 'step', step }); }

  // ---- 下一段：來一隻新的，或問一題 ----
  next() {
    if (++this.at >= this.plan.length) return this.practice ? void (this.done = true) : this.go('end');
    for (const p of this.P.values()) Object.assign(p, { cards: [], pick: -1, when: 0, gain: 0, why: [], plan: null }); this.all = 0; this.round++;
    if (this.kind === 'new') { this.now = { id: this.pool.pop(), name: null, by: [0, 0], asked: 0 }; this.deal(); return this.go('come'); }
    this.now = this.kind === 'ask' ? this.recall() : this.swap(); for (const p of this.P.values()) p.cards = this.options(p); this.go(this.kind === 'ask' ? 'back' : 'swap');
  }
  // 每人四個詞。從第三隻開始，其中一個是別隻用過的，故意選它就會害大家搞混
  deal() {
    const used = [...new Set(this.met.flatMap(m => m.name))], fresh = ALL.filter(w => !used.includes(w)); if (!this.deck.length) this.deck = this.mix(fresh);
    for (const p of this.P.values()) { const L = []; if (this.met.length > 1) L.push(this.one(used)); for (let i = 0; L.length < 4 && i < 400; i++) { if (!this.deck.length) this.deck = this.mix(fresh); const w = this.deck.pop(); if (!used.includes(w) && !L.includes(w)) L.push(w); } p.cards = this.mix(L); }
  }
  // 大家丟的詞抽兩個：被用過最少次的人先，所以每個人都輪得到。分隊時紅隊出頭、藍隊出身體。沒人選就隨便抽。一個名字最多放一個用過的詞，不然很快就變不出新名字
  christen() {
    const gave = this.mix(this.here.filter(p => p.pick >= 0)).sort((a, b) => a.used - b.used), name = [], by = [0, 0], old = new Set(this.met.flatMap(m => m.name)), fits = w => w && !name.includes(w) && !(old.has(w) && name.some(x => old.has(x)));
    for (const h of [0, 1]) { const p = gave.find(q => (!this.team || q.half === h) && !by.includes(q.no) && fits(q.cards[q.pick])); if (p) { name[h] = p.cards[p.pick]; by[h] = p.no; } else { let w; do w = this.one(ALL); while (!fits(w)); name[h] = w; } }
    if (this.met.some(m => same(m.name, name))) { let w; do w = this.one(ALL); while (!fits(w)); name[1] = w; by[1] = 0; }
    for (const no of by) if (no) this.P.get(no).used++; Object.assign(this.now, { name, by }); this.met.push(this.now);
  }
  // 問哪一隻：問過最少次的先，不問剛剛才取名的
  recall() { const L = this.met.length > 1 ? this.met.slice(0, -1) : this.met, low = Math.min(...L.map(m => m.asked)), m = this.one(L.filter(x => x.asked === low)); m.asked++; return { id: m.id, body: m.id, name: m.name, by: m.by }; }
  // 頭身對調：甲的頭加乙的身體。兩邊的詞都要不一樣，才湊得出四個選項
  swap() {
    const had = this.pairs ||= [], all = []; for (const a of this.met) for (const b of this.met) if (a !== b && a.name[0] !== b.name[0] && a.name[1] !== b.name[1] && a.name[0] !== b.name[1] && !this.met.some(m => same(m.name, [a.name[0], b.name[1]]))) all.push({ a, b, bad: 2 * (new Set([...a.name, ...b.name]).size < 4) + had.includes(a.id) + had.includes(b.id) });
    const low = Math.min(...all.map(x => x.bad)), { a, b } = all.length ? this.one(all.filter(x => x.bad === low)) : { a: this.met[0], b: this.met[1] }; had.push(a.id, b.id); return { id: a.id, body: b.id, name: [a.name[0], b.name[1]], by: [a.by[0], b.by[1]], from: [a, b] };
  }
  // 手機上的選項。大人四個，都是拿大家取過的詞拼的；小朋友三個，其中一個完全不一樣
  options(p) {
    const [h, b] = this.now.name, L = [[h, b]], max = p.kid ? KID.options : 4, add = (x, y) => { if (L.length < max && x && y && x !== y && !L.some(o => same(o, [x, y]))) L.push([x, y]); }, from = i => { const L = [...new Set([i, 1 - i].flatMap(k => this.mix(this.met.map(m => m.name[k]))))]; return L.filter(w => w !== h && w !== b); }, heads = from(0), bodies = from(1);      // 先拿同一個位置的詞，不夠才拿另一個位置的
    if (p.kid) { if (KID.near) { if (this.random() < .5) add(h, bodies[0]); else add(heads[0], b); } for (const m of this.mix(this.met)) if (!m.name.includes(h) && !m.name.includes(b)) add(...m.name); for (let i = 0; L.length < max && i < 200; i++) { const x = this.one(ALL), y = this.one(ALL); if (![h, b].includes(x) && ![h, b].includes(y)) add(x, y); } }
    else if (this.now.from) { const [A, B] = this.now.from; add(...A.name); add(...B.name); add(B.name[0], A.name[1]); }      // 兩個頭、兩個身體，剛好四種拼法
    else { add(h, bodies[0]); add(heads[0], b); if (this.random() < .5) add(b, h); for (const m of this.mix(this.met)) add(...m.name); add(b, h); }
    for (let i = 0; L.length < max && i < 200; i++) add(this.one([h, ...heads, this.one(ALL)]), this.one([b, ...bodies, this.one(ALL)])); return this.mix(L);
  }
  right(p) { const o = p.cards[p.pick]; return o ? (o[0] === this.now.name[0]) + 2 * (o[1] === this.now.name[1]) : 0; }      // 3 全對、1 只有頭對、2 只有身體對、0 都不對
  score() {
    const win = this.here.filter(p => this.right(p) === 3), time = p => p.when * (p.kid ? KID.pace : 1), first = win.length > 1 ? Math.min(...win.map(time)) : -1;
    for (const p of this.here) {
      const r = this.right(p); if (r === 3) { p.full++; p.gain = FULL; if (win.length === 1 && this.here.length > 2) { p.gain += ONLY; p.why.push('only'); } else if (time(p) === first) { p.gain += FAST; p.why.push('fast'); } } else { p.gain = r ? HALF : 0; if (this.now.by.includes(p.no)) p.why.push('own'); }      // own：自己取的自己忘了
      if (this.twice) p.gain *= 2; p.pts += p.gain;
    }
  }
  // 叫錯的名字裡最多人選的那一個，怪物會學給大家聽
  get worst() { const n = new Map(); for (const p of this.here) if (p.pick >= 0 && this.right(p) < 3) { const k = p.cards[p.pick].join(); n.set(k, (n.get(k) || 0) + 1); } const top = [...n].sort((a, b) => b[1] - a[1])[0]; return top ? top[0].split(',') : null; }

  // ---- 手機 ----
  input(no, m) {
    const p = this.P.get(no); if (!p || p.gone || !m || typeof m !== 'object') return;
    if (m.k === 'pick' && ['pick', 'ask'].includes(this.step) && Number.isInteger(m.i) && m.i >= 0 && m.i < p.cards.length) { if (p.pick < 0) this.events.push({ k: 'lock', no }); if (p.pick !== m.i) { p.pick = m.i; p.when = this.t; } }      // 時間到之前都可以改，算最後一次按的時間
    else if (m.k === 'tap' && this.step === 'yell' && this.t - (p.yell ?? -1) > .12) { p.yell = this.t; this.events.push({ k: 'yell', no }); }
  }
  phone(no) {
    const p = this.P.get(no); if (!p) return { panel: 'info' };
    if (['come', 'pick'].includes(this.step)) return this.step === 'come' ? { panel: 'info' } : { panel: 'choice', title: '', options: p.cards.map(w => ({ icon: WORDS[w], label: w })), picked: p.pick, locked: false };
    if (this.step === 'yell') return { panel: 'tap', color: '#8a63f2', big: '喊！', icon: 'horn', mark: this.round, feel: 'go' };
    if (this.step === 'ask') return { panel: 'combo', page: this.round, options: p.cards.map(c => c.map(w => [WORDS[w], w])), picked: p.pick };
    return this.step === 'result' ? { panel: 'info', color: ['#dc3b3b', '#e8960c', '#e8960c', '#25b36b'][this.right(p)] } : { panel: 'info' };
  }
  drop(no) { const p = this.P.get(no); if (p) p.gone = true; }
  // 電腦玩家：七成記得，不記得就亂選
  bot(no, dt) {
    const p = this.P.get(no), R = this.random; if (!p || p.gone) return; if (this.step === 'yell') { if (R() < dt * 4) this.input(no, { k: 'tap' }); return; } if (!['pick', 'ask'].includes(this.step) || p.pick >= 0) return;
    p.plan ||= { at: .9 + R() * (this.step === 'pick' ? 3 : 4), i: this.step === 'ask' && R() < (this.now.from ? .55 : .7) ? p.cards.findIndex(c => same(c, this.now.name)) : this.int(0, p.cards.length - 1) }; if (this.t > p.plan.at) this.input(no, { k: 'pick', i: p.plan.i });
  }

  // ---- 時間 ----
  tick(dt) {
    if (this.done) return; if (!this.step) return this.next(); this.t += dt; if (!this.here.length) return void (this.done = true); const s = this.step, w = this.w;
    if (s === 'pick' || s === 'ask') { this.all = this.here.every(p => p.pick >= 0) ? this.all + dt : 0; if (this.t >= w[s] || this.all >= w.hold) { if (s === 'pick') { this.christen(); this.go('name'); } else this.go('show'); } return; }
    if (this.t < w[s]) return;
    if (s === 'come') this.go('pick'); else if (s === 'name') this.go('yell'); else if (s === 'back' || s === 'swap') this.go('ask'); else if (s === 'show') this.go(this.worst && !this.practice ? 'not' : 'head'); else if (s === 'not') this.go('head'); else if (s === 'head') this.go('body');
    else if (s === 'body') { this.score(); this.go('result'); } else if (s === 'end') this.done = true; else this.next();
  }

  // ---- 人小小一排在最下面，面對大家 ----
  spots() { const L = [...this.P.values()], gap = Math.min(2.6, 20.2 / Math.max(1, L.length - 1)); L.forEach((p, i) => { p.x = Math.round((i - (L.length - 1) / 2) * gap * 100) / 100; }); }
  // 0 站著、4 跌倒、5 歡呼、6 頭暈。名字一半一半公布：頭就錯的先倒，身體才錯的後來才暈
  act(p) {
    const s = this.step; if (s === 'end') return this.best().includes(p.side) ? 5 : 0; if (s === 'yell') return this.t - (p.yell ?? -9) < .5 ? 5 : 0; if (s === 'name') return this.t > 1.6 && this.now.by.includes(p.no) ? 5 : 0;
    if (!['not', 'head', 'body', 'result'].includes(s)) return 0; const r = this.right(p), bad = this.practice || p.pick < 0 ? null : this.worst;
    if (bad && same(p.cards[p.pick], bad)) return s === 'not' && this.t < 1.1 ? 0 : 4;      // 被怪物罵倒的，一路躺到最後
    return s === 'not' ? 0 : s === 'head' ? (r & 1 ? 0 : 4) : r === 3 ? 5 : r & 1 ? 6 : 4;
  }
  poses() {
    if (!this.step) return this.here.map((p, i) => [p.no, 9.6 - (i % 5) * 1.6, 0, 5.4 - Math.floor(i / 5) * 1.6, 0, 0]);      // 示範時先在右邊看
    return this.here.map(p => [p.no, p.x, 0, 5.4, 0, this.act(p)]);
  }

  // ---- 給電視。名字公布了才放 ----
  tv() {
    const s = this.step, n = this.now, o = { step: s, round: this.round, t: Math.round(this.t * 10) / 10, kind: this.kind || '', twice: this.twice }; if (!s) return o;
    if (s !== 'end' && n) { o.id = n.id; o.body = n.body ?? n.id; }
    if (s === 'pick' || s === 'ask') Object.assign(o, { left: Math.max(1, Math.ceil(this.w[s] - this.t)), ready: this.here.filter(p => p.pick >= 0).map(p => p.no) });
    if (s === 'name') o.gave = this.here.filter(p => p.pick >= 0).map(p => [p.no, WORDS[p.cards[p.pick]]]); if (s === 'name' || s === 'yell') Object.assign(o, { name: n.name, by: n.by });
    if (['show', 'not', 'head', 'body', 'result'].includes(s)) o.said = this.here.map(p => [p.no, p.pick < 0 ? null : p.cards[p.pick]]); if (s === 'not') o.wrong = this.worst; if (s === 'head') o.name = [n.name[0]]; if (s === 'body' || s === 'result') o.name = n.name;
    if (s === 'result') o.gain = this.here.map(p => [p.no, p.gain, p.why]); if (s === 'end') Object.assign(o, { met: this.met.map(m => [m.id, m.name]), total: this.here.map(p => [p.no, p.pts]), win: this.best() }); return o;
  }
  // 分隊拿平均，人數不一樣也公平。同分比誰全對的題數多
  result() { return this.sides.map(s => { const L = s.members.map(no => this.P.get(no)).filter(p => !p.gone), avg = k => L.reduce((n, p) => n + p[k], 0) / (L.length || 1), pts = Math.round(avg('pts') * 10) / 10; return { side: s.id, score: L.length ? pts + avg('full') / 1e3 : -1, text: pts + ' 分' }; }); }
  best() { const R = this.result(), top = Math.max(...R.map(r => r.score)); return R.filter(r => r.score === top).map(r => r.side); }
}
export default { id: 'monster', name: '幫怪物取名字', scene: 'den', min: 1, modes: ['solo', 'team'], sec: 210, demo: 36, try: TRY, create({ sides, random, mode, practice, kids }) { return new Monster(sides, random, mode, practice, kids); } };
