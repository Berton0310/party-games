// 畫布：只管筆畫，不管輪到誰畫
import { num } from './num.mjs';
const MAX_POINTS = 30000;
export class Board {
  constructor() { this.clear(); }
  clear() { this.strokes = []; this.points = 0; this.rev = (this.rev || 0) + 1; }      // rev 變了，電視就整張重畫
  // 一段筆畫：s 新的一筆、c 顏色編號、w 粗細編號、p 座標（0～1000）。格式不對或畫太多就回 null
  add(m) {
    if (!Array.isArray(m?.p) || m.p.length < 2 || m.p.length > 400 || m.p.length % 2 || this.points + m.p.length > MAX_POINTS) return null;
    const o = { s: m.s ? 1 : 0, c: num(m.c, 0, 5) | 0, w: num(m.w, 0, 2) | 0, p: m.p.map(v => num(v, 0, 1000) | 0) };
    this.strokes.push(o); this.points += o.p.length; return o;
  }
}
