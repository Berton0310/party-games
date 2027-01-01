// 數動物的規則：動物跑過去，只數指定的那一種。跑完公布答案，看誰對誰錯
export const KINDS = { pig: { w: '豬', icon: '🐷' }, sheep: { w: '羊', icon: '🐑' }, cow: { w: '牛', icon: '🐮' }, hen: { w: '雞', icon: '🐔' } };
export const TIME = { ask: 3.4, fix: 7, show: 1.8, result: 4, end: 3.4 };      // 秒。ask：說要數哪一種；fix：跑完還能改；show：大家的答案亮出來
export const POINTS = [10, 5, 2], STREAK = 3, ONLY = 5;      // 全對、差一點、再差一點（差幾隻看每題的 near）；連續答對每題多 3；只有一個人答對多 5
export const TRY = 20, MAX = 99;
export const HALF = 21, PACE = [.92, 1.06, .97, 1.12, 1.02], SLOW = Math.min(...PACE);      // 從畫面外 21 格跑到另一邊畫面外 21 格。五條跑道快慢不同，後面的才不會一路被前面的擋住
// 每一題的難度，一級跳一級。n：要數的幾隻，other、kinds：別種幾隻、幾種，lanes：用哪幾條跑道，pack：幾隻擠成一群衝出來，gap：下一群隔幾秒，tight：同一條上前後隔幾格，越小越擠，v：一秒跑幾格
// both：左右兩邊都會跑出來，dino：恐龍混進去，ride：幾成疊羅漢，near：差幾隻以內拿 5 分、2 分（隻數多的題目放寬），double：兩倍分
export const LEVELS = [
  { n: [5, 7], other: [0, 0], kinds: 0, lanes: [1, 2, 3], pack: [1, 2], gap: .9, tight: 4, v: 7, near: [1, 2] },
  { n: [9, 12], other: [4, 6], kinds: 1, lanes: [0, 1, 2, 3], pack: [2, 4], gap: .7, tight: 3.4, v: 8, near: [1, 2] },
  { n: [14, 18], other: [8, 11], kinds: 2, lanes: [0, 1, 2, 3, 4], pack: [4, 6], gap: .6, tight: 3, v: 8.8, near: [1, 3], both: true, dino: true },
  { n: [20, 25], other: [12, 15], kinds: 2, lanes: [0, 1, 2, 3, 4], pack: [6, 9], gap: .6, tight: 2.75, v: 9.5, near: [2, 4], both: true, ride: .4 },
  { n: [28, 36], other: [16, 20], kinds: 3, lanes: [0, 1, 2, 3, 4], pack: [9, 13], gap: .55, tight: 2.5, v: 10.5, near: [3, 6], both: true, ride: .25, dino: true, double: true }
];
const WARM = { n: [4, 4], other: [2, 2], kinds: 1, lanes: [1, 2, 3], pack: [2, 2], gap: .6, tight: 3.8, v: 9, near: [1, 2] }, r2 = v => Math.round(v * 100) / 100;      
export const each = n => Math.min(.42, 5.5 / Math.max(1, n));      // 公布答案時一隻數多久，越多隻數越快

