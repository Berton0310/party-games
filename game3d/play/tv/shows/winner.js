// 這一關誰贏了：人還在場上，贏的人腳下升起金色柱子，鏡頭推近、彩帶、喊名字。每個遊戲共用，遊戲自己不用演
import { lift, side } from '../../core/winner.mjs';
const GOLD = '#ffc62a';
export default { make({ build, actors, cam, fx, sound, hud }) {
  let P = [], t = 0, cheer = false;
  return {
    start(f) {
      const won = f.won, team = won.length === 1, name = won.length > 2 ? '平手！' : won.map(r => r.name).join('＆'), color = team ? won[0].color : GOLD;
      P = won.flatMap(r => r.members).flatMap(no => { const a = actors.at(no); if (!a) return []; const m = build(k => { k.cyl(0, 0, 0, 1.15, 1.05, 1, GOLD, { c2: '#ffdb5c', p: 'band', s: .25, all: 1, fade: .2 }); }); m.position.set(a.x, a.y, a.z); return [{ m, base: a.y }]; });
      hud.hush(); hud.clock(0); sound.music(''); sound.play('fanfare'); hud.slam(name, { color, hold: 4.4, cls: 'low' }); sound.say(won.length > 2 ? '平手' : won.map(r => r.name).join('和') + '贏了');
      if (!P.length) return cam.back();
      const c = P[0].m.position.clone().set(0, 0, 0); for (const p of P) c.addScaledVector(p.m.position, 1 / P.length); const wide = Math.max(...P.map(p => p.m.position.distanceTo(c))); c.y += lift(9); const yaw = side(P.map(p => [p.m.position.x, p.m.position.z])), d = Math.min(24, 8 + wide * 1.9); cam.shot([c.x + Math.sin(yaw) * d, c.y + 1.8 + wide * .6, c.z + Math.cos(yaw) * d], [c.x, c.y + 1.4, c.z], 3.5);
    },
    frame(dt) {
      t += dt; for (const p of P) p.m.scale.y = Math.max(.01, lift(t)); if (Math.random() < dt * 22) fx.confetti(2);
      if (cheer || t < .6) return; cheer = true; sound.play('cheer'); for (const p of P.slice(0, 5)) fx.burst({ x: p.m.position.x, y: p.base + lift(9) + 1, z: p.m.position.z }, { n: P.length > 2 ? 30 : 80, speed: 8, up: 11 });
    }
  };
} };
