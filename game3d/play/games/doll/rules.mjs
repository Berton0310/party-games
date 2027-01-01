// 一二三木頭人規則：紅綠燈、點擊前進、延遲抓人、懲罰與計分
import { pickPenalty } from './penalties.mjs';

const START_X = -11.8;
const FINISH_X = 11.3;
const DIST = FINISH_X - START_X;
const STEP = DIST / 110;
const FACING_RUN = Math.PI / 2;

const MAX_SEC = 90;
const END_WAIT = 1.5;
const MAX_RATE = 10;
const MAX_STORE = 10;
const CHASE = 16;          // 追目標位置的平滑係數，確保停手 0.3 秒內停住
const STOP_EPS = 0.018;
const RED_GRACE = 0.6;
const STALE_GRACE = 1.5;

const LIGHT_ORDER = ['green', 'yellow', 'red'];
const LIGHT_COLOR = { green: '#25b36b', yellow: '#e5a100', red: '#dc3b3b' };
const LIGHT_BIG = { green: '一直點', yellow: '快停手', red: '不要動' };
const PEN_COLOR = '#8b5cf6';
const DONE_COLOR = '#2563eb';

const round1 = v => Math.round(v * 10) / 10;
const round2 = v => Math.round(v * 100) / 100;
const round3 = v => Math.round(v * 1000) / 1000;

// 中間往外排線，單人時剛好站 z = 0
function makeLanes(count) {
  const zs = [];
  for (let i = 0; i < count; i++) zs.push(((i + 0.5) / count) * 9 - 4.5);
  zs.sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
  return zs;
}

function createPlayer(no, z, idx) {
  return {
    no,
    x: START_X,
    targetX: START_X,
    y: 0,
    z,
    ry: FACING_RUN,
    finishX: 12.6 + ((idx % 3) - 1) * 0.25,
    tokens: MAX_STORE,
    moving: false,
    done: false,
    dropped: false,
    finishTime: 0,
    place: 0,
    pen: null,
    caughtMark: 0,
    bot: null,
  };
}

