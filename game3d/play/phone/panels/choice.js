// 2～4 個大色塊選一個。選哪個由伺服器記，畫面照伺服器說的亮
import { el, button } from '../../dom.js';
const COLORS = ['#ff4d6a', '#2f8cff', '#ffb52e', '#25b36b'];
export default { make(root, { send, feel }) {
  const title = el('h1'), grid = el('div', 'grid'); root.append(title, grid); let shape = '';
  return { update(d) {
    title.textContent = d.title || ''; const s = JSON.stringify(d.options);
    if (s !== shape) { shape = s; grid.dataset.n = d.options.length; grid.replaceChildren(...d.options.map((o, i) => { const b = button('', undefined, () => { send({ t: 'g', m: { k: 'pick', i } }); feel.tap(i * 2); }); b.style.background = o.color || COLORS[i % 4]; if (o.icon) b.append(el('i', '', o.icon)); if (o.label) b.append(el('b', '', o.label)); if (o.small) b.append(el('small', '', o.small)); return b; })); }
    [...grid.children].forEach((b, i) => { b.setAttribute('aria-pressed', d.picked === i); b.disabled = !!d.locked; });
  } };
} };
