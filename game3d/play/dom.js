// 做畫面的小工具。名字只用 textContent 放進去，不會變成標籤
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export const button = (cls, text, act) => { const b = el('button', cls, text); b.type = 'button'; if (act) b.onclick = act; return b; };
export const face = n => { const i = el('img'); i.src = `/faces/${n}.webp`; i.alt = ''; return i; };

// 遊戲名稱。兩隻綁頭巾的拇指互瞪，電視大廳和手機加入畫面共用，要改名字改這裡和兩個網頁的 <title>
const thumb = (band, turn) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 88"><g transform="${turn ? 'matrix(-1 0 0 1 64 0)' : ''}" stroke="#1f2550" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M10 85V32a22 22 0 0 1 44 0v53z" fill="#ffd2a8"/><path d="M21 26v-2a11 11 0 0 1 22 0v2z" fill="#fff0e0" stroke-width="3.5"/><path d="M10 33h44v12H10z" fill="${band}"/><path d="M10 38 2 31m8 9-8 8" fill="none"/><g fill="#1f2550" stroke="none"><ellipse cx="32" cy="59" rx="4" ry="5.5"/><ellipse cx="47" cy="59" rx="4" ry="5.5"/></g><path d="M26 50l9 3m17-3-8 3" stroke-width="4"/><path d="M33 71q7 6 13 0" fill="none" stroke-width="4"/></g></svg>`);
export const logo = () => { const e = el('div', 'logo'), pic = (band, turn) => { const i = el('img'); i.src = thumb(band, turn); i.alt = ''; return i; }; e.append(pic('#ff4d6a'), el('b', '', '拇指'), el('b', '', '大亂鬥'), pic('#2f6df6', true), el('small', '', 'THUMB RUMBLE')); return e; };
export const icon = () => { const l = el('link'); l.rel = 'icon'; l.href = thumb('#ff4d6a'); document.head.append(l); };
