// 手機是遙控器：只有按鈕、顏色和手感。遊戲畫面、說明、名次全部在電視上。每種按法一個檔，在 panels/
import panels from 'all:panels';
import { el, button, logo, icon } from '../dom.js';
import { btn } from './icons.js';
import { makeFeel } from './feel.js';
const $ = s => document.querySelector(s), feel = makeFeel();
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let id = store.get('pid'); if (!/^[a-z0-9]{12,40}$/.test(id || '')) { id = Array.from(crypto.getRandomValues(new Uint8Array(20)), b => (b % 36).toString(36)).join(''); store.set('pid', id); }

let ws, want = false, rtt = 0, now = '', panel = null, name = store.get('name') || '', kid = store.get('kid') === '1';
const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }, key = k => send({ t: 'key', k });

// 加入：一顆大按鈕，名字不打也可以。角色進去之後看著電視換。小朋友：勾了會簡單一點，只有自己的手機知道
const field = el('input'), err = el('div', 'err'), enter = btn('big', 'play', '玩', () => { name = field.value; store.set('name', name); err.textContent = ''; want = true; feel.wake(); feel.tap(); send({ t: 'join', id, name, kid }); }), small = btn('kid', 'kid', '小朋友', () => { kid = !kid; store.set('kid', kid ? '1' : ''); small.setAttribute('aria-pressed', kid); feel.wake(); feel.tap(kid ? 4 : 0); });
field.maxLength = 6; field.placeholder = '名字'; field.value = name; field.autocomplete = 'off'; field.setAttribute('aria-label', '名字，不打也可以'); err.setAttribute('role', 'status'); small.setAttribute('aria-pressed', kid); icon(); $('#in').append(logo(), field, enter, small, err);

// 房主才有：暫停、跳過、離開
const box = el('div', 'box'), dots = button('dots', '⋯', () => { box.hidden = !box.hidden; }); dots.setAttribute('aria-label', '房主選單'); box.hidden = true;
for (const [i, t, k] of [['pause', '暫停', 'pause'], ['skip', '跳過', 'skip'], ['exit', '離開', 'home']]) box.append(btn('', i, t, () => { box.hidden = true; feel.tap(); key(k); })); $('#menu').append(dots, box);
const resume = btn('big', 'play', '繼續', () => { feel.tap(); key('pause'); }); $('#paused').append(resume);

function show(d) {
  const n = Object.hasOwn(panels, d.panel) ? d.panel : 'info'; document.body.style.background = d.color || '';
  if (n !== now) { close(); now = n; const root = el('div', 'panel ' + n); $('#panel').append(root); panel = panels[n].make(root, { send, key, feel }); }
  panel.update(d); $('#menu').hidden = !d.menu || !!d.paused; document.body.classList.toggle('boss', !!d.menu); if (!d.menu) box.hidden = true; $('#paused').hidden = !(d.paused === 'leader' && d.leader);
}
function close() { panel?.close?.(); panel = null; now = ''; $('#panel').replaceChildren(); }
const leave = text => { want = false; close(); $('#menu').hidden = $('#paused').hidden = true; document.body.style.background = ''; $('#in').hidden = false; err.textContent = text; };
const on = { you(m) { $('#in').hidden = true; show(m); }, ink(m) { panel?.ink?.(m.list); }, full() { leave('人數滿了'); }, bye() { leave('你被移出去了'); }, p(m) { rtt = performance.now() - m.n; } };
(function open() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onopen = () => { $('#net').hidden = true; if (want) send({ t: 'join', id, name, kid }); };
  ws.onmessage = e => { const m = JSON.parse(e.data); on[m.t]?.(m); };
  ws.onclose = () => { $('#net').hidden = false; setTimeout(open, 800); };
})();
setInterval(() => { if (panel) send({ t: 'p', n: performance.now(), r: rtt }); }, 1000);
document.addEventListener('contextmenu', e => e.preventDefault());
// 玩到一半不要讓手機自己關螢幕（有些瀏覽器不支援，就算了）
document.addEventListener('pointerdown', () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); }, { once: true });
