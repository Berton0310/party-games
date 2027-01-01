// 頒獎台：rows 是排好名次的每一邊，shown 是已經公布到第幾名（3 → 2 → 1），t 是公布後過了幾秒。被叫到的人從地上跳上去
const BLOCK = { 1: [0, 3.6], 2: [-5.2, 2.4], 3: [5.2, 1.6] }, RUN = 1, JUMP = 2, CHEER = 5, FLY = .7;
const spread = (i, n, w) => (n < 2 ? 0 : (i / (n - 1) - .5) * w);
export const block = place => BLOCK[place];

// 沒上台的人最後讓到兩邊，才不會擋住台上的人
const aside = i => { const k = i >> 1; return [(i % 2 ? 1 : -1) * (8.8 + k % 3 * 1.6), 0, 4.4 - (k / 3 | 0) * 2]; };

export function podium(rows, shown, t = 9) {
  // 一開始照編號站一排，不照名次，才不會先看出誰贏
  const all = rows.flatMap(r => r.members).sort((a, b) => a - b), home = new Map(all.map((no, i) => { const x = spread(i, all.length, Math.min(17, all.length * 2.2)); return [no, [x, 0, 5.2 - Math.abs(x) * .12]]; }));
  const out = []; let rest = 0;
  for (const r of rows) {
    const up = r.place <= 3 && r.place >= shown, side = up && rows.filter(q => q.place === r.place).flatMap(q => q.members), [bx, by] = up ? BLOCK[r.place] : [];
    for (const no of r.members) {
      const a = home.get(no);
      if (!up && shown > 1) { out.push([no, ...a, -a[0] * .05, 0]); continue; }
      if (!up) { const b = aside(rest++), k = Math.min(1, Math.max(0, t - .2) / 1.1), go = k < 1; out.push([no, a[0] + (b[0] - a[0]) * k, 0, a[2] + (b[2] - a[2]) * k, go ? Math.atan2(b[0] - a[0], b[2] - a[2]) : -b[0] * .05, go ? RUN : CHEER]); continue; }
      const i = side.indexOf(no), b = [bx + spread(i, side.length, Math.min(3.6, side.length * 1.5)), by, -.4 + (i % 2) * .8], k = r.place === shown ? Math.min(1, t / FLY) : 1;
      out.push([no, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + 4 * k * (1 - k) * 2.2, a[2] + (b[2] - a[2]) * k, -b[0] * .03, k < 1 ? JUMP : CHEER]);
    }
  }
  return out;
}
