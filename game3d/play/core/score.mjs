// 計分：每一關先排名次，再換成總分。不知道任何遊戲的規則
export const POINTS = { solo: [10, 8, 6, 5, 4, 3, 2, 1], team: [10, 5] };
const sorted = (list, cmp) => { const a = [...list].sort(cmp); a.forEach((x, i) => { x.place = i && cmp(a[i - 1], x) === 0 ? a[i - 1].place : i + 1; }); return a; };      // 同分同名次，下一名往後跳

// results：[{ side, score, text }]，分數越大越好
export const rank = results => sorted(results.map(r => ({ ...r, score: Number.isFinite(r.score) ? r.score : 0 })), (a, b) => b.score - a.score);

export class Score {
  constructor(mode) { this.mode = mode; this.rounds = []; }
  // 記一關，回傳每一邊的名次和加幾分。同一關再記一次會取代舊的
  add(at, results, mult = 1) {
    const P = POINTS[this.mode], rows = rank(results).map(r => ({ ...r, gain: (P[r.place - 1] ?? P.at(-1)) * mult }));
    this.rounds[at] = rows; return rows;
  }
  // 總分平手：比拿第一名的次數，再比第二名的次數……還是一樣就並列
  totals() {
    const T = new Map();
    for (const rows of this.rounds) for (const r of rows || []) { const t = T.get(r.side) || { side: r.side, total: 0, places: [] }; t.total += r.gain; t.places[r.place] = (t.places[r.place] || 0) + 1; T.set(r.side, t); }
    return sorted(T.values(), (a, b) => { if (b.total !== a.total) return b.total - a.total; for (let i = 1; i < 21; i++) { const d = (b.places[i] || 0) - (a.places[i] || 0); if (d) return d; } return 0; });
  }
}
