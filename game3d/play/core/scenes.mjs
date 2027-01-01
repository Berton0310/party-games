// 伺服器和電視共用：每個場地哪裡可以站、從哪裡出生。箱子也算地板，跳得上去就能站。back：鏡頭往後拉幾倍。size：角色多大，few：8 人以下時用的大小
export const CAST = { sword: '御劍少俠', valkyrie: '女武神', skater: '滑板女孩', idol: '偶像', courier: '外送員', vendor: '夜市老闆', batter: '棒球小子', boba: '珍奶人', ninja: '忍者', knight: '騎士', dino: '恐龍', lion: '舞獅',
  swift: '閃電兔', mango: '芒果冰', witch: '星星魔女', jelly: '水母妹', ahma: '菜市場阿嬤', cheer: '啦啦隊', opera: '歌仔戲小生', mask: '敷面膜姊姊', bear: '台灣黑熊', wildcat: '石虎', lava: '岩漿小子', robot: '發條機器人', goose: '騎鵝小農' };
const D = (x, z, r, y) => ({ x, z, r, y }), R = (x, z, w, d, y) => ({ x, z, w, d, y });
export const SCENES = {
  lobby: { name: '大廳', size: 1.5, back: 1.24, spawn: [1.6, 4.5, 8, 2.5], floors: [D(1.6, 0, 14, 0), D(1.6, -3.2, 10.3, 1.3), D(1.6, -5.2, 6.9, 2.6)] },
  doll: { name: '木頭人場地', size: 1.25, few: 1.6, back: 1.12, spawn: [-14, 0, 1.8, 4], floors: [R(-14, 0, 6.5, 12, 0), R(-4.2, 0, 12.8, 11, 0), R(7.2, 0, 9.9, 11, 0), R(15.4, 0, 6.8, 12.6, .5), D(15.6, 0, 2.5, 7)] },
  draw: { name: '你畫我猜舞台', size: 1.5, back: 1.14, draw: true, spawn: [0, 2.6, 10, 2], floors: [R(0, 0, 27, 13, 0), R(0, -4.2, 15, 3.4, 9), R(8.9, -2.8, 4.6, 3.2, 1), R(-8.9, -2.8, 4.6, 3.2, 1)] },
  farm: { name: '農場', size: .72, back: 1.12, spawn: [0, 4.6, 10, 1.6], floors: [R(0, 4, 34, 7, 0)] },
  den: { name: '怪物洞口', size: .72, back: 1.12, spawn: [0, 4.6, 10, 1.6], floors: [R(0, 4, 34, 7, 0)] },
  tower: { name: '長柱子', size: 1.5, back: 1, spawn: [0, 2, 10, 2], floors: [R(0, 0, 30, 14, 0)] },
  podium: { name: '頒獎台', size: 1.6, back: 1.12, spawn: [0, 4.5, 8, 1.5], floors: [D(0, 0, 14, 0), R(0, -.6, 4.8, 4.6, 3.6), R(-5.2, -.6, 4.8, 4.6, 2.4), R(5.2, -.6, 4.8, 4.6, 1.6)] }
};
export const heightAt = (sc, x, z) => { let h = -Infinity; for (const f of sc.floors) if (f.y > h && (f.r ? Math.hypot(x - f.x, z - f.z) <= f.r : Math.abs(x - f.x) <= f.w / 2 && Math.abs(z - f.z) <= f.d / 2)) h = f.y; return h; };
