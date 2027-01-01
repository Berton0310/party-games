// 整個畫面是一顆按鈕，不用看也按得到。每點一下就送出去，附上「當時畫面是哪個 mark、看到它多久了」，網路慢也判得準
import { el } from '../../dom.js';
import { face } from '../icons.js';
const ICON = { '點！': 'tap', '停！': 'hand', '✓': 'check', '✕': 'cross', '衝！': 'bolt', '轉！': 'again', '加油': 'horn', '加油！': 'horn', '糖！': 'candy' }, LABEL = { '✓': '到了', '✕': '等一下' };      // 遊戲只給字，圖示在這裡配。沒有配到的用 d.icon，再沒有就只顯示字
export default { make(root, { send, feel }) {
  const big = el('div', 'ib'); root.append(big); let word = ''; let mark, since = performance.now(), last = '', n = 0;
  root.onpointerdown = e => { e.preventDefault(); send({ t: 'g', m: { k: 'tap', n: 1, mark, age: Math.round(performance.now() - since) } }); feel.tap(n = (n + 1) % 6); const r = el('i'); r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; root.append(r); setTimeout(() => r.remove(), 350); root.classList.remove('hit'); void big.offsetWidth; root.classList.add('hit'); };
  return { update(d) { if (d.mark !== mark) { mark = d.mark; since = performance.now(); } root.style.background = d.color; if (word !== d.big) { word = d.big; const i = d.icon || ICON[word]; big.replaceChildren(...(i ? face(i, LABEL[word] || word) : [el('b', 'only', word)])); } if (d.feel !== last) { if (last) feel[d.feel]?.(); last = d.feel; } } };
} };
