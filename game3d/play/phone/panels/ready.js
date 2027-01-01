// 示範時：先點點看，點滿一圈就是準備好了。等於開始前先練習，也知道手機有連到
import { el } from '../../dom.js';
const FULL = 6;
export default { make(root, { send, feel }) {
  const ring = el('div', 'fill'), big = el('b', '', '點！'); ring.append(big); root.append(ring); let n = 0, done = false;
  const draw = () => { ring.style.setProperty('--p', n / FULL * 360 + 'deg'); big.textContent = done ? '✓' : '點！'; };
  root.onpointerdown = e => { e.preventDefault(); if (done) return; n++; if (n >= FULL) { done = true; feel.win(); send({ t: 'ready' }); } else feel.tap(n); root.classList.remove('hit'); void ring.offsetWidth; root.classList.add('hit'); draw(); };
  return { update(d) { if (d.ready && !done) { done = true; n = FULL; } draw(); } };
} };
