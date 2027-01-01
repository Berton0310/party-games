// 木頭人的懲罰清單：每種懲罰獨立一個物件，增減懲罰只改這裡

const round2 = v => Math.round(v * 100) / 100;
const secLabel = (name, left) => `${name} ${Math.max(1, Math.ceil(left))}`;

// 罰站：綠／黃燈下 3 秒不能動
const stand = {
  k: 'stand',
  name: '罰站',
  start() { return { left: 3 }; },
  tick(state, _p, dt, ctx) {
    if (ctx.light === 'red') return false;
    state.left = Math.max(0, state.left - dt);
    return state.left <= 0;
  },
  tap() { return { used: 0, advance: 0, done: false }; },
  act() { return 3; },
  tv(state) { return { k: this.k, name: this.name, left: round2(state.left) }; },
  big(state) { return secLabel(this.name, state.left); },
};

// 跌倒：不論燈號，1 秒內往後滑全程 12%，滿 1.5 秒才能再走
const slip = {
  k: 'slip',
  name: '跌倒',
  start(p, ctx) {
    const to = Math.max(ctx.startX, p.x - ctx.dist * 0.12);
    return { elapsed: 0, left: 1.5, from: p.x, to };
  },
  tick(state, p, dt) {
    state.elapsed += dt;
    state.left = Math.max(0, 1.5 - state.elapsed);
    const u = Math.min(1, state.elapsed);
    const ease = 1 - (1 - u) * (1 - u);
    p.x = state.from + (state.to - state.from) * ease;
    p.targetX = p.x;
    return state.left <= 0;
  },
  tap() { return { used: 0, advance: 0, done: false }; },
  act() { return 4; },
  tv(state) { return { k: this.k, name: this.name, left: round2(state.left) }; },
  big(state) { return secLabel(this.name, state.left); },
};

// 慢動作：綠／黃燈下 5 秒內每點一下只走一半
const slow = {
  k: 'slow',
  name: '慢動作',
  start() { return { left: 5 }; },
  tick(state, _p, dt, ctx) {
    if (ctx.light === 'red') return false;
    state.left = Math.max(0, state.left - dt);
    return state.left <= 0;
  },
  tap(_state, _p, available) { return { used: available, advance: available * 0.5, done: false }; },
  act() { return null; },
  tv(state) { return { k: this.k, name: this.name, left: round2(state.left) }; },
  big(state) { return secLabel(this.name, state.left); },
};

// 頭暈：綠／黃燈下需點滿 10 下才清醒，期間不會前進
const dizzy = {
  k: 'dizzy',
  name: '頭暈',
  start() { return { need: 10 }; },
  tick(state) { return state.need <= 0; },
  tap(state, _p, available) {
    const used = Math.min(available, state.need);
    state.need -= used;
    return { used, advance: 0, done: state.need <= 0 };
  },
  act() { return 6; },
  tv(state) { return { k: this.k, name: this.name, need: state.need }; },
  big(state) { return state.need >= 10 ? `再點${state.need}下` : `再點 ${state.need} 下`; },
};

export const PENALTIES = [stand, slip, slow, dizzy];

export function pickPenalty(random) {
  const idx = Math.min(PENALTIES.length - 1, Math.floor(random() * PENALTIES.length));
  return PENALTIES[idx];
}
