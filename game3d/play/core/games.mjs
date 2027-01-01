// 遊戲清單：games/ 底下每個有 rules.mjs 的資料夾就是一個遊戲。壞掉的跳過，不影響別的
import fs from 'node:fs';
import { SCENES } from './scenes.mjs';
const DIR = new URL('../games/', import.meta.url);

export function problem(g, folder) {
  if (!g || typeof g !== 'object') return '沒有 export default';
  if (g.id !== folder) return `id 要跟資料夾同名（${folder}）`;
  if (typeof g.name !== 'string' || !g.name) return '少了 name';
  if (!Object.hasOwn(SCENES, g.scene)) return `沒有「${g.scene}」這個場地`;
  if (!Number.isInteger(g.min) || g.min < 1) return 'min 要是 1 以上的整數';
  if (!Array.isArray(g.modes) || !g.modes.length || !g.modes.every(m => m === 'solo' || m === 'team')) return 'modes 只能放 solo、team';
  if (!(g.sec > 0)) return '少了 sec';
  if (!(g.demo > 0 && g.demo <= 40)) return 'demo 是示範幾秒，40 秒以內';
  if (g.try !== undefined && !(g.try > 0 && g.try <= 20)) return 'try 是試玩最多幾秒，20 秒以內';
  if (typeof g.create !== 'function') return '少了 create()';
  return '';
}
export const folders = () => fs.readdirSync(DIR, { withFileTypes: true }).filter(d => d.isDirectory() && fs.existsSync(new URL(d.name + '/rules.mjs', DIR))).map(d => d.name).sort();
export async function loadGames() {
  const out = [];
  for (const f of folders()) {
    try { const g = (await import(new URL(f + '/rules.mjs', DIR))).default, bad = problem(g, f); if (bad) throw new Error(bad); out.push(g); }
    catch (e) { console.error(`遊戲 ${f} 沒有載入：${e.message}`); }
  }
  return out;
}
