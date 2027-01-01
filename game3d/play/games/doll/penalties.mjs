// 木頭人的懲罰清單：每種懲罰獨立一個物件，增減懲罰只改這裡

const EPS = 1e-6;
const round2 = v => Math.round(v * 100) / 100 || 0;

// 往遠離目前目標的方向滑：去程往起點，回程往木頭人（不滑掉糖果）
function slideTo(p, ctx, ratio) {
  const delta = ctx.dist * ratio;
  return p.back
    ? Math.min(ctx.candyX, p.x + delta)
    : Math.max(ctx.startX, p.x - delta);
}

function makeSlide(k, name, ratio, slideSec, totalSec) {
  return {
    k,
    name,
    start(p, ctx) {
      return { elapsed: 0, left: totalSec, from: p.x, to: slideTo(p, ctx, ratio) };
    },
    tick(state, p, dt) {
      state.elapsed += dt;
      state.left = totalSec - state.elapsed <= EPS ? 0 : totalSec - state.elapsed;
      const u = Math.min(1, state.elapsed / slideSec);
      const ease = 1 - (1 - u) * (1 - u);
      p.x = state.from + (state.to - state.from) * ease;
      p.targetX = p.x;
      return state.left === 0;
    },
    tap() { return { used: 0, advance: 0, done: false }; },
    act() { return 4; },
    tv(state) { return { k: this.k, name: this.name, left: round2(state.left) }; },
  };
}

// 罰站：綠／黃燈下 3 秒不能動
const stand = {
  k: 'stand',
  name: '罰站',
  start() { return { left: 3 }; },
  tick(state, _p, dt, ctx) {
    if (ctx.light === 'red') return false;
    state.left = state.left - dt <= EPS ? 0 : state.left - dt;
    return state.left === 0;
  },
  tap() { return { used: 0, advance: 0, done: false }; },
  act() { return 3; },
  tv(state) { return { k: this.k, name: this.name, left: round2(state.left) }; },
};

// 跌倒：不論燈號，1 秒內往後滑單程 12%，滿 1.5 秒才能再走
export const slip = makeSlide('slip', '跌倒', 0.12, 1, 1.5);

// 香蕉皮：不論燈號，0.8 秒內往後滑單程 8%，滿 1.2 秒才能再走（不進被抓抽籤）
export const peel = makeSlide('peel', '香蕉皮', 0.08, 0.8, 1.2);

// 慢動作：綠／黃燈下 5 秒內每點一下只走一半
const slow = {
  k: 'slow',
  canTap: true,
  name: '慢動作',
  start() { return { left: 5 }; },
  tick(state, _p, dt, ctx) {
    if (ctx.light === 'red') return false;
    state.left = state.left - dt <= EPS ? 0 : state.left - dt;
    return state.left === 0;
  },
  tap(_state, _p, available) { return { used: available, advance: available * 0.5, done: false }; },
  act() { return null; },
  tv(state) { return { k: this.k, name: this.name, left: round2(state.left) }; },
};

// 頭暈：綠／黃燈下需點滿 10 下才清醒，期間不會前進
const dizzy = {
  k: 'dizzy',
  canTap: true,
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
};

export const PENALTIES = [stand, slip, slow, dizzy];

export function pickPenalty(random) {
  const idx = Math.min(PENALTIES.length - 1, Math.floor(random() * PENALTIES.length));
  return PENALTIES[idx];
}
