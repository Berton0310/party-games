// 幫怪物取名字的規則：新怪物來了，大家投票幫牠取綽號，先選特色、再選稱呼，像「沒睡飽新娘」。牠再回來時，每個人選牠叫什麼
// 特色跟著頭，稱呼跟著身體。最後兩題把兩隻怪物的頭和身體對調，要自己把綽號拼出來
import { WORDS, HABITS, LOOKS, FITS, TITLES } from './words.mjs';
export const KINDS = 8;      // 有幾隻怪物可以抽，樣子在 monsters.js
export const PLAN = ['new', 'new', 'ask', 'new', 'ask', 'new', 'ask', 'new', 'ask', 'mix', 'mix2'];      // 一場的順序。mix：頭身對調，mix2：再一次，兩倍分
// 秒。come：怪物進場，trait：選牠怎麼樣，half：亮出大家的票、吃掉最多票的，title：選牠是誰，name：合成綽號，yell：大家一起喊，back：牠又來了，swap：兩隻撞在一起換頭，ask：選綽號，hold：大家都按了再等一下，
// show：亮出大家選的，not：怪物學叫錯的綽號，head、body：綽號一半一半公布，result：加分
export const TIME = { come: 1.7, trait: 6, half: 1.9, title: 6, name: 2.6, yell: 2.6, back: 1.5, swap: 4.6, ask: 8, hold: .7, show: 1, not: 2.7, head: 1.4, body: 1.4, result: 2.5, end: 5 };
const QUICK = { ...TIME, come: 1.2, trait: 3.8, half: 1.4, title: 3.5, name: 1.9, back: 1, ask: 3.8, show: .5, head: .7, body: .7, result: 1.1 };      // 試玩：一隻怪物，取一次、選一次，不喊
export const FULL = 10, HALF = 3, FAST = 3, ONLY = 5;      // 全對、只對一半（特色或稱呼）、全對的人裡最快的多 3、全場只有你對多 5
export const KID = { options: 3, near: 1, pace: .6 };      // 小朋友：三個選項，只有一個錯的跟答案有點像；算誰最快時，花的時間打六折。只有他自己的手機看得出來
export const TRY = 20;
export const COLORS = ['#ff4d6a', '#2f8cff', '#e08a00', '#25b36b'];      // 四個選項的顏色，電視和手機一樣
const same = (a, b) => a[0] === b[0] && a[1] === b[1], VOTE = ['trait', 'title'], isLook = w => !HABITS.includes(w);

