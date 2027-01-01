// 一關的結果：分數變成柱子，大家站在上面一起往上長，長最久的就是這關的贏家，最高的戴皇冠
import { el } from '../../dom.js';
import { slots, height, points, grown, leads } from '../../core/tower.mjs';
export default { make({ build, root, actors, cam, fx, sound }) {
  let rows = [], P = [], t = 0, beat = 0, done = false; sound.music('score');
  return {
    update(f) {
      if (P.length) return; rows = f.rows; const S = slots(rows), d = 2.6;
      P = rows.map((r, i) => { const m = build(k => k.slab(0, 1, 0, S[i].w, 1, d, '#ffffff', { side: r.color, r: .04, fade: .25 })), n = el('b', 'pts'); m.position.x = S[i].x; root.append(n); return { r, m, n, ...S[i], d, h: 0 }; });
    },
    frame(dt) {
      if (!P.length) return; t += dt; let up = false;
      for (const p of P) { const a = p.r.members.length && actors.at(p.r.members[0]), h = height(rows, p.r, t); p.h = a && Math.abs(a.y - h) < 1 ? a.y : h; p.m.scale.y = Math.max(.01, p.h); const s = points(rows, p.r, t), [x, y] = cam.screen(p.x, Math.max(.9, p.h - .7), p.d / 2); p.n.textContent = Math.round(s); p.n.style.translate = `calc(${x}px - 50%) calc(${y}px - 50%)`; if (s < p.r.total && s > p.r.total - p.r.gain) up = true; else if (s >= p.r.total && !p.ok) { p.ok = true; p.n.classList.add('ok'); if (t > 1) { sound.play('ding'); fx.burst({ x: p.x, y: p.h, z: 1 }, { n: 10, up: 4, speed: 3 }); } } }
      if (up && (beat -= dt) < 0) { beat = .08; sound.rise(Math.min(1, (t - .8) / 3)); }
      if (!done && grown(t)) { done = true; const top = new Set(leads(rows)); actors.crown(rows.filter(r => top.has(r.side)).flatMap(r => r.members)); sound.play('cheer'); cam.shake(.15); for (const p of P) if (top.has(p.r.side)) fx.burst({ x: p.x, y: p.h + 2, z: 0 }, { n: 50 }); }
    },
    close() {}      // 皇冠留著：領先的人下一關戴著玩
  };
} };
