// 整個畫面是一顆按鈕，不用看也按得到。每點一下就送出去，附上「當時畫面是哪個 mark、看到它多久了」，網路慢也判得準
import { el } from '../../dom.js';
export default { make(root, { send, feel }) {
  const big = el('b'); root.append(big); let mark, since = performance.now(), last = '', n = 0;
  root.onpointerdown = e => { e.preventDefault(); send({ t: 'g', m: { k: 'tap', n: 1, mark, age: Math.round(performance.now() - since) } }); feel.tap(n = (n + 1) % 6); const r = el('i'); r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; root.append(r); setTimeout(() => r.remove(), 350); root.classList.remove('hit'); void big.offsetWidth; root.classList.add('hit'); };
  return { update(d) { if (d.mark !== mark) { mark = d.mark; since = performance.now(); } root.style.background = d.color; if (big.textContent !== d.big) big.textContent = d.big; if (d.feel !== last) { if (last) feel[d.feel]?.(); last = d.feel; } } };
} };
