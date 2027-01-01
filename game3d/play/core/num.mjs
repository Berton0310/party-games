// 手機送來的數字：不是正常數字就當 0，再夾在範圍裡
export const num = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : 0);