class Monster {
  constructor(sides, random, mode, practice, kids) {
    this.random = random; this.events = []; this.done = false; this.step = ''; this.t = 0; this.at = -1; this.round = 0; this.practice = !!practice; this.w = practice ? QUICK : TIME; this.plan = practice ? ['new', 'ask'] : PLAN; this.team = mode === 'team';
    this.sides = sides.map(s => ({ id: s.id, members: [...s.members] })); this.P = new Map(); const kid = new Set(Array.isArray(kids) ? kids : []);
    for (const s of sides) for (const no of s.members) this.P.set(no, { no, side: s.id, kid: kid.has(no), pts: 0, full: 0, cards: [], pick: -1, when: 0, gain: 0, why: [] });
    this.pool = this.mix(Array.from({ length: KINDS }, (_, i) => i)); this.deck = {}; this.met = []; this.now = null; this.spots();      // met：取過綽號的怪物 { id, name: [特色, 稱呼], offer: [四個特色, 四個稱呼], fans: [投中特色的人, 投中稱呼的人], asked }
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
    if (this.kind === 'new') { const id = this.pool.pop(); this.now = { id, name: [], offer: this.deal(id), fans: [[], []], votes: [], asked: 0 }; return this.go('come'); }
    this.now = this.kind === 'ask' ? this.recall() : this.swap(); const set = this.lures(); for (const p of this.P.values()) p.cards = this.options(p, set); this.go(this.kind === 'ask' ? 'back' : 'swap');
  }
  // 一直從洗好的牌裡往下拿，拿完才重洗，所以一場裡很少重複
  draw(k, all, skip) { for (let i = 0; i < 200; i++) { if (!this.deck[k]?.length) this.deck[k] = this.mix(all); const w = this.deck[k].pop(); if (!skip.includes(w)) return w; } return all.find(w => !skip.includes(w)); }
  // 大家看一樣的四個特色、四個稱呼。特色：兩個看長相就想得到，兩個是看不出來的習慣，四個都說得通。從第三隻開始，特色或稱呼其中一邊混進一個別隻用過的，故意選它就會害大家搞混
  deal(id) {
    const old = [0, 1].map(h => this.met.map(m => m.name[h])), A = this.mix(LOOKS[id]).slice(0, 2), B = this.mix(FITS[id].filter(w => !old[1].includes(w))).slice(0, 2), reuse = old.map(L => L.filter(w => !LOOKS.flat().includes(w) && !B.includes(w))), h = this.met.length > 1 ? (reuse[0].length && this.random() < .5 ? 0 : 1) : -1;
    if (h === 0) A.push(this.one(reuse[0])); if (h === 1 && reuse[1].length) B.push(this.one(reuse[1]));
    while (A.length < 4) A.push(this.draw('trait', HABITS, [...A, ...old[0]])); while (B.length < 4) B.push(this.draw('title', TITLES, [...B, ...old[1]])); return [this.mix(A), this.mix(B)];
  }
  ballot(h) { this.all = 0; for (const p of this.P.values()) Object.assign(p, { cards: this.now.offer[h], pick: -1, when: 0, plan: null }); this.go(VOTE[h]); }
  // 開票：最多票的贏，一樣多就抽，沒人投也抽
  count(h) {
    const m = this.now, n = [0, 0, 0, 0]; m.votes = this.here.filter(p => p.pick >= 0).map(p => [p.no, p.pick]); for (const [, i] of m.votes) n[i]++; const top = Math.max(...n), i = this.one([0, 1, 2, 3].filter(k => n[k] === top)); m.win = i; m.name[h] = m.offer[h][i]; m.fans[h] = m.votes.filter(v => v[1] === i).map(v => v[0]);
    if (h) { this.met.push(m); this.go('name'); } else this.go('half');
  }
  // 問哪一隻：問過最少次的先，不問剛剛才取名的
  recall() { const L = this.met.length > 1 ? this.met.slice(0, -1) : this.met, low = Math.min(...L.map(m => m.asked)), m = this.one(L.filter(x => x.asked === low)); m.asked++; return { id: m.id, body: m.id, name: m.name, fans: m.fans, from: [m, m] }; }
  // 頭身對調：甲的頭加乙的身體。兩半都要不一樣，才湊得出四個選項
  swap() {
    const had = this.pairs ||= [], all = []; for (const a of this.met) for (const b of this.met) if (a !== b && a.name[0] !== b.name[0] && a.name[1] !== b.name[1] && !this.met.some(m => same(m.name, [a.name[0], b.name[1]]))) all.push({ a, b, bad: had.includes(a.id) + had.includes(b.id) });
    const low = Math.min(...all.map(x => x.bad)), { a, b } = all.length ? this.one(all.filter(x => x.bad === low)) : { a: this.met[0], b: this.met[1] }; had.push(a.id, b.id); return { id: a.id, body: b.id, name: [a.name[0], b.name[1]], fans: [a.fans[0], b.fans[1]], from: [a, b] };
  }
  // 一個錯的特色、一個錯的稱呼，大家用同一組。錯的都是大家看過的：當時沒選上的，或別隻的
  // 別顆頭的長相不能拿來當錯的，看一眼就知道不是。答案是長相，錯的也優先用長相，不然看得出來哪個像；頭身對調時，錯的稱呼一定是甲自己的，叫起來最順口
  lures() {
    const [A, B] = this.now.from, [h, b] = this.now.name, lost = A.offer[0].filter(w => w !== h), kin = lost.filter(w => isLook(w) === isLook(h)), heads = this.met.map(m => m.name[0]).filter(w => w !== h && !isLook(w)), R = () => this.random();
    const x = A !== B && !isLook(B.name[0]) ? B.name[0] : heads.length && !isLook(h) && R() < .5 ? this.one(heads) : this.one(kin.length ? kin : lost), tails = this.met.map(m => m.name[1]).filter(w => w !== b);
    return [x, A !== B ? A.name[1] : tails.length && R() < .6 ? this.one(tails) : this.one(B.offer[1].filter(w => w !== b))];
  }
  // 手機上的選項。大人四個，兩個特色配兩個稱呼，每個詞都出現兩次，不能用刪的；小朋友三個：答案、只錯一半的、完全不一樣的
  options(p, [x, y]) {
    const [h, b] = this.now.name; if (!p.kid) return this.mix([[h, b], [h, y], [x, b], [x, y]]); const L = [[h, b]]; if (KID.near) L.push(this.random() < .5 ? [h, y] : [x, b]);
    const has = w => L.flat().includes(w), far = this.mix(this.met.map(m => m.name)).find(n => !has(n[0]) && !has(n[1])) || [this.draw('trait', HABITS, L.flat()), this.draw('title', TITLES, L.flat())]; L.push(far); while (L.length < KID.options) L.push([this.draw('trait', HABITS, L.flat()), this.draw('title', TITLES, L.flat())]); return this.mix(L);
  }
  right(p) { const o = p.cards[p.pick]; return o ? (o[0] === this.now.name[0]) + 2 * (o[1] === this.now.name[1]) : 0; }      // 3 全對、1 只有特色對、2 只有稱呼對、0 都不對
  score() {
    const win = this.here.filter(p => this.right(p) === 3), time = p => p.when * (p.kid ? KID.pace : 1), first = win.length > 1 ? Math.min(...win.map(time)) : -1;
    for (const p of this.here) {
      const r = this.right(p); if (r === 3) { p.full++; p.gain = FULL; if (win.length === 1 && this.here.length > 2) { p.gain += ONLY; p.why.push('only'); } else if (time(p) === first) { p.gain += FAST; p.why.push('fast'); } } else { p.gain = r ? HALF : 0; if (this.now.fans.every(f => f.includes(p.no))) p.why.push('own'); }      // own：兩半都是他投中的，自己取的自己忘了
      if (this.twice) p.gain *= 2; p.pts += p.gain;
    }
  }
  // 叫錯的綽號裡最多人選的那一個，怪物會學給大家聽
  get worst() { const n = new Map(); for (const p of this.here) if (p.pick >= 0 && this.right(p) < 3) { const k = p.cards[p.pick].join(); n.set(k, (n.get(k) || 0) + 1); } const top = [...n].sort((a, b) => b[1] - a[1])[0]; return top ? top[0].split(',') : null; }

