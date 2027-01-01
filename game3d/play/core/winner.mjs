// 一關玩完，贏的人腳下升起一根柱子，高過大家，鏡頭才拍得清楚。伺服器和電視共用
export const TALL = 2.8, RISE = .7;
export const lift = t => { const k = Math.min(1, Math.max(0, t) / RISE); return TALL * (1 - (1 - k) ** 3); };
export const winners = (poses, won, t) => { const top = new Set(won.flatMap(r => r.members)); return poses.map(p => (top.has(p[0]) ? [p[0], p[1], p[2] + lift(t), p[3], 0, 5] : p)); };
