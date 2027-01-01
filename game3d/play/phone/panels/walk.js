// 大廳：左手搖桿、右手跳。上面一顆換角色，房主多一顆開始
import { el } from '../../dom.js';
import { btn } from '../icons.js';
const R = 55;      // 搖桿推到底是幾像素
export default { make(root, { send, key, feel }) {
  const zone = el('div', 'zone'), ring = el('div', 'ring'), nub = el('div', 'nub'), jump = btn('jump', 'jump', '跳'), top = el('div', 'top'), swap = btn('', 'swap', '換角色', () => { feel.tap(2); send({ t: 'face' }); }), start = btn('start', 'play', '開始', () => { feel.win(); key('ok'); });
  ring.append(nub); zone.append(ring); top.append(swap, start); root.append(zone, jump, top);
  // 左半邊手指按哪裡，哪裡就是中心，不用低頭找
  let pid = null, ox = 0, oy = 0, X = 0, Y = 0, dirty = false, beat = 0, raf = 0;
  const put = (x, y) => { X = x; Y = y; dirty = true; nub.style.transform = `translate(${x * R}px,${y * R}px)`; }, rest = () => { ring.style.left = '50%'; ring.style.top = zone.clientHeight - 170 + 'px'; };
  const stop = () => { pid = null; put(0, 0); rest(); send({ t: 'i', x: 0, y: 0 }); };
  zone.onpointerdown = e => { if (pid !== null) return; pid = e.pointerId; try { zone.setPointerCapture(pid); } catch {} ox = e.clientX; oy = e.clientY; ring.style.left = ox + 'px'; ring.style.top = oy + 'px'; put(0, 0); };
  zone.onpointermove = e => { if (e.pointerId !== pid) return; let x = (e.clientX - ox) / R, y = (e.clientY - oy) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .12) x = y = 0; put(x, y); };
  zone.onpointerup = zone.onpointercancel = e => { if (e.pointerId === pid) stop(); };
  jump.onpointerdown = e => { e.preventDefault(); send({ t: 'b' }); feel.tap(4); jump.classList.add('dn'); }; jump.onpointerup = jump.onpointercancel = jump.onpointerleave = () => jump.classList.remove('dn');
  (function loop() { if (dirty || ++beat > 15) { beat = 0; dirty = false; send({ t: 'i', x: +X.toFixed(2), y: +Y.toFixed(2) }); } raf = requestAnimationFrame(loop); })();
  const hide = () => { if (document.hidden) stop(); }, size = () => { if (pid === null) rest(); }; document.addEventListener('visibilitychange', hide); addEventListener('resize', size); rest();
  return { update(d) { start.hidden = !d.start; }, close() { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', hide); removeEventListener('resize', size); } };
} };
