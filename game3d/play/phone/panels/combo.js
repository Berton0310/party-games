// 選名字：一顆按鈕放兩組圖和字，上面是頭的名字、下面是身體的名字。選哪個由伺服器記，時間到之前都能改
import { el, button } from '../../dom.js';
const COLORS = ['#ff4d6a', '#2f8cff', '#e08a00', '#25b36b'];
export default { make(root, { send, feel }) {
  const grid = el('div', 'grid'); root.append(grid); let shape = '';
  return { update(d) {
    const s = JSON.stringify([d.page, d.options]);
    if (s !== shape) { shape = s; grid.dataset.n = d.options.length; grid.replaceChildren(...d.options.map((o, i) => { const b = button('', undefined, () => { send({ t: 'g', m: { k: 'pick', i } }); feel.tap(i * 2); }); b.style.background = COLORS[i % 4]; b.setAttribute('aria-label', o.map(x => x[1]).join('')); for (const [icon, label] of o) { const h = el('div', 'half'); h.append(el('i', '', icon), el('b', '', label)); b.append(h); } return b; })); }
    [...grid.children].forEach((b, i) => b.setAttribute('aria-pressed', d.picked === i));
  } };
} };
