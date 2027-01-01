// 對答案：把玩家打的字跟題目的參考答案對起來。不連網、不用等
// 依序看：1 一模一樣或是列在詞庫裡的講法 2 前面多講幾個字（紅色雨傘）3 同音打錯字（真珠奶茶、猫）4 差一點
import { pinyin } from 'pinyin-pro';
import { WORDS } from './words.mjs';
const HEAD = /^(我猜|我覺得|答案是|應該是|可能是|這是|那是|是不是|就是|是|畫|有)+/, COUNT = /^[一這那兩](個|隻|只|台|臺|輛|朵|顆|棵|條|支|枝|把|本|碗|杯|塊|片|件|雙|頂|架|艘|張|匹|頭|座|間|盞|根|副|串|份)/, TAIL = /(對不對|是不是|嗎|吧|啊|呢|喔|哦|耶|啦|呀|了)+$/;
const plain = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/臺/g, '台');
const cut = (s, r) => { const t = s.replace(r, ''); return t || s; };      // 整句都被拿掉就留著，例如答案就是「畫」
export const tidy = s => cut(cut(cut(plain(s), TAIL), HEAD), COUNT);
const len = s => [...s].length, READ = new Map();
// 一個字的所有讀音，多音字（車、覺、乾）才不會對不起來
const read = c => { let r = READ.get(c); if (!r) { const t = pinyin(c, { toneType: 'num', type: 'array', multiple: true, v: true }); r = { tone: new Set(t), bare: new Set(t.map(x => x.replace(/\d/g, ''))) }; if (READ.size < 9000) READ.set(c, r); } return r; };
const alike = (a, b, k) => { const x = [...a], y = [...b]; return x.length === y.length && x.every((c, i) => c === y[i] || [...read(c)[k]].some(v => read(y[i])[k].has(v))); };      // k：tone 連聲調都一樣，bare 不管聲調
const answers = q => (q.all ||= [q.w, ...q.same].map(plain));
const BANK = new Map(); for (const q of WORDS) for (const a of answers(q)) BANK.set(a, [...(BANK.get(a) || []), q]);

// 回傳 'ok' 對、'near' 差一點、'no' 不對
export function judge(q, text) {
  const raw = plain(text), g = tidy(text), A = answers(q); if (!g) return 'no';
  if (A.includes(raw) || A.includes(g)) return 'ok';
  if (BANK.has(g)) return A.some(a => len(a) > 1 && g.includes(a)) || (len(g) > 1 && A[0].includes(g)) ? 'near' : 'no';      // 是別題的答案，就不是這一題
  if (A.some(a => len(a) > 1 && g.endsWith(a) && len(g) - len(a) <= 3)) return 'ok';
  if (A.some(a => alike(a, g, 'tone'))) return 'ok';
  if (len(g) > 1 && A.some(a => alike(a, g, 'bare'))) return 'near';
  if (A.some(a => g.includes(a)) || (len(g) > 1 && A[0].includes(g))) return 'near';
  const a = [...A[0]], b = [...g]; return a.length > 2 && a.length === b.length && a.filter((c, i) => c !== b[i]).length === 1 ? 'near' : 'no';
}

// 「給我選」的四張：正確的加三個同類的。圖和講法不能跟正確的重複
export function cards(q, random) {
  const mix = L => { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const other = o => o !== q && o.icon !== q.icon && !answers(o).some(a => answers(q).includes(a)), same = mix(WORDS.filter(o => o.kind === q.kind && other(o))).sort((a, b) => Math.abs(a.lv - q.lv) - Math.abs(b.lv - q.lv));
  const out = []; for (const o of [...same, ...mix(WORDS.filter(other))]) if (out.length < 3 && !out.some(x => x === o || x.icon === o.icon)) out.push(o); return mix([q, ...out]);
}
const RUDE = /幹你|幹您|靠北|靠杯|靠腰|機掰|雞掰|媽的|他媽|操你|屌|雞雞|懶叫|北七|白痴|智障|去死|婊|fuck|shit|bitch/i;
export const shown = text => { const s = [...String(text ?? '').normalize('NFKC').replace(/[\p{C}\p{Z}]/gu, '')].slice(0, 8).join(''); return RUDE.test(s) ? '＊＊＊' : s; };      // 猜錯的字會上電視，太難聽的蓋掉
