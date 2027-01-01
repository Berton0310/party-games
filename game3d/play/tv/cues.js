// 演出用的小工具。cues：幾秒時做什麼，每件事只做一次；path：幾秒時在哪裡，中間自動補
export function cues(list) { let i = 0; return t => { while (i < list.length && t >= list[i][0]) list[i++][1](); }; }
export const path = (...keys) => t => { let a = keys[0]; for (const b of keys) { if (t < b[0]) return a === b ? b[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); a = b; } return a[1]; };