  // ---- 手機 ----
  input(no, m) {
    const p = this.P.get(no); if (!p || p.gone || !m || typeof m !== 'object') return;
    if (m.k === 'pick' && [...VOTE, 'ask'].includes(this.step) && Number.isInteger(m.i) && m.i >= 0 && m.i < p.cards.length) { if (p.pick < 0) this.events.push({ k: 'lock', no }); if (p.pick !== m.i) { p.pick = m.i; p.when = this.t; } }      // 時間到之前都可以改，算最後一次按的時間
    else if (m.k === 'tap' && this.step === 'yell' && this.t - (p.yell ?? -1) > .12) { p.yell = this.t; this.events.push({ k: 'yell', no }); }
  }
  phone(no) {
    const p = this.P.get(no); if (!p) return { panel: 'info' };
    if (VOTE.includes(this.step)) return { panel: 'choice', title: '', options: p.cards.map((w, i) => ({ icon: WORDS[w], label: w, color: COLORS[i] })), picked: p.pick, locked: false };
    if (this.step === 'yell') return { panel: 'tap', color: '#8a63f2', big: '喊！', icon: 'horn', mark: this.round, feel: 'go' };
    if (this.step === 'ask') return { panel: 'combo', page: this.round, options: p.cards.map(c => c.map(w => [WORDS[w], w])), picked: p.pick };
    return this.step === 'result' ? { panel: 'info', color: ['#dc3b3b', '#e8960c', '#e8960c', '#25b36b'][this.right(p)] } : { panel: 'info' };
  }
  drop(no) { const p = this.P.get(no); if (p) p.gone = true; }
  // 電腦玩家：七成記得，不記得就亂選
  bot(no, dt) {
    const p = this.P.get(no), R = this.random; if (!p || p.gone) return; if (this.step === 'yell') { if (R() < dt * 4) this.input(no, { k: 'tap' }); return; } if (![...VOTE, 'ask'].includes(this.step) || p.pick >= 0) return;
    p.plan ||= { at: .9 + R() * (this.step === 'ask' ? 4 : 2.5), i: this.step === 'ask' && R() < (this.now.id === this.now.body ? .7 : .55) ? p.cards.findIndex(c => same(c, this.now.name)) : this.int(0, p.cards.length - 1) }; if (this.t > p.plan.at) this.input(no, { k: 'pick', i: p.plan.i });
  }

  // ---- 時間 ----
  tick(dt) {
    if (this.done) return; if (!this.step) return this.next(); this.t += dt; if (!this.here.length) return void (this.done = true); const s = this.step, w = this.w;
    if (s === 'ask' || VOTE.includes(s)) { this.all = this.here.every(p => p.pick >= 0) ? this.all + dt : 0; if (this.t >= w[s] || this.all >= w.hold) { if (s === 'ask') this.go('show'); else this.count(VOTE.indexOf(s)); } return; }
    if (this.t < w[s]) return;
    if (s === 'come') this.ballot(0); else if (s === 'half') this.ballot(1); else if (s === 'name' && !this.practice) this.go('yell'); else if (s === 'back' || s === 'swap') this.go('ask'); else if (s === 'show') this.go(this.worst && !this.practice ? 'not' : 'head'); else if (s === 'not') this.go('head'); else if (s === 'head') this.go('body');
    else if (s === 'body') { this.score(); this.go('result'); } else if (s === 'end') this.done = true; else this.next();
  }

