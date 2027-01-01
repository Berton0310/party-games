// 一二三木頭人規則：來回偷糖果、道具箱、先到的人換當鬼／加油、試玩與計分
import { pickPenalty, slip, peel } from './penalties.mjs';
import { maxBananas, pickItem, rankRatioOf, canHitBanana, pickBananaTarget } from './items.mjs';

const START_X = -11.8;
const CANDY_X = 11.3;
const DIST = CANDY_X - START_X;
const LEG_STEPS = 130;
const STEP = DIST / LEG_STEPS;
const FACING_GO = Math.PI / 2;
const FACING_BACK = -Math.PI / 2;
const FINISH_BASE_X = -13.6;

const MAX_SEC = 150;
const DEMO_SEC = 34;
const TRY_SEC = 14;
const END_WAIT = 1.5;
const MAX_RATE = 8;
const MAX_STORE = 8;
const CHASE = 16;          // 追目標位置的平滑係數，確保停手 0.3 秒內停住
const STOP_EPS = 0.018;
const RED_GRACE = 0.6;
const STALE_GRACE = 1.5;

const GREEN_MIN = 1.8;
const GREEN_SPAN = 3.0;
const GREEN_LAST_MIN = 3.5;
const GREEN_LAST_SPAN = 2.0;
const YELLOW_SEC = 0.8;
const RED_MIN = 2.0;
const RED_SPAN = 1.5;
const CALLED_RED_SEC = 2.0;

const GRAB_SEC = 1.0;
const TEASE_MIN_GREEN = 2.6;
const TEASE_CHANCE = 0.5;
const TEASE_MIN_RATIO = 0.35;
const TEASE_SPAN_RATIO = 0.25;

const BOX_OUT_RATIO = 0.45;
const BOX_BACK1_RATIO = 0.35;
const BOX_BACK2_RATIO = 0.7;
const DASH_SEC = 4.0;
const DASH_MULT = 1.8;
const BANANA_FLIGHT_SEC = 0.6;

const FINISH_LOCK_SEC = 2.5;
const DONE_WIN_SEC = 3.0;
const CALL_MIN_GREEN = 1.5;
const CALL_MAX_TIMES = 2;
const CALL_MIN_REMAINING = 2;
const CALL_MIN_LEFT_SEC = 20;
const CHEER_DASH_SEC = 2.5;
const CHEER_COOLDOWN = 6.0;
const CHEER_MAX_TIMES = 3;

const IDLE_SEC = 15;
const IDLE_COUNTDOWN = 10;

const BOT_MIN_RATE = 4;
const BOT_SPAN_RATE = 3;
const BOT_LATE_CHANCE = 0.125;
const BOT_LATE_MIN = 0.65;
const BOT_LATE_SPAN = 0.45;
const BOT_YELLOW_STOP = 0.3;
const BOT_BTN_CHANCE = 0.5;
const BOT_BTN_MIN = 0.2;
const BOT_BTN_SPAN = 0.9;

const PRACTICE_LIGHTS = [
  ['green', 4.5],
  ['yellow', 0.8],
  ['red', 3.0],
  ['green', 2.5],
];
const PRACTICE_TOTAL = PRACTICE_LIGHTS.reduce((s, [, d]) => s + d, 0);

const LIGHT_ORDER = ['green', 'yellow', 'red'];
const LIGHT_COLOR = { green: '#25b36b', yellow: '#e5a100', red: '#dc3b3b' };
const LIGHT_BIG = { green: '點！', yellow: '停！', red: '停！' };
const PEN_COLOR = '#8b5cf6';
const CALL_COLOR = '#8b5cf6';
const DONE_COLOR = '#2563eb';
const DASH_COLOR = '#ff9500';
const GRAB_COLOR = '#ff5fa2';

const EPS = 1e-6;
const round1 = v => Math.round(v * 10) / 10 || 0;
const round2 = v => Math.round(v * 100) / 100 || 0;
const round3 = v => Math.round(v * 1000) / 1000 || 0;

const BOX_XS = [
  round1(START_X + DIST * BOX_OUT_RATIO),
  round1(CANDY_X - DIST * BOX_BACK1_RATIO),
  round1(CANDY_X - DIST * BOX_BACK2_RATIO),
];

// 中間往外排線，單人時剛好站 z = 0
function makeLanes(count) {
  const zs = [];
  for (let i = 0; i < count; i++) zs.push(((i + 0.5) / count) * 9 - 4.5);
  zs.sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
  return zs;
}