class Count {
  constructor(sides, random, mode, practice) {
    this.random = random; this.events = []; this.done = false; this.step = ''; this.t = 0; this.round = 0; this.practice = !!practice; this.levels = practice ? [WARM] : LEVELS; this.kind = ''; this.herd = []; this.n = 0; this.team = mode === 'team';
    this.sides = sides.map(s => ({ id: s.id, members: [...s.members] })); this.P = new Map(); for (const s of sides) for (const no of s.members) this.P.set(no, { no, side: s.id, pts: 0, off: 0, row: 0, used: false, star: false, n: 0, ready: false, gain: 0 }); this.spots(); this.queue = [];
  }
  int(a, b) { return a + Math.floor(this.random() * (b - a + 1)); }
  mix(L) { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = this.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  get here() { return [...this.P.values()].filter(p => !p.gone); }
  get level() { return this.levels[this.round - 1]; }
  go(step) { this.step = step; this.t = 0; this.events.push({ k: 'step', step }); }

  // ---- 一題 ----
  next() {
    if (!this.here.length) return void (this.done = true); if (this.round >= this.levels.length) return this.practice ? void (this.done = true) : this.go('end'); this.round++; const L = this.level;
    if (!this.queue.length) this.queue = this.mix(Object.keys(KINDS)).sort((a, b) => (a === this.kind) - (b === this.kind)); this.kind = this.practice ? 'pig' : this.queue.shift(); this.n = this.int(...L.n); this.make(L);
    for (const p of this.P.values()) Object.assign(p, { n: 0, ready: false, star: false, gain: 0, why: [], plan: null }); this.go('ask');
  }
  // 排出誰什麼時候從哪一條跑道跑出來。[種類, 幾秒出發, 哪一條, 方向, 背上載的]。同一條上前後留距離，不會疊在一起。背上有載的不走最上面那條，才不會被題目牌子擋到
  make(L) {
    const rest = this.mix(Object.keys(KINDS).filter(k => k !== this.kind)).slice(0, L.kinds), other = rest.length ? this.int(...L.other) : 0, rides = L.ride ? Math.min(other, Math.round(this.n * L.ride)) : 0;
    let list = [...Array(this.n - rides).fill(0).map(() => [this.kind, '']), ...Array(other).fill(0).map((_, i) => [rest[i % rest.length], i < rides ? this.kind : ''])]; list = this.mix(list); if (L.dino) list.splice(this.int(3, list.length - 2), 0, ['dino', '']);
    const free = PACE.map(() => 0), turn = this.mix(L.lanes), dir = PACE.map((_, i) => (L.both && turn.indexOf(i) < 2 ? -1 : 1));      // 兩條往左，其他往右
    let t = .3, left = this.int(...L.pack); this.herd = [];
    for (const [k, up] of list) { const can = L.lanes.filter(i => !up || i < PACE.length - 1); let open = can.filter(i => free[i] <= t); if (!open.length) { t = Math.min(...can.map(i => free[i])); open = can.filter(i => free[i] <= t); } const lane = open[this.int(0, open.length - 1)]; this.herd.push([k, r2(t), lane, dir[lane], up]); free[lane] = t + L.tight / L.v / PACE[lane]; if (--left > 0) t += .04 + this.random() * .09; else { left = this.int(...L.pack); t += L.gap * (.7 + this.random() * .6); } }
    this.long = Math.max(...this.herd.map(h => h[1])) + 2 * HALF / L.v / SLOW + .2;
  }
  rank(n) { const d = Math.abs(n - this.n); return d ? [0, ...this.level.near].findIndex(x => d <= x) : 0; }      // 0 全對、1 差一點、2 再差一點、-1 差太多
  score() {
    const right = this.here.filter(p => p.n === this.n), L = this.level;
    for (const p of this.here) {
      const d = Math.abs(p.n - this.n); p.off += d; p.gain = POINTS[this.rank(p.n)] || 0; if (d) p.row = 0; else { p.row++; if (p.row > 1) { p.gain += STREAK; p.why.push('streak'); } if (right.length === 1 && this.here.length > 2) { p.gain += ONLY; p.why.push('only'); } }
      if (p.star) { p.used = true; if (!d) { p.gain *= 2; p.why.push('star'); } } if (L.double) p.gain *= 2; p.pts += p.gain;
    }
  }

  // ---- 手機：點一下加一隻，跑完可以加減 ----
  star(p) { return p.star ? 'on' : p.used || this.practice || this.level?.double ? 'no' : 'can'; }      // 一場一次，答對才兩倍。最後一題本來就兩倍，不能再加
  input(no, m) {
    const p = this.P.get(no); if (!p || p.gone || !m || typeof m !== 'object' || !['run', 'fix'].includes(this.step) || p.ready) return;
    if (m.k === 'set' && Number.isInteger(m.v)) p.n = Math.min(MAX, Math.max(0, m.v));
    else if (m.k === 'star') { const s = this.star(p); if (s !== 'no') { p.star = s === 'can'; if (p.star) this.events.push({ k: 'star', no }); } }
    else if (m.k === 'ok' && this.step === 'fix') { p.ready = true; this.events.push({ k: 'lock', no }); }
  }
  phone(no) {
    const p = this.P.get(no); if (!p) return { panel: 'info' }; if (['ask', 'run', 'fix'].includes(this.step)) return { panel: 'count', page: this.round, step: this.step, icon: KINDS[this.kind].icon, label: KINDS[this.kind].w, n: p.n, star: this.star(p), ready: p.ready };
    return this.step === 'result' ? { panel: 'info', color: p.n === this.n ? '#25b36b' : '#dc3b3b' } : { panel: 'info' };
  }
  drop(no) { const p = this.P.get(no); if (p) p.gone = true; }
  // 電腦玩家：一半數對，其他差個一兩隻，偶爾差很多
  bot(no, dt) {
    const p = this.P.get(no), R = this.random; if (!p || p.gone || !['run', 'fix'].includes(this.step) || p.ready) return;
    p.plan ||= { n: Math.max(0, this.n + (R() < .75 - this.n * .015 ? 0 : R() < .7 ? (R() < .6 ? -1 : 1) * this.int(1, this.level.near[1]) : this.int(-4, 5))), at: .8 + R() * 3.5, star: R() < .3 };
    if (this.step === 'run') p.n = Math.min(p.plan.n, Math.floor(p.plan.n * this.t / (this.long * .85))); else if (this.t > p.plan.at) { p.n = p.plan.n; if (p.plan.star && this.star(p) === 'can') this.input(no, { k: 'star' }); this.input(no, { k: 'ok' }); }
  }

  // ---- 時間 ----
  get counted() { return Math.min(this.n, Math.floor(Math.max(0, this.t - .5) / each(this.n))); }      // 公布時數到第幾隻
  tick(dt) {
    if (this.done) return; if (!this.step) return this.next(); this.t += dt; if (!this.here.length) return void (this.done = true); const w = this.practice ? { ...TIME, ask: 2.5, fix: 3.6, show: 1, result: 1.5 } : TIME;
    if (this.step === 'ask') { if (this.t >= w.ask) this.go('run'); }
    else if (this.step === 'run') { if (this.t >= this.long) this.go('fix'); }
    else if (this.step === 'fix') { if (this.t >= w.fix || this.here.every(p => p.ready)) this.go('show'); }
    else if (this.step === 'show') { if (this.t >= w.show) this.go('count'); }
    else if (this.step === 'count') { if (this.t >= .5 + this.n * each(this.n) + .7) { this.score(); this.go('result'); } }
    else if (this.step === 'result') { if (this.t >= w.result) this.next(); }
    else if (this.t >= w.end) this.done = true;
  }

  // ---- 在畫面最下面站一排，面對大家。主角是動物，人小小的就好 ----
  spots() { const L = [...this.P.values()], gap = Math.min(2.6, 20.2 / Math.max(1, L.length - 1)); L.forEach((p, i) => { p.x = (i - (L.length - 1) / 2) * gap; }); }
  // 0 站著、3 僵住、4 跌倒、5 歡呼、6 頭暈。數過頭的先倒，多報的最後倒
  act(p) {
    if (this.step === 'end') return this.best().includes(p.side) ? 5 : 0; if (this.step === 'result') return [5, 6, 6][this.rank(p.n)] || 4;
    if (this.step === 'count') return p.n < this.counted ? (this.rank(p.n) < 0 ? 4 : 6) : 0; return 0;
  }
  poses() {
    if (!this.step) return this.here.map((p, i) => [p.no, 9.6 - (i % 5) * 1.6, 0, 5.4 - Math.floor(i / 5) * 1.6, 0, 0]);      // 示範時先在右邊看
    return this.here.map(p => [p.no, r2(p.x), 0, 5.4, 0, this.act(p)]);
  }

  // ---- 給電視。答案等數完才放 ----
  tv() {
    const o = { step: this.step, round: this.round, t: Math.round(this.t * 10) / 10, kind: this.kind, double: !!this.level?.double, v: this.level?.v || 0 };
    if (this.step === 'run') Object.assign(o, { herd: this.herd, ready: [] }); if (this.step === 'fix') Object.assign(o, { left: Math.max(1, Math.ceil((this.practice ? 4 : TIME.fix) - this.t)), ready: this.here.filter(p => p.ready).map(p => p.no) });
    if (['show', 'count', 'result'].includes(this.step)) o.nums = this.here.map(p => [p.no, p.n, p.star ? 1 : 0]); if (['count', 'result'].includes(this.step)) o.n = this.n;
    if (this.step === 'result') o.gain = this.here.map(p => [p.no, p.gain, p.why]); if (this.step === 'end') Object.assign(o, { total: this.here.map(p => [p.no, p.pts]), win: this.best() }); return o;
  }
  // 分隊拿平均，人數不一樣也公平。同分比誰差比較少隻
  result() { return this.sides.map(s => { const L = s.members.map(no => this.P.get(no)).filter(p => !p.gone), avg = k => L.reduce((n, p) => n + p[k], 0) / (L.length || 1), pts = Math.round(avg('pts') * 10) / 10; return { side: s.id, score: L.length ? pts - Math.min(900, avg('off')) / 1e4 : -1, text: pts + ' 分' }; }); }
  best() { const R = this.result(), top = Math.max(...R.map(r => r.score)); return R.filter(r => r.score === top).map(r => r.side); }
}
export default { id: 'count', name: '數動物', scene: 'farm', min: 1, modes: ['solo', 'team'], sec: 220, demo: 37, try: TRY, create({ sides, random, mode, practice }) { return new Count(sides, random, mode, practice); } };
