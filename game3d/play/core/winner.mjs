// 一關玩完，贏的人腳下升起一根柱子，高過大家，鏡頭才拍得清楚。伺服器和電視共用
export const TALL = 2.8, RISE = .7;
export const lift = t => { const k = Math.min(1, Math.max(0, t) / RISE); return TALL * (1 - (1 - k) ** 3); };
// 從哪一面拍：贏的人常常是前後排成一排，正面只看得到第一個，所以繞到看得到整排的那一面。傳回角度，0 是正面
export function side(at) {
  if (at.length < 2) return 0;
  const n = at.length, mx = at.reduce((s, p) => s + p[0], 0) / n, mz = at.reduce((s, p) => s + p[1], 0) / n; let xx = 0, zz = 0, xz = 0;
  for (const [x, z] of at) { xx += (x - mx) ** 2; zz += (z - mz) ** 2; xz += (x - mx) * (z - mz); }
  if (zz < .5) return 0;
  const yaw = -Math.atan2(2 * xz, xx - zz) / 2; return Math.abs(yaw) > 1.2 ? (mx > 0 ? 1 : -1) * Math.abs(yaw) : yaw;      // 幾乎是側面時，從場外往場內拍
}
export const winners = (poses, won, t) => { const top = new Set(won.flatMap(r => r.members)), yaw = side(poses.filter(p => top.has(p[0])).map(p => [p[1], p[3]])); return poses.map(p => (top.has(p[0]) ? [p[0], p[1], p[2] + lift(t), p[3], yaw, 5] : p)); };
