// 道具箱：機率表、挑道具、挑香蕉皮要丟誰

const ITEM_ODDS = [
  { below: 0.3, dash: 0.35, leaf: 0.65, banana: 0 },
  { below: 0.7, dash: 0.4, leaf: 0.25, banana: 0.35 },
  { below: Infinity, dash: 0.55, leaf: 0.2, banana: 0.25 },
];

const BANANA_MAX_PCT = 95;
const BANANA_IMMUNE_SEC = 12;
const BANANA_CAP_SMALL = 4;
const BANANA_CAP_LARGE = 5;
const BANANA_LARGE_PLAYERS = 7;

export function maxBananas(playerCount) {
  return playerCount >= BANANA_LARGE_PLAYERS ? BANANA_CAP_LARGE : BANANA_CAP_SMALL;
}

// 依「還沒到終點的人」裡的名次比例（0 最前、1 最後）決定道具
export function pickItem(rankRatio, random) {
  const row = ITEM_ODDS.find(o => rankRatio < o.below) || ITEM_ODDS[ITEM_ODDS.length - 1];
  const r = random();
  if (row.banana <= 0) return r < row.dash ? 'dash' : 'leaf';
  if (r < row.dash) return 'dash';
  if (r < row.dash + row.leaf) return 'leaf';
  return 'banana';
}

export function rankRatioOf(player, runners, progressOf) {
  if (runners.length <= 1) return 0;
  const mine = progressOf(player);
  let ahead = 0;
  for (const q of runners) if (progressOf(q) > mine) ahead += 1;
  return ahead / (runners.length - 1);
}

export function canHitBanana(target, pctOf, now) {
  if (!target || target.dropped || target.done) return false;
  if (target.grabLeft > 0 || target.pen) return false;
  if (pctOf(target) >= BANANA_MAX_PCT) return false;
  return now - target.bananaImmuneAt >= BANANA_IMMUNE_SEC - 1e-9;
}

// 找在投擲者前面、走最遠且符合條件的人（分隊只丟敵隊）
export function pickBananaTarget(thrower, players, { mode, progressOf, pctOf, now }) {
  const mine = progressOf(thrower);
  let best = null;
  let bestProg = mine;
  for (const q of players) {
    if (q.no === thrower.no) continue;
    if (mode === 'team' && q.sideId === thrower.sideId) continue;
    if (!canHitBanana(q, pctOf, now)) continue;
    const prog = progressOf(q);
    if (prog > bestProg) {
      bestProg = prog;
      best = q;
    }
  }
  return best;
}
