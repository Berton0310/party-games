// 農場：三層跑道，前面站人。動物從左右兩邊跑過去
import { ARROW } from './mapkit.js'; import { MAPS } from './maps.js';
const W = '#ffffff', YE = '#ffc62a', { sin, cos } = Math;
export const LANE = [[2.2, -1.6], [4.4, -4.7], [6.6, -7.8]];      // 每條跑道的高度和前後位置，電視演出也用這個
MAPS.farm = { title: '', sub: '', badge: ['', ''], sky: { top: '#2aa9f2', mid: '#6ad3fb', low: '#fff3c9', cloud: [W, '#d9f3ff'] }, hemi: ['#fffbe8', '#a6b8e8', 2.0], cam: [0, 7.6, 24], look: [0, 4.0, 0], fov: 34, size: 1.5, ui: '', names: [], team: [],
  build(k) {
    k.slab(0, 0, 4.1, 60, 2.4, 8.4, '#7ddc62', { side: '#b0793f', c2: '#8be470', p: 'dots', s: 1.5, r: .25 });
    LANE.forEach(([y, z], i) => { k.slab(0, y, z, 60, 2.4, 3.1, '#f4c77a', { side: ['#ff8fb4', '#5cc8f2', '#a98bff'][i], c2: '#eebb68', p: 'dots', s: .9, r: .16, fade: .1 }); for (let x = -27; x <= 27; x += 3) { k.cyl(x, y - .1, z + 1.4, .13, .11, .6, W, { n: 8, r: .03, fade: 0 }); } k.slab(0, y + .42, z + 1.4, 60, .14, .12, W, { r: .05, fade: 0 }); });
    const [Y, Z] = [7.2, -15]; k.slab(0, Y, Z - 2, 90, 3, 14, '#63cf54', { side: '#3fa846', c2: '#70d85f', p: 'dots', s: 2, r: .4 });
    // 穀倉、筒倉、風車、乾草、樹
    k.at(-9.5, Y, Z - 1, .18, q => { q.slab(0, 4.6, 0, 7, 4.7, 5, '#f0485c', { r: .12, c2: '#e13c51', p: 'plank', s: .8, all: 1, fade: .1 }); for (const s of [-1, 1]) q.slab(s * 2.05, 6.55, 0, 5.1, .4, 5.8, '#8d5cf0', { rz: -s * .78, r: .12, fade: 0 }); q.ball(0, 4.9, 0, [2.6, 2.1, 2.3], '#f0485c', { n: 14 }); q.slab(0, 3.1, 2.55, 2.9, 3.1, .25, W, { r: .08, fade: 0 }); q.slab(0, 2.9, 2.64, 2.4, 2.8, .25, '#7a3040', { r: .06, fade: 0 }); q.slab(0, 5.3, 2.5, 1.3, 1.2, .3, W, { r: .1, fade: 0 }); q.slab(0, 5.16, 2.6, .95, .9, .3, '#7a3040', { r: .08, fade: 0 }); });
    k.cyl(-4.3, Y, Z - 1.6, 1.25, 1.25, 5.2, '#e8eefc', { c2: '#cfd9f2', p: 'band', s: .7, all: 1, fade: 0 }); k.ball(-4.3, Y + 5.2, Z - 1.6, [1.3, 1.1, 1.3], '#8d5cf0', { n: 18 });
    k.at(10.5, Y, Z - 1, -.2, q => { q.cyl(0, 0, 0, 1.9, 1.2, 6, '#fff1d8', { c2: '#ffe3b4', p: 'band', s: .8, all: 1, fade: .08 }); q.cyl(0, 5.9, 0, 1.5, .2, 1.7, '#ff8a3d', { r: .05 }); q.at(0, 5.3, 1.5, 0, e => { e.ball(0, 0, .1, .38, YE, { n: 12 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5; e.at(cos(a) * 1.85, sin(a) * 1.85, 0, 0, f => f.slab(0, .45, 0, 2.9, .9, .14, W, { r: .06, fade: 0 }), 1, 0, a); } }); });
    for (const [x, z] of [[4.6, 0], [6.4, .4], [5.5, -.1]]) k.at(x, Y + (x === 5.5 ? 2.35 : .85), Z + 1.6 + z, .1, q => { const g = .85; q.cyl(0, 0, -.8, g, g, 1.6, YE, { c2: '#ffd75c', p: 'band', s: .3, all: 1, fade: 0, r: .1 }); }, 1, Math.PI / 2 * 0);
    for (const [x, z, s, a] of [[-17, -2, 2.1, 0], [-21, .5, 1.7, 1], [17, -2.5, 2.2, 1], [21.5, 0, 1.7, 0], [1.2, -3, 1.6, 0]]) k.tree(x, Y, Z + z, s, a ? ['#3fb548', '#67cf52'] : ['#ff9cc8', '#ffb9d8']);
    for (const [x, z] of [[-13.5, 6.6], [13.5, 6.8]]) { k.ball(x, .2, z, [1, .7, .8], '#4dbb4a', { n: 12 }); k.ball(x + .9, .15, z + .3, [.7, .5, .6], '#67cf52', { n: 12 }); for (let i = 0; i < 3; i++) k.ball(x - .5 + i * .6, .85 - .1 * i, z + .5, .17, ['#ff6fa0', YE, W][i], { n: 8 }); }
  } };
