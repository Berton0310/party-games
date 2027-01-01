// 結果：每一邊站在一根柱子上，這一關拿到的分數讓柱子往上長，拿越多長越久。伺服器和電視共用
const BASE = .7, TALL = 6.2, WAIT = .8, GROW = 3, HOLD = 3, CHEER = 5, STAND = 0;
// 每一邊的柱子在哪、多寬
export function slots(rows) {
  const n = rows.length, gap = Math.min(n < 3 ? 12 : 5.5, 25 / n);
  return rows.map((r, i) => ({ x: (i - (n - 1) / 2) * gap, w: Math.min(gap * .86, Math.max(2, r.members.length * 1.95)) }));
}
// 一根柱子上第 j 個人站哪（共 n 個）
export const spot = (s, j, n, y) => [s.x + (n < 2 ? 0 : (j / (n - 1) - .5) * (s.w - 1.5)), y, n > 5 ? (j % 2 - .5) * 1.1 : 0];
const most = rows => Math.max(1, ...rows.map(r => r.total)), gains = rows => Math.max(1, ...rows.map(r => r.gain));
// 第 t 秒時這一邊顯示幾分
export const points = (rows, r, t) => r.total - r.gain + Math.min(r.gain, Math.max(0, t - WAIT) * gains(rows) / GROW);
export const height = (rows, r, t) => BASE + points(rows, r, t) / most(rows) * TALL;
export const grown = t => t >= WAIT + GROW;
export const leads = rows => rows.filter(r => r.total === most(rows)).map(r => r.side);
export function tower(rows, t) {
  const S = slots(rows), top = new Set(leads(rows)), out = [];
  rows.forEach((r, i) => { const y = height(rows, r, t), up = t > WAIT && points(rows, r, t) < r.total, n = r.members.length; r.members.forEach((no, j) => out.push([no, ...spot(S[i], j, n, y), 0, up ? HOLD : grown(t) && top.has(r.side) ? CHEER : STAND])); });
  return out;
}
