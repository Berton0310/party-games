// 猜答案：打字送出，或按「給我選」從四張選一張。對不對由伺服器說
import { el, button } from '../../dom.js';
import { btn, face } from '../icons.js';
const COLORS = ['#ff4d6a', '#2f8cff', '#ffb52e', '#25b36b'];
export default { make(root, { send, feel }) {
  const form = el('form'), box = el('input'), go = btn('go', 'send', '猜'), note = el('b', 'note'), help = btn('help', 'cards', '給我選', () => { feel.tap(3); box.blur(); send({ t: 'g', m: { k: 'cards' } }); }), grid = el('div', 'grid'), done = el('div', 'done ib'); done.append(...face('check', '猜對了'));
  go.type = 'submit'; box.maxLength = 12; box.autocomplete = 'off'; box.enterKeyHint = 'send'; box.setAttribute('aria-label', '答案'); note.setAttribute('role', 'status'); form.append(box, go); root.append(form, note, grid, help, done);
  let n = -1, page, was = false, shape = '';
  form.onsubmit = e => { e.preventDefault(); const v = box.value.trim(); if (!v) return box.focus(); send({ t: 'g', m: { k: 'say', v } }); feel.tap(2); box.value = ''; box.focus(); };
  return { update(d) {
    if (d.page !== page) { page = d.page; n = d.n; was = false; box.value = ''; note.textContent = ''; }
    if (d.n !== n) { n = d.n; const near = d.last === 'near'; note.textContent = near ? '差一點！' : '✕'; note.className = 'note ' + d.last; note.style.animation = 'none'; void note.offsetWidth; note.style.animation = ''; if (near) feel.go(); else feel.stop(); clearTimeout(note.t); note.t = setTimeout(() => { note.textContent = ''; }, near ? 2500 : 1200); }
    if (d.ok && !was) { box.blur(); feel.win(); } was = d.ok; root.classList.toggle('won', d.ok);
    const s = JSON.stringify(d.cards); if (s !== shape) { shape = s; grid.replaceChildren(...(d.cards || []).map((o, i) => { const b = button('', undefined, () => { send({ t: 'g', m: { k: 'pick', i } }); feel.tap(i * 2); }); b.style.background = COLORS[i]; b.append(el('i', '', o.icon), el('b', '', o.label)); return b; })); }
    grid.hidden = !d.cards; help.hidden = !d.can || !!d.cards; grid.dataset.wait = d.wait || ''; [...grid.children].forEach((b, i) => { b.classList.toggle('x', d.out.includes(i)); b.disabled = d.wait > 0 || d.out.includes(i); });
  } };
} };
