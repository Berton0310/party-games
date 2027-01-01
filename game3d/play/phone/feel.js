// 手感：震動加上小小的聲音。iPhone 的瀏覽器不能震動，所以聲音不能少
import { makeSynth } from '../synth.js';
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
export function makeFeel() {
  const S = makeSynth(.35);
  return {
    wake: S.wake,
    tap(k = 0) { S.wake(); buzz(10); S.tone(330 + k * 40, { to: 520 + k * 60, len: .05, type: 'triangle', vol: .35 }); },
    go() { buzz(30); S.tone(660, { len: .1, type: 'square', vol: .12 }); },
    stop() { buzz([70, 30, 70]); S.tone(180, { to: 90, len: .18, type: 'square', vol: .18 }); },
    bad() { buzz([180, 60, 180, 60, 260]); S.tone(300, { to: 70, len: .5, type: 'sawtooth', vol: .2 }); },
    win() { buzz([40, 40, 40, 40, 160]); [660, 880, 1320].forEach((f, i) => S.tone(f, { at: i * .09, len: .16, type: 'triangle', vol: .3 })); }
  };
}
