// 數數器：看到就點，整塊都是按鈕，不用低頭看。數字在手機上先加，再送給伺服器，不會因為網路慢漏算
import { el, button } from '../../dom.js';
import { btn, face } from '../icons.js';
export default { make(root, { send, feel }) {
  const more = button('more ib'), ani = el('i', 'ani'), num = el('b', 'n'), lab = el('b', 'lab'), row = el('div', 'row'), fin = el('div', 'fin ib'); let n = 0, page, step = '', touched = 0;
  const put = v => { n = Math.min(99, Math.max(0, v)); num.textContent = n; touched = performance.now(); send({ t: 'g', m: { k: 'set', v: n } }); };
  const less = btn('', 'minus', '少一隻', () => { feel.tap(0); put(n - 1); }), star = btn('star', 'star', '加倍', () => { feel.tap(5); send({ t: 'g', m: { k: 'star' } }); }), ok = btn('ok', 'check', '好了', () => { feel.win(); send({ t: 'g', m: { k: 'ok' } }); });
  more.onpointerdown = e => { e.preventDefault(); if (more.disabled) return; feel.tap(n % 6); put(n + 1); more.classList.add('dn'); }; more.onpointerup = more.onpointercancel = more.onpointerleave = () => more.classList.remove('dn'); more.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) put(n + 1); };
  more.append(ani, num, lab); row.append(less, star, ok); fin.append(...face('check', '好了')); root.append(more, row, fin);
  return { update(d) {
    if (d.page !== page || performance.now() - touched > 1500) { page = d.page; n = d.n; num.textContent = n; } if (d.step !== step) { if (d.step === 'run') feel.go(); step = d.step; }
    ani.textContent = d.icon; lab.textContent = d.step === 'ask' ? '數' + d.label : d.step === 'run' ? '看到就點' : '多一隻'; more.disabled = d.step === 'ask'; less.disabled = d.step === 'ask'; star.disabled = d.star === 'no' || d.step === 'ask'; star.setAttribute('aria-pressed', d.star === 'on'); ok.disabled = d.step !== 'fix'; root.classList.toggle('lock', !!d.ready);
  } };
} };
