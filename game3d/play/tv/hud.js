// 疊在 3D 上面的東西：大字、關卡名稱、倒數、暫停。每次只出現一兩個字，馬上收掉
import { el, face } from '../dom.js';
export const box = (cls, ...kids) => { const e = el('div', cls); e.append(...kids.filter(Boolean)); return e; };

export function makeHud(root, sound) {
  const words = box('words'), clock = box('clock'), cover = box('cover'), wipe = box('wipe'), mute = box('mute'), tag = box('tag'), cap = box('cap'); clock.hidden = cover.hidden = tag.hidden = cap.hidden = true; mute.textContent = '🔇 點一下開聲音'; root.append(words, cap, tag, clock, cover, mute, wipe); let sec = 0;
  const H = {
    // 一個大字打在畫面中間，hold 秒後收掉
    slam(text, { color = '#fff', hold = .7, cls = '' } = {}) { const w = el('b', 'slam ' + cls, text); w.style.setProperty('--c', color); words.replaceChildren(w); clearTimeout(words.t); if (hold) words.t = setTimeout(() => { w.classList.add('bye'); setTimeout(() => w.remove(), 200); }, hold * 1000); },
    hush() { clearTimeout(words.t); words.replaceChildren(); H.cap(''); },
    // 左上角一直掛著的牌子：示範、試玩。空的就收起來
    tag(text) { if (tag.textContent === text && !tag.hidden) return; tag.textContent = text; tag.hidden = !text; },
    // 教學用的一句話，六個字以內，停在畫面上方到換下一句
    cap(text, color = '#1f2550') { cap.hidden = !text; cap.textContent = text; cap.style.setProperty('--c', color); cap.style.animation = 'none'; void cap.offsetWidth; cap.style.animation = ''; },
    title(name, twice) { const t = box('title', el('b', '', name), twice && el('i', '', '×2')); words.replaceChildren(t); clearTimeout(words.t); words.t = setTimeout(() => { t.classList.add('bye'); setTimeout(() => t.remove(), 250); }, 1150); sound.play('title'); },
    // 剩 10 秒才出現
    clock(n) { const on = n > 0 && n <= 10; clock.hidden = !on; if (on && n !== sec) { clock.replaceChildren(el('b', '', n)); sound.play('tick'); } sec = n; },
    pause(why) { cover.hidden = !why; if (why) cover.textContent = why === 'leader' ? '暫停' : '等等大家'; },
    wipe() { wipe.classList.remove('go'); void wipe.offsetWidth; wipe.classList.add('go'); sound.play('whoosh'); },
    sound(on) { mute.hidden = on; },
    // 教學用的手機圖：tap(true) 手指一直點，tap(false) 手指抬起來
    pad(at, who) { const scr = box('scr', face(who)), p = box('pad ' + at, scr, box('finger')); root.append(p); return { tap(v) { p.classList.toggle('tap', v); }, color(c) { scr.style.background = c; }, mark(t) { p.dataset.mark = t; }, put(e) { scr.replaceChildren(e); }, remove() { p.remove(); } }; }
  };
  return H;
}
