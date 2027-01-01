// 木頭人的小道具與場上物件形狀，一個名字一個函式，交給 build() 建一次再 clone 共用
import { STAR, DROP } from '../../../src/mapkit.js';

// 罰站：頭頂藍白水桶
export function stand(k) {
  k.cyl(0, 1.95, 0, .42, .56, .62, '#3aa8ff', { c2: '#7cc8ff', p: 'band', s: .2, all: 1, fade: .1 });
  k.cyl(0, 2.5, 0, .48, .48, .06, '#d8f4ff');
  k.torus(0, 2.56, 0, .5, .05, '#ffffff', { up: 1, n: 20 });
}

// 慢動作：背上的蝸牛殼
export function slow(k) {
  k.ball(0, 1.05, -.72, [.42, .78, .78], '#e0964f', { c2: '#c9772f', p: 'wave', s: .5, all: 1 });
  for (const s of [-1, 1]) {
    for (const r of [.52, .28]) {
      k.torus(s * .36, 1.05, -.72, r, .07, '#9a5b2e', { up: 1, ry: Math.PI / 2, n: 22 });
    }
  }
}

// 頭暈：繞著頭頂轉的四顆星星
export function dizzy(k) {
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    k.at(Math.sin(a) * .85, 2.35, Math.cos(a) * .85, a, q => {
      q.sign(STAR(.27), .1, '#ffd633');
    });
  }
}

// 糖果：比頭還大的雙色漩渦棒棒糖，斜背在背後（-z）往上露出來，側面和正面都看得到
export function candy(k) {
  k.at(0, 1.32, -.76, .72, q => {
    q.cyl(0, -.74, 0, .08, .08, 1.44, '#fff8f0', { n: 10, r: .02, fade: 0 });
    q.at(0, .72, 0, 0, h => {
      h.ball(0, 0, 0, [.76, .76, .22], '#fff7fb', { n: 22, fade: .06 });
      h.torus(0, 0, 0, .74, .09, '#ff4d8d', { up: 1, n: 28, fade: .05 });
      const front = [];
      for (let i = 0; i <= 26; i++) {
        const u = i / 26;
        const a = u * Math.PI * 4.5;
        const r = .06 + u * .58;
        const z = .22 * Math.sqrt(Math.max(.18, 1 - (r / .76) * (r / .76)));
        front.push([Math.cos(a) * r, Math.sin(a) * r, z]);
      }
      const back = front.map(([x, y, z]) => [x, y, -z]);
      h.tube(front, .068, '#ff4d8d', { seg: 32, n: 8 });
      h.tube(back, .068, '#ff4d8d', { seg: 32, n: 8 });
    });
  }, 1, -.26, -.18);
}

// 葉子：頭頂一片大綠葉
export function leaf(k) {
  k.pipe([0, 1.92, -.06], [0, 2.2, -.34], .055, '#2b8a42');
  k.at(0, 2.26, .16, 0, q => {
    q.sign(DROP, .08, '#38cf60', { fade: .08 });
  }, .78, Math.PI / 2 - .24, -.16);
  k.pipe([.03, 2.22, -.32], [-.06, 2.4, .56], .04, '#a6f7a8');
}

// 地上的香蕉皮
export function peel(k) {
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + .4;
    k.at(0, .1, 0, a, q => {
      q.ball(0, 0, .45, [.17, .07, .5], '#ffd633', { n: 10 });
    });
  }
  k.cyl(0, .1, 0, .12, .07, .35, '#8a5a3c', { n: 8 });
}

// 空中飛行的香蕉
export function banana(k) {
  k.tube([[0, -.46, .16], [0, -.16, -.12], [0, .18, -.1], [0, .48, .18]], .16, '#ffd633', { seg: 14, n: 10 });
  k.ball(0, -.48, .17, .1, '#7a4b2a', { n: 8, fade: 0 });
  k.ball(0, .5, .19, .11, '#7a4b2a', { n: 8, fade: 0 });
}

// 道具箱：約 0.9 大、有星星、浮在跑道上慢慢轉
export function box(k) {
  k.slab(0, .45, 0, .9, .9, .9, '#ffb82e', { c2: '#ffd966', p: 'diag', s: .45, all: 1, r: .14, fade: .12 });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    k.at(Math.sin(a) * .46, 0, Math.cos(a) * .46, a, q => {
      q.sign(STAR(.28), .06, '#ffffff', { glow: .35 });
    });
  }
  k.at(0, .46, 0, 0, q => {
    q.sign(STAR(.26), .05, '#ffffff', { glow: .35 });
  }, 1, -Math.PI / 2, 0);
}

// 隊友加油時飛過去的亮球
export function orb(k) {
  k.ball(0, 0, 0, .38, '#fff275', { n: 14, fade: 0, glow: .85 });
  k.torus(0, 0, 0, .52, .07, '#ff9500', { up: 1, n: 20, glow: .6 });
}
