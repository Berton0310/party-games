// 一個遊戲玩完的名次：每一邊站一根柱子，第一名在最左邊，照名次排到右邊。從最後一名開始一根一根升上來，第一名最後升、最高
// 只看這一個遊戲的成績，不跟別的遊戲加起來。伺服器和電視共用
import { slots, spot } from './tower.mjs';
const LOW = 2.3, TALL = 4.4, WAIT = 1.2, UP = .5, HOLD = 3, CHEER = 5, STAND = 0, SHOW = 1.4;
const steps = rows => [...new Set(rows.map(r => r.place))].sort((a, b) => b - a);      // 同名次一起升、一樣高
export const begin = (rows, r) => { const S = steps(rows); return WAIT + S.indexOf(r.place) * Math.min(.65, 3 / S.length); };
export const full = (rows, r) => { const S = steps(rows); return LOW + TALL * (S.length < 2 ? .6 : S.indexOf(r.place) / (S.length - 1)); };
export const height = (rows, r, t) => { const k = Math.min(1, Math.max(0, t - begin(rows, r)) / UP); return full(rows, r) * (1 - (1 - k) ** 3); };
export const over = (rows, t) => t >= Math.max(...rows.map(r => begin(rows, r))) + UP;
// late：中途加入、這一場沒玩到的人，站在前面的地上看
export function rank(rows, t, late = []) {
  const S = slots(rows), out = rows.flatMap((r, i) => { const a = t - begin(rows, r), y = height(rows, r, t), act = a < 0 ? STAND : a < UP ? HOLD : a < SHOW || (r.place === 1 && over(rows, t)) ? CHEER : STAND; return r.members.map((no, j) => [no, ...spot(S[i], j, r.members.length, y), 0, act]); });
  late.forEach((no, i) => out.push([no, (i - (late.length - 1) / 2) * 2.4, 0, 5, 0, STAND])); return out;
}