function createPlayer(no, sideId, z, idx) {
  return {
    no,
    sideId,
    x: START_X,
    targetX: START_X,
    y: 0,
    z,
    ry: FACING_GO,
    finishX: FINISH_BASE_X + ((idx % 3) - 1) * 0.25,
    tokens: MAX_STORE,
    moving: false,
    back: false,
    grabLeft: 0,
    done: false,
    dropped: false,
    finishTime: 0,
    place: 0,
    pen: null,
    dashLeft: 0,
    leaf: false,
    got: 0,
    bananaImmuneAt: -Infinity,
    caughtMark: 0,
    calls: 0,
    cheers: 0,
    lastCheerAt: -Infinity,
    lastTapTime: 0,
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
  constructor(sides, random, mode = 'solo', practice = false) {
    this.sides = sides.map(s => ({ id: s.id, members: [...s.members] }));
    this.random = typeof random === 'function' ? random : fallbackRandom();
    this.mode = mode === 'team' ? 'team' : 'solo';
    this.practice = Boolean(practice);

    this.players = new Map();
    this.events = [];
    this.flights = [];
    this.time = 0;
    this.endTimer = 0;
    this.idleLimit = null;
    this.done = false;
    this.finishedCount = 0;
    this.angry = false;
    this.bananasUsed = 0;

    this.lightIndex = 0;
    this.practiceStep = 0;
    this.greenCount = 1;
    this.callUnlockGreen = 1;
    this.calledRed = false;
    this.teaseAt = -1;
    this.light = 'green';
    this.lightTime = 0;
    this.mark = 1;

    const entries = [];
    const seen = new Set();
    for (const s of this.sides) {
      for (const no of s.members) {
        if (!seen.has(no)) { seen.add(no); entries.push([no, s.id]); }
      }
    }
    const lanes = makeLanes(entries.length);
    entries.forEach(([no, sideId], i) => this.players.set(no, createPlayer(no, sideId, lanes[i], i)));

    this.lightDur = this.practice ? PRACTICE_LIGHTS[0][1] : this.#durationFor('green');
  }

  #ctx() {
    return { light: this.light, startX: START_X, candyX: CANDY_X, dist: DIST, step: STEP };
  }

  #activePlayers() {
    const list = [];
    for (const p of this.players.values()) if (!p.dropped) list.push(p);
    return list;
  }

  #unfinishedPlayers() {
    const list = [];
    for (const p of this.players.values()) if (!p.dropped && !p.done) list.push(p);
    return list;
  }

  #progress(p) {
    if (p.done) return DIST * 2;
    return p.back ? DIST + (CANDY_X - p.x) : Math.max(0, p.x - START_X);
  }

  #pct(p) {
    if (p.done) return 100;
    const raw = Math.max(0, Math.min(100, (this.#progress(p) / (DIST * 2)) * 100));
    return Math.min(99.9, round1(raw));
  }

  #timeLeft() {
    const limit = this.practice ? PRACTICE_TOTAL : (this.idleLimit ?? MAX_SEC);
    return Math.max(0, limit - this.time);
  }

  #durationFor(light) {
    if (light === 'green') {
      const lastOne = this.finishedCount > 0 && this.#unfinishedPlayers().length === 1;
      return lastOne
        ? GREEN_LAST_MIN + this.random() * GREEN_LAST_SPAN
        : GREEN_MIN + this.random() * GREEN_SPAN;
    }
    if (light === 'yellow') return YELLOW_SEC;
    if (this.calledRed) {
      this.calledRed = false;
      return CALLED_RED_SEC;
    }
    return RED_MIN + this.random() * RED_SPAN;
  }

  #scheduleTease() {
    if (this.practice || !this.angry || this.light !== 'green' || this.lightDur < TEASE_MIN_GREEN) {
      this.teaseAt = -1;
      return;
    }
    this.teaseAt = this.random() < TEASE_CHANCE
      ? this.lightDur * (TEASE_MIN_RATIO + this.random() * TEASE_SPAN_RATIO)
      : -1;
  }

  #nextLight() {
    if (this.practice) {
      this.practiceStep += 1;
      const [next, dur] = PRACTICE_LIGHTS[this.practiceStep];
      this.light = next;
      this.lightDur = dur;
    } else {
      this.lightIndex = (this.lightIndex + 1) % LIGHT_ORDER.length;
      this.light = LIGHT_ORDER[this.lightIndex];
      if (this.light === 'green') this.greenCount += 1;
      this.lightDur = this.#durationFor(this.light);
    }
    this.lightTime = 0;
    this.mark += 1;
    this.#scheduleTease();
    this.events.push({ k: 'light', light: this.light });

    if (this.light === 'red') {
      for (const p of this.players.values()) {
        if (!p.done && !p.dropped) {
          p.targetX = p.x;
          p.moving = false;
          // 拿糖歡呼的 1 秒內碰到紅燈，整次紅燈都不抓他
          if (p.grabLeft > 0) p.caughtMark = this.mark;
        }
      }
    }
  }

  #actionOf(p) {
    if (p.done || p.grabLeft > 0) return 5;
    if (p.pen) {
      const penAct = p.pen.def.act(p.pen.state, p, this.#ctx());
      if (penAct !== null && penAct !== undefined) return penAct;
    }
    if (this.light === 'red') return 3;
    return p.moving ? 1 : 0;
  }

  #catchPlayer(p) {
    p.caughtMark = this.mark;
    if (p.leaf) {
      p.leaf = false;
      this.events.push({ k: 'block', no: p.no });
      return;
    }
    p.targetX = p.x;
    p.moving = false;
    const def = this.practice ? slip : pickPenalty(this.random);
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

  #canCall(p) {
    if (this.practice || this.mode !== 'solo' || !p.done || p.dropped) return false;
    if (this.time - p.finishTime < FINISH_LOCK_SEC) return false;
    if (p.calls >= CALL_MAX_TIMES) return false;
    if (this.light !== 'green' || this.lightTime < CALL_MIN_GREEN) return false;
    if (this.greenCount < this.callUnlockGreen) return false;
    if (this.#unfinishedPlayers().length < CALL_MIN_REMAINING) return false;
    return this.#timeLeft() >= CALL_MIN_LEFT_SEC;
  }

  #cheerTarget(p) {
    let best = null;
    let lowest = Infinity;
    for (const q of this.players.values()) {
      if (q.dropped || q.done || q.sideId !== p.sideId) continue;
      const prog = this.#progress(q);
      if (prog < lowest) { lowest = prog; best = q; }
    }
    return best;
  }

  #canCheer(p) {
    if (this.practice || this.mode !== 'team' || !p.done || p.dropped) return false;
    if (this.time - p.finishTime < FINISH_LOCK_SEC) return false;
    if (p.cheers >= CHEER_MAX_TIMES) return false;
    if (this.time - p.lastCheerAt < CHEER_COOLDOWN - 1e-9) return false;
    return this.#cheerTarget(p) !== null;
  }

  #handleDoneTap(p, msg) {
    if (msg.mark !== this.mark) return;
    if (this.#canCall(p)) {
      p.calls += 1;
      this.callUnlockGreen = this.greenCount + 2;
      this.calledRed = true;
      this.events.push({ k: 'call', no: p.no });
      this.#nextLight();
      return;
    }
    if (this.#canCheer(p)) {
      const target = this.#cheerTarget(p);
      target.dashLeft = Math.max(target.dashLeft, CHEER_DASH_SEC);
      p.cheers += 1;
      p.lastCheerAt = this.time;
      this.events.push({ k: 'cheer', no: p.no, to: target.no });
    }
  }

  #openBox(p, runners) {
    p.got += 1;
    const rank = rankRatioOf(p, runners, q => this.#progress(q));
    let item = pickItem(rank, this.random);
    if (item === 'leaf' && p.leaf) item = 'dash';

    if (item === 'banana') {
      const canThrow = this.bananasUsed < maxBananas(this.players.size);
      const target = canThrow
        ? pickBananaTarget(p, runners, {
          mode: this.mode,
          progressOf: q => this.#progress(q),
          pctOf: q => this.#pct(q),
          now: this.time,
        })
        : null;
      if (target) {
        this.bananasUsed += 1;
        this.flights.push({ from: p.no, to: target.no, left: BANANA_FLIGHT_SEC });
        this.events.push({ k: 'item', no: p.no, item: 'banana', to: target.no });
        return;
      }
      item = 'dash';
    }

    if (item === 'leaf') p.leaf = true;
    else p.dashLeft = DASH_SEC;
    this.events.push({ k: 'item', no: p.no, item });
  }

  #checkBoxes() {
    if (this.practice) return;
    const runners = this.#unfinishedPlayers();
    for (const p of runners) {
      if (p.got === 0 && !p.back && p.x >= BOX_XS[0]) this.#openBox(p, runners);
      else if (p.got === 1 && p.back && p.x <= BOX_XS[1]) this.#openBox(p, runners);
      else if (p.got === 2 && p.back && p.x <= BOX_XS[2]) this.#openBox(p, runners);
    }
  }

  #tickFlights(dt, ctx) {
    if (this.flights.length === 0) return;
    const next = [];
    for (const f of this.flights) {
      f.left -= dt;
      if (f.left > EPS) { next.push(f); continue; }
      const target = this.players.get(f.to);
      if (!canHitBanana(target, q => this.#pct(q), this.time)) continue;
      target.bananaImmuneAt = this.time;
      if (target.leaf) {
        target.leaf = false;
        this.events.push({ k: 'block', no: target.no });
      } else {
        target.targetX = target.x;
        target.moving = false;
        target.pen = { def: peel, state: peel.start(target, ctx) };
        this.events.push({ k: 'hit', no: target.no, by: f.from });
      }
    }
    this.flights = next;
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
      p.dashLeft = 0;
      p.grabLeft = 0;
      p.moving = false;
      p.y = 0;
      p.ry = 0;
      p.x += (p.finishX - p.x) * k;
      this.events.push({ k: 'finish', no: p.no, place });
    }
    this.finishedCount += arrived.length;
  }

  #updateEndState(dt) {
    const active = this.#activePlayers();
    const unfinished = active.filter(p => !p.done);
    if (!this.practice) {
      const finishedActive = active.length - unfinished.length;
      const allIdle = unfinished.length > 0
        && finishedActive * 2 >= active.length
        && unfinished.every(p => this.time - p.lastTapTime >= IDLE_SEC - 1e-9);
      if (allIdle) {
        if (this.idleLimit === null) this.idleLimit = Math.min(MAX_SEC, this.time + IDLE_COUNTDOWN);
      } else {
        this.idleLimit = null;
      }
    }

    if (unfinished.length === 0) this.endTimer += dt;
    const limit = this.practice ? PRACTICE_TOTAL : (this.idleLimit ?? MAX_SEC);
    if (this.endTimer >= END_WAIT - 1e-9 || this.time >= limit - 1e-9) this.done = true;
  }

  input(no, msg) {
    if (this.done || !msg || typeof msg !== 'object' || msg.k !== 'tap') return;
    const p = this.players.get(no);
    if (!p || p.dropped) return;
    if (typeof msg.n !== 'number' || !Number.isFinite(msg.n)) return;
    const count = Math.floor(msg.n);
    if (count <= 0) return;

    if (p.done) {
      this.#handleDoneTap(p, msg);
      return;
    }

    p.lastTapTime = this.time;
    if (p.grabLeft > 0) return;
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
    if (advance > 0) {
      const delta = advance * (p.dashLeft > 0 ? DASH_MULT : 1) * STEP;
      p.targetX = p.back
        ? Math.max(START_X, p.targetX - delta)
        : Math.min(CANDY_X, p.targetX + delta);
    }
  }

  drop(no) {
    const p = this.players.get(no);
    if (p) p.dropped = true;
  }

  #botWhenDone(p, dt) {
    const b = p.bot;
    const canPress = this.#canCall(p) || this.#canCheer(p);
    if (!canPress) { b.btnReady = false; b.btnDelay = -1; return; }
    if (!b.btnReady) {
      b.btnReady = true;
      b.btnDelay = this.random() < BOT_BTN_CHANCE ? BOT_BTN_MIN + this.random() * BOT_BTN_SPAN : -1;
    }
    if (b.btnDelay >= 0) {
      b.btnDelay -= dt;
      if (b.btnDelay <= 0) {
        b.btnDelay = -1;
        this.input(p.no, { k: 'tap', n: 1, mark: this.mark, age: this.lightTime * 1000 });
      }
    }
  }

  bot(no, dt) {
    if (this.done || !Number.isFinite(dt) || dt <= 0) return;
    const p = this.players.get(no);
    if (!p || p.dropped) return;
    if (!p.bot) {
      p.bot = {
        rate: BOT_MIN_RATE + this.random() * BOT_SPAN_RATE,
        acc: 0,
        lastMark: 0,
        lateAt: -1,
        btnReady: false,
        btnDelay: -1,
      };
    }
    const b = p.bot;
    if (b.lastMark !== this.mark) {
      b.lastMark = this.mark;
      b.btnReady = false;
      b.btnDelay = -1;
      b.lateAt = this.light === 'red' && this.random() < BOT_LATE_CHANCE
        ? BOT_LATE_MIN + this.random() * BOT_LATE_SPAN
        : -1;
    }
    if (p.done) { this.#botWhenDone(p, dt); return; }
    if (this.light === 'red') {
      if (b.lateAt > 0 && this.lightTime >= b.lateAt) {
        b.lateAt = -1;
        this.input(no, { k: 'tap', n: 1, mark: this.mark, age: this.lightTime * 1000 });
      }
      return;
    }
    if (this.light === 'yellow' && this.lightTime >= BOT_YELLOW_STOP) return;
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
    if (this.lightTime >= this.lightDur - 1e-6) {
      if (this.practice && this.practiceStep >= PRACTICE_LIGHTS.length - 1) {
        this.done = true;
        return;
      }
      this.#nextLight();
    }
    if (!this.practice && this.light === 'green' && this.teaseAt > 0 && this.lightTime >= this.teaseAt) {
      this.teaseAt = -1;
      this.events.push({ k: 'tease' });
    }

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
      if (this.light !== 'red' && p.dashLeft > 0) {
        p.dashLeft = p.dashLeft - dt <= EPS ? 0 : p.dashLeft - dt;
      }
      if (p.pen && p.pen.def.tick(p.pen.state, p, dt, ctx)) p.pen = null;
      if (p.grabLeft > 0) {
        if (this.light === 'red') p.caughtMark = this.mark;
        p.grabLeft = p.grabLeft - dt <= EPS ? 0 : p.grabLeft - dt;
        continue;
      }

      const diff = p.targetX - p.x;
      if (Math.abs(diff) > STOP_EPS) {
        p.x += diff * chaseK;
        p.moving = true;
      } else {
        p.x = p.targetX;
        p.moving = false;
      }

      if (!p.back && p.x >= CANDY_X - 1e-4) {
        p.back = true;
        p.x = CANDY_X;
        p.targetX = CANDY_X;
        p.moving = false;
        p.ry = FACING_BACK;
        p.grabLeft = GRAB_SEC;
        if (!this.practice) this.angry = true;
        if (this.light === 'red') p.caughtMark = this.mark;
        this.events.push({ k: 'grab', no: p.no });
      } else if (p.back && p.x <= START_X + 1e-4) {
        arrived.push(p);
      }
    }

    this.#finishArrived(arrived, dt);
    this.#checkBoxes();
    this.#tickFlights(dt, ctx);
    this.#updateEndState(dt);
  }

  tv() {
    const players = [];
    for (const p of this.players.values()) {
      if (p.dropped) continue;
      players.push({
        no: p.no,
        pct: this.#pct(p),
        back: p.back,
        done: p.done,
        pen: p.pen ? p.pen.def.tv(p.pen.state) : null,
        dash: p.dashLeft > 0 ? Math.max(0.01, round2(p.dashLeft)) : 0,
        leaf: p.leaf,
        got: p.got,
      });
    }
    return {
      light: this.light,
      mark: this.mark,
      dur: round2(this.lightDur),
      left: Math.max(0, Math.ceil(this.#timeLeft() - 1e-9)),
      angry: this.angry,
      boxes: this.practice ? [] : [...BOX_XS],
      players,
    };
  }

  // 手機只是遙控器：一個顏色、最多兩個字。走到哪、第幾名都看電視
  phone(no) {
    const p = this.players.get(no);
    const base = { panel: 'tap', mark: this.mark };
    if (p?.done) {
      if (this.#canCall(p)) return { ...base, color: CALL_COLOR, big: '轉！', feel: 'go' };
      if (this.#canCheer(p)) return { ...base, color: DASH_COLOR, big: '加油', feel: 'go' };
      const feel = this.time - p.finishTime < DONE_WIN_SEC ? 'win' : 'rest';
      return { ...base, color: DONE_COLOR, big: '✓', feel };
    }
    if (p && p.grabLeft > 0) return { ...base, color: GRAB_COLOR, big: '糖！', feel: 'win' };
    if (p?.pen) {
      const big = p.pen.def.canTap && this.light !== 'red' ? '點！' : '✕';
      return { ...base, color: PEN_COLOR, big, feel: 'bad' };
    }
    if (p && p.dashLeft > 0 && this.light !== 'red') {
      return { ...base, color: DASH_COLOR, big: '衝！', feel: 'go' };
    }
    return {
      ...base,
      color: LIGHT_COLOR[this.light],
      big: LIGHT_BIG[this.light],
      feel: this.light === 'green' ? 'go' : 'stop',
    };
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
  demo: DEMO_SEC,
  try: TRY_SEC,
  create({ sides, random, mode = 'solo', practice = false }) {
    return new DollGame(sides, random, mode, practice);
  },
};
