// 畫布：把手機送來的筆畫畫成一張貼圖。顏色和粗細跟 phone/panels/draw.js 一樣
import * as THREE from 'three';
const INK = ['#2a2540', '#ff3f5e', '#ffb52e', '#25b36b', '#2f8cff', '#fffdf8'], WIDTH = [14, 26, 60], W = 1200, H = 740;
export function makeBoard() {
  const c = el(), x = c.getContext('2d'), texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; x.lineCap = x.lineJoin = 'round'; let pen = null;
  const ink = m => {
    if (m.all) { x.fillStyle = INK[5]; x.fillRect(0, 0, W, H); pen = null; }
    for (const s of m.list) { x.strokeStyle = INK[s.c]; x.lineWidth = WIDTH[s.w]; x.beginPath(); if (s.s || !pen) pen = [s.p[0] * W / 1000, s.p[1] * H / 1000]; x.moveTo(...pen); for (let i = 0; i < s.p.length; i += 2) { pen = [s.p[i] * W / 1000, s.p[i + 1] * H / 1000]; x.lineTo(...pen); } x.stroke(); }
    texture.needsUpdate = true;
  };
  ink({ all: 1, list: [] }); return { texture, ink, canvas: c, get pen() { return pen; } };      // pen：現在畫到哪裡（像素）
}
const el = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
