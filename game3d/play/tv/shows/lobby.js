// 大廳：掃碼、跑來跑去、選玩法、選關卡、選邊站
import * as THREE from 'three';
import { el, face } from '../../dom.js';
import { TEAMS } from '../../core/teams.mjs';
import { box } from '../hud.js';
const TIERS = [[13.9, .02, 0], [10.2, 1.32, -3.2], [6.85, 2.62, -5.2]], MID = 1.6;
const half = (r, left) => { const s = new THREE.Shape(), a = left ? Math.PI / 2 : -Math.PI / 2; s.absarc(0, 0, r, a, a + Math.PI, false); return s; };
const tile = (c, ...faces) => { const t = box('tile', ...faces.map(face)); t.style.background = c; return t; };

export default { make({ build, root, hud, actors, cam, fx, sound, hello }) {
  const logo = box('logo', el('b', '', '團康'), el('b', '', '遊戲')), join = box('join'), menu = box('menu'), nums = TEAMS.map((t, i) => { const e = box('side-n ' + 'lr'[i]); e.style.background = t.color; return e; }); root.append(logo, join, menu, ...nums); menu.hidden = true;
  const floor = build(k => { for (const [r, y, z] of TIERS) { k.flat(half(r, true), MID, y, z, 0, 1, TEAMS[0].color); k.flat(half(r, false), MID, y, z, 0, 1, TEAMS[1].color); } }); floor.castShadow = false; floor.visible = false;
  let troupe = [], phase = '', shape = '', left = -1, n = []; sound.music('lobby');
  const h = hello(); if (h) join.append(h.qr, el('b', '', '掃我！'), el('small', '', h.url));
  const card = (pic, name, cls = '') => box('card ' + cls, pic, el('b', '', name));
  const pages = {
    mode: f => [card(box('pic', tile('#8b5cf6', 'boba'), tile('#1f9d55', 'dino'), tile('#d97a00', 'batter'), tile('#0f8fa3', 'ninja')), '各自', f.can[0] ? '' : 'no'), card(box('pic duo', tile(TEAMS[0].color, 'boba', 'batter'), tile(TEAMS[1].color, 'dino', 'ninja')), '分隊', f.can[1] ? '' : 'no')],
    pick: f => [...f.cards.map(c => { const i = el('img'); i.src = `/cover/${c.id}.webp`; i.alt = ''; const e = card(box('pic', i), c.name, c.ok ? (c.on ? 'on' : '') : 'no'); if (c.on) e.append(el('i', '', c.on)); if (!c.ok) e.append(el('i', '', c.min + '人')); return e; }), ...(f.one ? [] : [card(box('pic play', el('span', '', '▶')), '出發！', 'go')])]      // one：測試階段，挑一個就直接玩
  };
  // 卡片多到排不下時整排跟著移動，選到的那張一定看得到
  const slide = at => { const L = [...menu.children], c = L[at]; if (!c) return; const W = menu.clientWidth, pad = W * .04, a = L[0].offsetLeft, b = L.at(-1).offsetLeft + L.at(-1).offsetWidth, x = b - a <= W - pad * 2 ? 0 : Math.max(W - pad - b, Math.min(pad - a, W / 2 - c.offsetLeft - c.offsetWidth / 2)); for (const e of L) e.style.translate = x + 'px'; };
  return {
    update(f, people) {
      const lone = !people.length; root.classList.toggle('empty', lone); if (lone && !troupe.length) troupe = [['idol', -2.2, 1.3, 1.6], ['boba', 1.6, 2.6, -2.4], ['dino', 5.4, 1.3, 1.6]].map(([c, x, y, z]) => { const a = actors.extra(c); a.pose(x, y, z, 0, 5); return a; }); if (!lone && troupe.length) { for (const a of troupe) a.remove(); troupe = []; }
      const page = pages[f.phase], s = page ? JSON.stringify([f.phase, f.can, f.cards]) : ''; menu.hidden = !page; logo.hidden = join.hidden = f.phase === 'sides'; if (page && s !== shape) menu.replaceChildren(...page(f)); shape = s; if (page) { [...menu.children].forEach((c, i) => c.classList.toggle('at', i === f.cursor)); slide(f.cursor); }
      const pick = f.phase === 'sides'; floor.visible = pick; for (const e of nums) e.hidden = !pick;
      if (pick) { if (phase !== 'sides') { hud.slam('選邊站！', { color: '#ffc62a', hold: 1.4 }); sound.play('go'); } f.count.forEach((c, i) => { if (n[i] !== c) { nums[i].textContent = c; nums[i].classList.toggle('zero', !c); } }); n = f.count; if (f.left !== left && f.left <= 5 && f.left > 0) hud.slam(f.left, { hold: .6 }), sound.play('beep'); left = f.left; }
      if (phase && phase !== f.phase && f.phase !== 'lobby') cam.shake(.08); phase = f.phase;
    },
    event(e) { if (e.k === 'key') sound.play(e.v); },
    frame() {}, close() { for (const a of troupe) a.remove(); }
  };
} };
