// 怪物洞口：後面是一張大嘴巴山洞，中間一座圓台給怪物站，前面一排草地給人站。幫怪物取名字用
import { MAPS } from './maps.js';
const W = '#ffffff', YE = '#ffc62a', DARK = '#2a1c5e', { sin, cos, PI } = Math;
export const STAGE = [0, .9, -2.6];      // 圓台中間，怪物站這裡。電視演出也用這個
const shroom = (k, x, y, z, s, a, b) => k.at(x, y, z, 0, q => { q.cyl(0, -.1, 0, .42, .3, 1.5, '#fff3dc', { n: 12, r: .05 }); q.ball(0, 1.6, 0, [1.15, .8, 1.15], a, { n: 18, fade: .2 }); for (const [u, v, w, r] of [[0, 2.0, .85, .22], [-.65, 1.95, .6, .17], [.68, 2.05, .5, .19], [.1, 2.35, .2, .2]]) q.ball(u, v, w, r, b, { n: 9, fade: 0 }); }, s);
const gem = (k, x, y, z, s, c) => k.at(x, y, z, 0, q => { for (const [u, h, r, t] of [[0, 2.4, .5, 0], [-.55, 1.6, .36, .35], [.55, 1.8, .38, -.3]]) q.at(u, 0, 0, 0, e => e.cyl(0, 0, 0, r, .06, h, c, { n: 6, r: .02, fade: .25 }), 1, 0, t); }, s);
MAPS.den = { title: '', sub: '', badge: ['', ''], sky: { top: '#3a2fb8', mid: '#7a5cf5', low: '#ffb8dc', cloud: ['#c9b6ff', '#9a84f5'], stars: 140 }, hemi: ['#fff6ff', '#9f8cf0', 2.05], cam: [0, 7.6, 24], look: [0, 4.0, 0], fov: 34, size: 1.5, ui: '', names: [], team: [],
  build(k) {
    k.slab(0, 0, 2.2, 64, 2.4, 13, '#4fd39a', { side: '#2a8f74', c2: '#5fdda8', p: 'dots', s: 1.5, r: .25 });
    k.cyl(0, -.2, STAGE[2], 6.3, 6.1, 1.1, '#ffd23f', { side: '#f29b1d', c2: '#ffdc68', p: 'dots', s: 1.2, n: 60, r: .2 }); k.torus(0, .72, STAGE[2], 6.28, .2, W, { n: 60, m: 10 });
    for (let i = 0; i < 9; i++) { const a = PI * (.1 + i * .1); k.ball(cos(a) * 6.3, .35, STAGE[2] + sin(a) * 6.3, .26, ['#ff4d6a', '#3aa8ff', YE][i % 3], { n: 12, fade: 0 }); }
    // 大嘴巴山洞：嘴唇、牙齒、舌頭、兩顆眼睛
    k.at(0, -.6, -12, 0, q => q.cyl(0, 0, 0, 11.6, 11.6, .6, DARK, { n: 48, fade: 0 }), 1, PI / 2); k.slab(0, .1, -9.5, 13, 1.2, 6, '#ff6f9c', { r: .5, c2: '#ff85ac', p: 'dots', s: 1.1 });
    k.at(0, -.6, -10.6, 0, q => q.torus(0, 0, 0, 11.4, 2.35, '#8a5cf5', { up: 1, n: 60, m: 18 })); for (let i = 0; i < 9; i++) { const a = PI * (.14 + i * .09), r = 9.5; k.at(cos(a) * r, sin(a) * r - .6, -9.4, 0, q => q.cyl(0, 0, 0, .85, .1, 1.7, W, { n: 14, r: .06, fade: .05 }), 1, 0, a + PI / 2); }
    for (const s of [-1, 1]) { k.ball(s * 5.4, 12.3, -9.3, [1.9, 1.9, 1.3], '#7746e6', { n: 24, fade: 0 }); k.ball(s * 5.4, 12.4, -8.5, [1.5, 1.5, .9], W, { n: 24, fade: 0 }); k.ball(s * 5.0, 12.2, -7.75, [.72, .8, .4], '#241f3d', { n: 18, fade: 0 }); k.ball(s * 5.0 - .25, 12.6, -7.42, .22, W, { n: 8, fade: 0 }); }
    for (const s of [-1, 1]) { k.ball(s * 17, -1, -12, [8, 8.5, 5], '#5d3fd0', { n: 26, fade: .3 }); k.ball(s * 24.5, -1, -9, [7, 6, 4.5], '#7a5cf5', { n: 24, fade: .3 }); }
    shroom(k, -10.4, 0, -3.6, 1.7, '#ff5f95', W); shroom(k, -13.4, 0, -1.6, 1.15, '#3aa8ff', '#d9f0ff'); shroom(k, 13.6, 0, -2.2, 1.35, '#ffb21a', W); shroom(k, 17.4, 0, -4, 1.8, '#ff5f95', W); shroom(k, -18, 0, -4.4, 1.9, '#ffb21a', W);
    gem(k, 10.6, 0, -4, 1.35, '#5ce1e6'); gem(k, -15.8, 0, -2.6, .9, '#ff9de2'); gem(k, 15.6, 0, -.8, .75, '#9dffb0');
    for (const [x, z] of [[-15, 6.9], [15, 7]]) { k.ball(x, .2, z, [1, .7, .8], '#35b98a', { n: 12 }); k.ball(x + .9, .15, z + .3, [.7, .5, .6], '#5fdda8', { n: 12 }); }
  } };
