// 什麼都不用按：抬頭看電視。遊戲要給「只有這個人能看」的東西時放 big，例如題目
import { el } from '../../dom.js';
import { btn } from '../icons.js';
export default { make(root, { key, feel }) {
  const tv = el('div', 'tv'), big = el('b'), small = el('small'), again = btn('big', 'again', '再玩', () => { feel.win(); key('ok'); }); root.append(tv, big, small, again);
  return { update(d) { big.textContent = d.big || ''; small.textContent = d.small || ''; tv.hidden = !!d.big || !!d.again; again.hidden = !d.again; } };
} };