function fallbackRandom() {
  let s = 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class DollGame {
  constructor(sides, random) {
    this.sides = sides.map(s => ({ id: s.id, members: [...s.members] }));
    this.random = typeof random === 'function' ? random : fallbackRandom();
    this.players = new Map();
    this.events = [];
    this.time = 0;
    this.endTimer = 0;
    this.done = false;
    this.finishedCount = 0;

    this.lightIndex = 0;
    this.light = 'green';
    this.lightTime = 0;
    this.lightDur = this.#durationFor('green');
    this.mark = 1;

    const nos = [];
    for (const s of this.sides) {
      for (const no of s.members) if (!nos.includes(no)) nos.push(no);
    }
    const lanes = makeLanes(nos.length);
    nos.forEach((no, i) => this.players.set(no, createPlayer(no, lanes[i], i)));
  }

  #ctx() {
    return { light: this.light, startX: START_X, dist: DIST, step: STEP };
  }

  #durationFor(light) {
    if (light === 'green') return 2.5 + this.random() * 2.5;
    if (light === 'yellow') return 0.8;
    return 2 + this.random() * 1.5;
  }

  #nextLight() {
    this.lightIndex = (this.lightIndex + 1) % LIGHT_ORDER.length;
    this.light = LIGHT_ORDER[this.lightIndex];
    this.lightTime = 0;
    this.lightDur = this.#durationFor(this.light);
    this.mark += 1;
    this.events.push({ k: 'light', light: this.light });
    if (this.light === 'red') {
      for (const p of this.players.values()) {
        if (!p.done && !p.dropped) {
          p.targetX = p.x;
          p.moving = false;
        }
      }
    }
  }

  #pct(p) {
    if (p.done) return 100;
    const raw = Math.max(0, Math.min(100, ((p.x - START_X) / DIST) * 100));
    return Math.min(99.9, round1(raw));
  }

  #actionOf(p) {
    if (p.done) return 5;
    if (p.pen) {
      const penAct = p.pen.def.act(p.pen.state, p, this.#ctx());
      if (penAct !== null && penAct !== undefined) return penAct;
    }
    if (this.light === 'red') return 3;
    return p.moving ? 1 : 0;
  }

  #catchPlayer(p) {
    p.caughtMark = this.mark;
    p.targetX = p.x;
    p.moving = false;
    const def = pickPenalty(this.random);
    p.pen = { def, state: def.start(p, this.#ctx()) };
    this.events.push({ k: 'caught', no: p.no, pen: def.k });
  }

  #handleRedTap(p, msg) {
    if (p.caughtMark === this.mark || p.pen) return;
    if (this.lightTime < RED_GRACE) return;
    if (msg.mark === this.mark) {
      const age = typeof msg.age === 'number' && Number.isFinite(msg.age) ? msg.age : 0;
      if (age > 600) this.#catchPlayer(p);
      return;
    }
    if (this.lightTime >= STALE_GRACE) this.#catchPlayer(p);
  }

  #finishArrived(arrived, dt) {
    if (arrived.length === 0) return;
    const place = this.finishedCount + 1;
    const k = 1 - Math.exp(-12 * dt);
    for (const p of arrived) {
      p.done = true;
      p.finishTime = this.time;
      p.place = place;
      p.pen = null;
      p.moving = false;
      p.y = 0.5;
      p.ry = 0;
      p.x += (p.finishX - p.x) * k;
      this.events.push({ k: 'finish', no: p.no, place });
    }
    this.finishedCount += arrived.length;
  }

  input(no, msg) {
    if (this.done || !msg || typeof msg !== 'object' || msg.k !== 'tap') return;
    const p = this.players.get(no);
    if (!p || p.dropped || p.done) return;
    if (typeof msg.n !== 'number' || !Number.isFinite(msg.n)) return;
    const count = Math.floor(msg.n);
    if (count <= 0) return;

    if (this.light === 'red') {
      this.#handleRedTap(p, msg);
      return;
    }

    const available = Math.min(count, Math.floor(p.tokens + 1e-9));
    if (available <= 0) return;

    let used = available;
    let advance = available;
    if (p.pen) {
      const res = p.pen.def.tap(p.pen.state, p, available, this.#ctx());
      used = res.used;
      advance = res.advance;
      if (res.done) p.pen = null;
    }
    p.tokens = Math.max(0, p.tokens - used);
    if (advance > 0) p.targetX = Math.min(FINISH_X, p.targetX + advance * STEP);
  }

  drop(no) {
    const p = this.players.get(no);
    if (p) p.dropped = true;
  }

  bot(no, dt) {
    if (this.done || !Number.isFinite(dt) || dt <= 0) return;
    const p = this.players.get(no);
    if (!p || p.dropped || p.done) return;
    if (!p.bot) {
      p.bot = { rate: 4 + this.random() * 4, acc: 0, lastMark: 0, lateAt: -1 };
    }
    const b = p.bot;
    if (b.lastMark !== this.mark) {
      b.lastMark = this.mark;
      b.lateAt = this.light === 'red' && this.random() < 0.125 ? 0.65 + this.random() * 0.45 : -1;
    }
    if (this.light === 'red') {
      if (b.lateAt > 0 && this.lightTime >= b.lateAt) {
        b.lateAt = -1;
        this.input(no, { k: 'tap', n: 1, mark: this.mark, age: this.lightTime * 1000 });
      }
      return;
    }
    if (this.light === 'yellow' && this.lightTime >= 0.3) return;
    b.acc += dt * b.rate;
    while (b.acc >= 1) {
      b.acc -= 1;
      this.input(no, { k: 'tap', n: 1, mark: this.mark, age: this.lightTime * 1000 });
    }
  }

  tick(dt) {
    if (this.done || !Number.isFinite(dt) || dt <= 0) return;
    this.time += dt;
    this.lightTime += dt;
    if (this.lightTime >= this.lightDur - 1e-6) this.#nextLight();

    const ctx = this.#ctx();
    const chaseK = 1 - Math.exp(-CHASE * dt);
    const cheerK = 1 - Math.exp(-12 * dt);
    const arrived = [];

    for (const p of this.players.values()) {
      if (p.dropped) continue;
      if (p.done) {
        p.x += (p.finishX - p.x) * cheerK;
        if (Math.abs(p.finishX - p.x) < 0.01) p.x = p.finishX;
        continue;
      }
      p.tokens = Math.min(MAX_STORE, p.tokens + MAX_RATE * dt);
      if (p.pen && p.pen.def.tick(p.pen.state, p, dt, ctx)) p.pen = null;

      const gap = p.targetX - p.x;
      if (gap > STOP_EPS) {
        p.x += gap * chaseK;
        p.moving = true;
      } else {
        p.x = p.targetX;
        p.moving = false;
      }
      if (p.x >= FINISH_X - 1e-4) arrived.push(p);
    }

    this.#finishArrived(arrived, dt);

    const allDone = [...this.players.values()].every(p => p.done || p.dropped);
    if (allDone) this.endTimer += dt;
    if (this.endTimer >= END_WAIT - 1e-9 || this.time >= MAX_SEC - 1e-9) this.done = true;
  }

  tv() {
    const players = [];
    for (const p of this.players.values()) {
      if (p.dropped) continue;
      players.push({
        no: p.no,
        pct: this.#pct(p),
        done: p.done,
        pen: p.pen ? p.pen.def.tv(p.pen.state) : null,
      });
    }
    return {
      light: this.light,
      mark: this.mark,
      left: Math.max(0, Math.ceil(MAX_SEC - this.time)),
      players,
    };
  }

  phone(no) {
    const p = this.players.get(no);
    if (!p || p.dropped) {
      return { panel: 'tap', color: LIGHT_COLOR[this.light], big: LIGHT_BIG[this.light], small: '', mark: this.mark };
    }
    if (p.done) {
      return { panel: 'tap', color: DONE_COLOR, big: '到終點了', small: `第 ${p.place} 名・100%`, mark: this.mark };
    }
    const pctText = `已走 ${Math.floor(this.#pct(p))}%`;
    if (p.pen) {
      return { panel: 'tap', color: PEN_COLOR, big: p.pen.def.big(p.pen.state), small: pctText, mark: this.mark };
    }
    return { panel: 'tap', color: LIGHT_COLOR[this.light], big: LIGHT_BIG[this.light], small: pctText, mark: this.mark };
  }

  poses() {
    const list = [];
    for (const p of this.players.values()) {
      if (p.dropped) continue;
      list.push([p.no, round3(p.x), round3(p.y), round3(p.z), round3(p.ry), this.#actionOf(p)]);
    }
    return list;
  }

  result() {
    return this.sides.map(side => {
      const active = side.members.map(no => this.players.get(no)).filter(p => p && !p.dropped);
      if (active.length === 0) return { side: side.id, score: 0, text: '已離場' };
      if (active.every(p => p.done)) {
        const lastSec = Math.max(...active.map(p => p.finishTime));
        return {
          side: side.id,
          score: round3(1000 - lastSec),
          text: `${lastSec.toFixed(1)} 秒抵達終點`,
        };
      }
      const sum = active.reduce((acc, p) => acc + (p.done ? 100 : this.#pct(p)), 0);
      const avg = sum / active.length;
      const label = active.length > 1 ? `平均前進 ${Math.round(avg)}%` : `前進 ${Math.round(avg)}%`;
      return { side: side.id, score: round2(avg), text: label };
    });
  }
}

export default {
  id: 'doll',
  name: '一二三木頭人',
  scene: 'doll',
  min: 1,
  modes: ['solo', 'team'],
  sec: MAX_SEC,
  rules: [
    '綠燈一直點手機往前走',
    '黃燈快停手，紅燈不能動',
    '被抓到會受懲罰',
    '先走到終點就贏了',
  ],
  teamRule: '全隊都到才算完成',
  hint: '綠燈一直點，紅燈停',
  create({ sides, random }) {
    return new DollGame(sides, random);
  },
};
