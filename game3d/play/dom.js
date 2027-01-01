// 做畫面的小工具。名字只用 textContent 放進去，不會變成標籤
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export const button = (cls, text, act) => { const b = el('button', cls, text); b.type = 'button'; if (act) b.onclick = act; return b; };
export const face = n => { const i = el('img'); i.src = `/faces/${n}.webp`; i.alt = ''; return i; };
