// 畫板：手指畫，筆畫分段送出去，電視即時畫出來
import { el, button } from '../../dom.js';
import { btn } from '../icons.js';
const INK = ['#2a2540', '#ff3f5e', '#ffb52e', '#25b36b', '#2f8cff', '#fffdf8'], NAMES = ['黑', '紅', '黃', '綠', '藍'], WIDTH = [14, 26, 60], W = 1200, H = 740;      // 跟 tv/board.js 一樣
export default { make(root, { send }) {
  const hold = el('div', 'hold'), cv = el('canvas'), tools = el('div', 'tools'), cx = cv.getContext('2d'), word = el('b', 'word'), turn = el('i', 'turn', '📱'); word.hidden = true; hold.append(cv); root.append(word, hold, turn, tools); let page;
  let col = 0, wid = 0, pid = null, lx = 0, ly = 0, buf = [], fresh = 0, hist = [], raf = 0;
  const seg = s => { cx.lineCap = cx.lineJoin = 'round'; cx.strokeStyle = INK[s.c]; cx.lineWidth = WIDTH[s.w] * cv.width / W; cx.beginPath(); cx.moveTo(s.a * cv.width / 1000, s.b * cv.height / 1000); cx.lineTo(s.x * cv.width / 1000, s.y * cv.height / 1000); cx.stroke(); };
  const paint = () => { cx.fillStyle = INK[5]; cx.fillRect(0, 0, cv.width, cv.height); hist.forEach(seg); }, wipe = () => { hist = []; paint(); };
  const fit = () => { const w = Math.min(hold.clientWidth, hold.clientHeight * W / H), d = Math.min(devicePixelRatio || 1, 2); if (!w) return; cv.style.width = w + 'px'; cv.style.height = w * H / W + 'px'; cv.width = w * d; cv.height = w * H / W * d; paint(); };
  const flush = () => { if (!buf.length) return; send({ t: 'd', s: fresh, c: col, w: wid, p: buf.splice(0, 400) }); fresh = 0; };
  const at = e => { const b = cv.getBoundingClientRect(), q = v => Math.round(Math.min(1000, Math.max(0, v))); return [q((e.clientX - b.left) / b.width * 1000), q((e.clientY - b.top) / b.height * 1000)]; };
  const line = (x, y) => { const s = { a: lx, b: ly, x, y, c: col, w: wid }; hist.push(s); seg(s); buf.push(x, y); lx = x; ly = y; };
  cv.onpointerdown = e => { if (pid !== null) return; flush(); pid = e.pointerId; try { cv.setPointerCapture(pid); } catch {} [lx, ly] = at(e); fresh = 1; line(lx, ly); };
  cv.onpointermove = e => { if (e.pointerId !== pid) return; const all = e.getCoalescedEvents?.() || []; for (const q of all.length ? all : [e]) { const [x, y] = at(q); if (Math.hypot(x - lx, y - ly) > 2) line(x, y); } };
  cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId === pid) { flush(); pid = null; } };

  const use = (c, w) => { flush(); col = c; wid = w; for (const b of tools.querySelectorAll('[data-c]')) b.setAttribute('aria-pressed', +b.dataset.c === c); };
  NAMES.forEach((n, i) => { const b = button('', undefined, () => use(i, 0)); b.dataset.c = i; b.style.background = INK[i]; b.setAttribute('aria-label', n); tools.append(b); });
  const rub = btn('w', 'erase', '橡皮擦', () => use(5, 2)); rub.dataset.c = 5; tools.append(rub, btn('w', 'trash', '清掉', () => { buf = []; wipe(); send({ t: 'clear' }); })); use(0, 0);
  (function loop() { flush(); raf = requestAnimationFrame(loop); })(); addEventListener('resize', fit); requestAnimationFrame(fit);
  return { update(d) { word.hidden = !d.word; word.textContent = d.word ? d.icon + ' ' + d.word : ''; if (d.page !== page) { if (page !== undefined) { buf = []; pid = null; wipe(); use(0, 0); } page = d.page; requestAnimationFrame(fit); } },
    ink(list) { hist = []; let x, y; for (const s of list) for (let i = 0; i < s.p.length; i += 2) { const [a, b] = s.s && !i ? [s.p[0], s.p[1]] : [x, y]; x = s.p[i]; y = s.p[i + 1]; hist.push({ a, b, x, y, c: s.c, w: s.w }); } paint(); }, close() { cancelAnimationFrame(raf); removeEventListener('resize', fit); } };
} };
