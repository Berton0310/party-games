// 名次：這個遊戲每一邊第幾名、拿到多少。柱子從最後一名開始升，第一名最後升上來、戴皇冠
import { el } from '../../dom.js';
import { box } from '../hud.js';
import { slots } from '../../core/tower.mjs';
import { full, height } from '../../core/rank.mjs';
const MEDAL = { 1: '#ffc62a', 2: '#dfe7f7', 3: '#f0a468' }, D = 2.6;
export default { make({ build, root, actors, cam, fx, sound, hud }) {
  let rows = [], P = [], t = 0, end = false; sound.music('score');
  return {
    update(f) {
      if (P.length) return; rows = f.rows; hud.slam('名次', { hold: 1, cls: 'mid' }); const S = slots(rows);
      P = rows.map((r, i) => {
        const m = build(k => k.slab(0, 1, 0, S[i].w, 1, D, '#ffffff', { side: r.color, r: .04, fade: .25 })), n = box('spot' + (rows.length > 6 ? ' slim' : ''), rows.length > 1 && el('b', '', r.place), el('span', '', r.text)); m.position.x = S[i].x; m.scale.y = .01; n.style.setProperty('--c', MEDAL[r.place] || '#fff'); n.hidden = true; root.append(n); return { r, m, n, x: S[i].x };
      });
    },
    frame(dt) {
      if (!P.length) return; t += dt;
      for (const p of P) {
        const a = p.r.members.length && actors.at(p.r.members[0]), y = p.y = a ? a.y : height(rows, p.r, t); if (t < .3) continue; p.m.scale.y = Math.max(.01, y);      // 跟著人的腳走，電腦慢也不會踩空。剛換場時人還沒站好，先等一下
        if (y < .1) continue;
        if (p.n.hidden) { p.n.hidden = false; const k = full(rows, p.r) / 6.7; sound.rise(k); sound.play('ding'); fx.burst({ x: p.x, y: 1, z: 1.4 }, { n: 14, up: 5, speed: 3 }); }
        const [sx, sy] = cam.screen(p.x, Math.max(.3, y - .25), D / 2); p.n.style.translate = `calc(${sx}px - 50%) ${sy}px`;
      }
      const top = P.filter(p => p.r.place === 1); if (end || t < .3 || top.some(p => p.y < full(rows, p.r) - .05)) return; end = true;
      actors.crown(top.flatMap(p => p.r.members)); sound.play('cheer'); cam.shake(.15); for (const p of top.slice(0, 4)) fx.burst({ x: p.x, y: full(rows, p.r) + 2, z: 0 }, { n: 60 });
    },
    close() { actors.crown([]); }      // 每個遊戲自己算，皇冠不帶到下一個遊戲
  };
} };
