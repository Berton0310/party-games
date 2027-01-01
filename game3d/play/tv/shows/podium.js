// 頒獎：打鼓、鏡頭推近空的台子、跳上來、噴彩帶。最後是冠軍
import { block } from '../../core/podium.mjs';
const MEDAL = { 1: '#ffc62a', 2: '#c9d4ee', 3: '#f0a468' };
export default { make({ actors, cam, fx, sound, hud }) {
  let rows = [], rain = 0, all = false; const wait = (place, sec) => { if (!place) return; const [x, y] = block(place); cam.shot([x * .8, y + 2.6, 13], [x, y + 1.2, 0], 2.2); sound.roll(sec); };
  return {
    update(f) { const first = !rows.length && !all; rows = f.rows; if (first) { all = true; if (f.shown === 1) { rain = 99; actors.crown(rows.filter(r => r.place === 1).flatMap(r => r.members)); } else wait(f.next, 2.6); } },
    event(e, f) {
      if (e.k !== 'reveal') return; const [x, y] = block(e.place), win = f.rows.filter(r => r.place === e.place); sound.play('whoosh');
      setTimeout(() => { fx.burst({ x, y: y + 1, z: 0 }, { n: e.place === 1 ? 160 : 45, speed: e.place === 1 ? 11 : 6, up: e.place === 1 ? 14 : 8 }); cam.shake(e.place === 1 ? .35 : .15); sound.play(e.place === 1 ? 'fanfare' : 'finish'); if (e.place !== 1) hud.slam(e.place, { color: MEDAL[e.place], hold: 1, cls: 'low' }); }, 650);
      if (e.place > 1) return setTimeout(() => wait(f.next, 1.1), 1500);
      setTimeout(() => { sound.play('cheer'); actors.crown(win.flatMap(r => r.members)); hud.slam(win.length > 2 ? '平手！' : win.map(r => r.name).join('＆'), { color: MEDAL[1], hold: 3.4, cls: 'low' }); rain = 12; }, 800); setTimeout(() => cam.back(1.6), 2400); setTimeout(() => sound.music('win'), 2700);
    },
    frame(dt) { if (rain > 0) { rain -= dt; if (Math.random() < dt * 22) fx.confetti(2); } },
    close() { rain = 0; }
  };
} };