  // ---- 人小小一排在最下面，面對大家 ----
  spots() { const L = [...this.P.values()], gap = Math.min(2.6, 20.2 / Math.max(1, L.length - 1)); L.forEach((p, i) => { p.x = Math.round((i - (L.length - 1) / 2) * gap * 100) / 100; }); }
  // 0 站著、4 跌倒、5 歡呼、6 頭暈。綽號一半一半公布：特色就錯的先倒，稱呼才錯的後來才暈
  act(p) {
    const s = this.step; if (s === 'end') return this.best().includes(p.side) ? 5 : 0; if (s === 'yell') return this.t - (p.yell ?? -9) < .5 ? 5 : 0; if (s === 'half') return this.t > .8 && this.now.fans[0].includes(p.no) ? 5 : 0; if (s === 'name') return this.t > 1.2 && this.now.fans[1].includes(p.no) ? 5 : 0;
    if (!['not', 'head', 'body', 'result'].includes(s)) return 0; const r = this.right(p), bad = this.practice || p.pick < 0 ? null : this.worst;
    if (bad && same(p.cards[p.pick], bad)) return s === 'not' && this.t < 1.1 ? 0 : 4;      // 被怪物罵倒的，一路躺到最後
    return s === 'not' ? 0 : s === 'head' ? (r & 1 ? 0 : 4) : r === 3 ? 5 : r & 1 ? 6 : 4;
  }
  poses() {
    if (!this.step) return this.here.map((p, i) => [p.no, 9.6 - (i % 5) * 1.6, 0, 5.4 - Math.floor(i / 5) * 1.6, 0, 0]);      // 示範時先在右邊看
    return this.here.map(p => [p.no, p.x, 0, 5.4, 0, this.act(p)]);
  }

  // ---- 給電視。答案公布了才放 ----
  tv() {
    const s = this.step, n = this.now, o = { step: s, round: this.round, t: Math.round(this.t * 10) / 10, kind: this.kind || '', twice: this.twice, practice: this.practice }; if (!s) return o;
    if (s !== 'end' && n) { o.id = n.id; o.body = n.body ?? n.id; }
    if (s === 'ask' || VOTE.includes(s)) Object.assign(o, { left: Math.max(1, Math.ceil(this.w[s] - this.t)), ready: this.here.filter(p => p.pick >= 0).map(p => p.no) });
    const h = ['trait', 'half', 'title', 'name', 'yell'].indexOf(s); if (h >= 0) { o.name = [...n.name]; if (h < 4) o.offer = n.offer[h >> 1]; if (h === 1 || h === 3) Object.assign(o, { votes: n.votes, win: n.win }); }
    if (['show', 'not', 'head', 'body', 'result'].includes(s)) o.said = this.here.map(p => [p.no, p.pick < 0 ? null : p.cards[p.pick]]); if (s === 'not') o.wrong = this.worst; if (s === 'head') o.name = [n.name[0]]; if (s === 'body' || s === 'result') o.name = n.name;
    if (s === 'result') o.gain = this.here.map(p => [p.no, p.gain, p.why]); if (s === 'end') Object.assign(o, { met: this.met.map(m => [m.id, m.name]), total: this.here.map(p => [p.no, p.pts]), win: this.best() }); return o;
  }
  // 分隊拿平均，人數不一樣也公平。同分比誰全對的題數多
  result() { return this.sides.map(s => { const L = s.members.map(no => this.P.get(no)).filter(p => !p.gone), avg = k => L.reduce((n, p) => n + p[k], 0) / (L.length || 1), pts = Math.round(avg('pts') * 10) / 10; return { side: s.id, score: L.length ? pts + avg('full') / 1e3 : -1, text: pts + ' 分' }; }); }
  best() { const R = this.result(), top = Math.max(...R.map(r => r.score)); return R.filter(r => r.score === top).map(r => r.side); }
}
export default { id: 'monster', name: '幫怪物取名字', scene: 'den', min: 1, modes: ['solo', 'team'], sec: 235, demo: 40, try: TRY, create({ sides, random, mode, practice, kids }) { return new Monster(sides, random, mode, practice, kids); } };
