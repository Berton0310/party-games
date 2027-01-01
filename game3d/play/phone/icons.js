// 手機按鈕的圖示。每顆按鈕都是大圖示在上、字在下：face('play', '玩')。新圖示加在這裡，24×24，線條用 currentColor
import { el, button } from '../dom.js';
const F = d => `<path d="${d}" fill="currentColor" stroke-width="1.6"/>`, L = d => `<path d="${d}" fill="none"/>`, B = (...r) => r.map(([x, y, w, h, q]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="currentColor" stroke="none"/>`).join('');
const ICONS = {
  play: F('M7 4.5v15L19.5 12z'), left: L('M15 4.5 7.5 12l7.5 7.5'), right: L('M9 4.5l7.5 7.5L9 19.5'), check: L('M4.5 12.8l5 5L19.5 7'), cross: L('M6 6l12 12M18 6 6 18'), back: L('M9 5 4 10l5 5M4.5 10H15a5 5 0 0 1 0 10h-4'),
  pause: B([5.5, 4, 5, 16, 1.6], [13.5, 4, 5, 16, 1.6]), skip: F('M4.5 5v14l9.5-7z') + B([16, 4, 3.6, 16, 1.5]), exit: L('M11 4H5v16h6M15 8l4 4-4 4M19 12h-9'), again: L('M20 12a8 8 0 1 1-2.4-5.7M20 3v4.6h-4.6'),
  jump: L('M12 15.5V4M6.5 9 12 3.5 17.5 9M5 20.5h14'), swap: L('M3.5 12A8.5 8.5 0 0 1 18 6M20.5 12A8.5 8.5 0 0 1 6 18M18.5 2.5V6.5h-4M5.5 21.5v-4h4') + '<circle cx="12" cy="10" r="2.4" fill="currentColor" stroke="none"/><path d="M7.9 16a4.2 4.2 0 0 1 8.2 0z" fill="currentColor" stroke="none"/>',
  send: F('M3 11 21 3l-6 18-3.6-7.4z'), cards: B([3.5, 3.5, 7.6, 7.6, 2], [12.9, 3.5, 7.6, 7.6, 2], [3.5, 12.9, 7.6, 7.6, 2], [12.9, 12.9, 7.6, 7.6, 2]), erase: L('M9 20h11M5 14.2l8.2-8.6a2 2 0 0 1 2.9 0l2.9 2.9a2 2 0 0 1 0 2.9L11.6 20H9.4L5 16.2a1.5 1.5 0 0 1 0-2z') + F('M9.3 9.8 14.8 15l3.6-3.8a2 2 0 0 0 0-2.7L15.6 5.7a2 2 0 0 0-2.4 0z'), trash: L('M4 7h16M9 7V4h6v3M6.3 7l1.1 13h9.2l1.1-13M10.2 11v5.2M13.8 11v5.2'),
  tap: F('M9.2 12.5V6.8a1.7 1.7 0 0 1 3.4 0v4.7l5 1a2.3 2.3 0 0 1 1.8 2.6l-.7 4a2.4 2.4 0 0 1-2.4 2h-4a3 3 0 0 1-2.3-1.1L6 16.2a1.5 1.5 0 0 1 2.2-2z') + L('M6.3 9.2a5 5 0 1 1 9.2 0'),
  hand: B([6.3, 5.5, 2.7, 10, 1.35], [9.4, 3, 2.7, 11, 1.35], [12.5, 3.4, 2.7, 11, 1.35], [15.6, 5.8, 2.7, 10, 1.35], [6.3, 11, 12, 10.5, 4.8]) + '<path d="M8 17.5 4.5 13.2" fill="none" stroke-width="2.8"/>',
  bolt: F('M13.5 2.5 5 13.5h5.8L9.5 21.5 19 10h-6z'), horn: F('M3.5 9.5v5h3.5l7.5 4.5V5L7 9.5z') + L('M17.8 8.5a5 5 0 0 1 0 7'), candy: '<circle cx="12" cy="12" r="4.6" fill="currentColor" stroke-width="1.2"/>' + F('M8 8.6 2.8 6.4l.6 4.2L2.8 17.6 8 15.4zM16 8.6l5.2-2.2-.6 4.2.6 7L16 15.4z'), plus: L('M12 4.5v15M4.5 12h15'), minus: L('M4.5 12h15'), star: F('M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z')
};
export const pic = name => { const e = el('i', 'ico'); e.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`; return e; };
export const face = (name, label) => [pic(name), el('b', 'lab', label)];
export const btn = (cls, name, label, act) => { const b = button('ib ' + cls, undefined, act); b.append(...face(name, label)); return b; };
