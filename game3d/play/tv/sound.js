// 電視的音效和音樂。音效一個名字一個函式，遊戲用 sound.play('caught') 就好
import { makeSynth, note } from '../synth.js';
const _ = null;
// 音樂：一格是半拍，_ 是休息。自己寫的短旋律，一直循環
const SONGS = {
  lobby: { bpm: 116, lead: [76, _, 79, _, 81, 79, 76, _, 74, _, 76, _, 72, _, _, _, 76, _, 79, _, 81, 79, 81, 84, 83, _, 79, _, 74, _, _, _], bass: [48, 55, 48, 55, 53, 57, 55, 50, 48, 55, 48, 55, 53, 57, 55, 55], swing: 1 },
  run: { bpm: 152, lead: [69, _, 72, _, 76, 76, 72, _, 71, _, 74, _, 71, 69, 68, _, 69, 72, 76, 72, 81, _, 76, _, 77, 76, 74, 72, 71, _, 76, _], bass: [45, 45, 52, 45, 40, 40, 52, 40, 45, 45, 52, 45, 41, 41, 40, 40] },
  think: { bpm: 104, lead: [72, _, _, 76, _, _, 74, _, 79, _, _, 76, _, _, _, _, 77, _, _, 74, _, _, 76, _, 72, _, _, 71, _, _, _, _], bass: [48, 55, 52, 55, 53, 57, 50, 55, 50, 57, 53, 57, 48, 55, 43, 55] },
  score: { bpm: 128, lead: [72, 76, 79, 76, 72, 76, 79, 76, 74, 77, 81, 77, 74, 77, 81, 77], bass: [48, 48, 50, 50, 48, 48, 55, 55] },
  win: { bpm: 132, lead: [79, _, 79, 79, 84, _, _, _, 83, _, 81, _, 79, _, _, _, 77, _, 77, 77, 81, _, _, _, 79, _, 77, _, 76, _, _, _], bass: [48, 55, 48, 55, 53, 57, 53, 57, 53, 57, 53, 57, 48, 55, 48, 55] }
};
export function makeSound() {
  const S = makeSynth(.5), { tone, noise } = S; let song = '', bus = null, step = 0, next = 0, rollOff = 0;
  const arp = (L, gap, o = {}) => L.forEach((n, i) => tone(note(n), { at: i * gap, len: .22, type: 'triangle', vol: .3, ...o }));
  const FX = {
    join: () => { tone(320, { to: 960, len: .16, vol: .35 }); tone(1320, { at: .13, len: .2, type: 'triangle', vol: .2 }); },
    pop: () => { tone(420, { to: 1100, len: .09, vol: .35 }); noise({ f: 2600, len: .08, vol: .15 }); },
    land: () => { tone(150, { to: 60, len: .12, vol: .3 }); noise({ f: 500, len: .08, vol: .12 }); },
    move: () => tone(620, { len: .06, type: 'square', vol: .12 }),
    ok: () => { tone(660, { len: .09, type: 'square', vol: .14 }); tone(990, { at: .07, len: .16, type: 'square', vol: .14 }); },
    no: () => { tone(200, { len: .1, type: 'square', vol: .12 }); tone(160, { at: .09, len: .14, type: 'square', vol: .12 }); },
    title: () => { noise({ f: 300, to: 5000, len: .35, vol: .3 }); arp([60, 64, 67, 72], .06, { type: 'sawtooth', vol: .13, len: .5 }); tone(65, { at: .24, len: .5, vol: .5 }); },
    whoosh: () => noise({ f: 400, to: 4000, len: .28, vol: .25 }),
    beep: () => { tone(523, { len: .18, type: 'square', vol: .2 }); tone(262, { len: .18, vol: .3 }); },
    go: () => { arp([72, 76, 79, 84], .03, { type: 'sawtooth', vol: .14, len: .45 }); noise({ f: 6000, len: .4, type: 'highpass', vol: .2 }); },
    tick: () => tone(1500, { len: .04, type: 'square', vol: .1 }),
    chant1: () => { tone(note(67), { len: .32, type: 'triangle', vol: .4 }); tone(note(55), { len: .3, vol: .3 }); },
    chant2: () => { tone(note(69), { len: .32, type: 'triangle', vol: .4 }); tone(note(57), { len: .3, vol: .3 }); },
    chant3: () => { tone(note(71), { len: .9, type: 'triangle', vol: .4, to: note(72) }); tone(note(59), { len: .8, vol: .3 }); },
    turn: () => [0, .17, .34].forEach((at, i) => { tone(note([76, 76, 81][i]), { at, len: .16, type: 'square', vol: .2 }); noise({ at, f: 900, len: .06, vol: .25 }); }),
    stop: () => { tone(900, { to: 70, len: .16, type: 'sawtooth', vol: .22 }); noise({ f: 3000, to: 300, len: .14, vol: .3 }); tone(58, { at: .1, len: .6, vol: .6 }); },
    heart: () => { tone(62, { len: .13, vol: .5 }); tone(55, { at: .17, len: .16, vol: .4 }); },
    caught: () => { tone(1200, { len: .07, type: 'square', vol: .22 }); tone(1200, { at: .1, len: .12, type: 'square', vol: .22 }); [66, 65, 64, 62].forEach((n, i) => tone(note(n), { at: .32 + i * .2, len: i === 3 ? .6 : .2, type: 'sawtooth', vol: .16, to: note(n - (i === 3 ? 3 : .4)) })); },
    slip: () => { tone(500, { to: 1900, len: .28, vol: .3 }); tone(140, { at: .34, to: 50, len: .2, vol: .5 }); noise({ at: .34, f: 700, len: .12, vol: .3 }); },
    splash: () => { noise({ f: 1400, to: 500, len: .35, vol: .3 }); tone(300, { to: 130, len: .1, vol: .3 }); },
    spin: () => [0, .12, .24, .36, .48].forEach((at, i) => tone(i % 2 ? 980 : 1240, { at, len: .13, vol: .2 })),
    shell: () => { tone(220, { to: 110, len: .3, type: 'triangle', vol: .4 }); tone(165, { at: .25, to: 82, len: .4, type: 'triangle', vol: .4 }); },
    finish: () => { arp([72, 76, 79, 84, 88], .07, { vol: .3 }); noise({ f: 5000, len: .5, type: 'highpass', vol: .12 }); },
    cheer: () => { noise({ f: 1300, q: .6, len: 1.8, vol: .22, attack: .25 }); noise({ f: 2400, q: .8, len: 1.5, vol: .12, attack: .15 }); for (let i = 0; i < 14; i++) noise({ at: Math.random() * 1.5, f: 1800 + Math.random() * 900, len: .03, vol: .2 }); },
    count: (n = 0) => { const f = note(64 + Math.min(24, [0, 2, 4, 5, 7, 9, 11][n % 7] + 12 * Math.floor(n / 7))); tone(f, { len: .16, type: 'square', vol: .16 }); tone(f * 2, { len: .22, type: 'triangle', vol: .22 }); },
    hoof: () => { noise({ f: 320, len: .05, vol: .16 }); tone(95, { to: 60, len: .05, vol: .16 }); },
    pig: () => { [0, .15].forEach(at => { tone(210, { at, to: 300, len: .1, type: 'sawtooth', vol: .16 }); noise({ at, f: 1100, len: .09, vol: .14 }); }); },
    sheep: () => { for (let i = 0; i < 7; i++) tone(i % 2 ? 410 : 470, { at: i * .07, len: .08, type: 'sawtooth', vol: .11 }); },
    cow: () => { tone(170, { to: 125, len: .85, type: 'sawtooth', vol: .2, attack: .12 }); tone(340, { to: 250, len: .8, type: 'triangle', vol: .12, attack: .12 }); },
    hen: () => { [0, .11, .22].forEach(at => tone(760, { at, to: 560, len: .06, type: 'square', vol: .12 })); tone(820, { at: .36, to: 1150, len: .2, type: 'square', vol: .13 }); },
    chomp: () => { noise({ f: 1500, to: 400, len: .1, vol: .6 }); tone(190, { to: 90, len: .1, type: 'square', vol: .3 }); noise({ at: .1, f: 900, len: .06, vol: .36 }); },
    burp: () => { for (let i = 0; i < 9; i++) tone(104 - i * 4 + (i % 2) * 22, { at: i * .05, len: .07, type: 'sawtooth', vol: .26 }); noise({ f: 340, to: 180, len: .45, vol: .18 }); },
    roar: () => { [0, .09, .18, .3, .42].forEach((at, i) => tone(165 - i * 18, { at, to: 62, len: .26, type: 'sawtooth', vol: .24 })); noise({ f: 420, to: 1700, len: .6, q: .7, vol: .26 }); },
    wail: () => { [0, .55, 1.1].forEach(at => { tone(520, { at, to: 840, len: .22, type: 'triangle', vol: .3 }); tone(840, { at: at + .2, to: 330, len: .34, type: 'triangle', vol: .3 }); }); },
    crash: () => { noise({ f: 2400, to: 220, len: .5, vol: .4 }); tone(120, { to: 38, len: .45, vol: .6 }); [0, .07, .15].forEach((at, i) => tone(900 - i * 210, { at, len: .06, type: 'square', vol: .12 })); },
    drum: () => { for (let i = 0; i < 9; i++) { noise({ at: i * .045, f: 420, q: .7, len: .06, vol: .26 + i * .05 }); tone(150, { at: i * .045, to: 90, len: .05, vol: .12 + i * .03 }); }; },
    hmm: () => { tone(300, { to: 190, len: .22, type: 'sawtooth', vol: .2 }); noise({ f: 900, to: 400, len: .18, vol: .14 }); },
    grab: () => { arp([76, 81, 85, 88, 93], .05, { vol: .3 }); noise({ f: 7000, len: .35, type: 'highpass', vol: .14 }); },
    angry: () => { [0, .16, .32].forEach((at, i) => tone(150 - i * 18, { at, to: 70, len: .2, type: 'sawtooth', vol: .26 })); noise({ f: 500, to: 2600, len: .5, vol: .2 }); },
    box: () => { noise({ f: 1800, len: .09, vol: .3 }); arp([67, 72, 76], .05, { type: 'square', vol: .13, len: .14 }); },
    dash: () => { tone(260, { to: 1400, len: .35, type: 'sawtooth', vol: .15 }); noise({ f: 700, to: 5200, len: .4, vol: .25 }); },
    leaf: () => { arp([79, 84, 91], .06, { vol: .2, len: .3 }); noise({ f: 5200, len: .25, vol: .1 }); },
    block: () => { tone(1500, { to: 2200, len: .1, vol: .25 }); noise({ f: 4200, to: 1500, len: .3, vol: .22 }); },
    throw: () => tone(380, { to: 1250, len: .5, vol: .26 }),
    call: () => { tone(740, { len: .1, type: 'square', vol: .2 }); tone(988, { at: .1, len: .24, type: 'square', vol: .2 }); },
    boost: () => arp([72, 77, 81], .06, { type: 'square', vol: .12, len: .2 }),
    ding: () => { tone(note(84), { len: .5, type: 'triangle', vol: .3 }); tone(note(91), { at: .04, len: .5, vol: .15 }); },
    bell: () => { tone(880, { len: .7, type: 'square', vol: .16 }); tone(1109, { at: .01, len: .7, type: 'square', vol: .12 }); },
    fanfare: () => { [[67, 0], [67, .14], [67, .28], [72, .42], [76, .7], [79, .98]].forEach(([n, at], i) => { const len = i > 2 ? .5 : .13; tone(note(n), { at, len, type: 'sawtooth', vol: .17 }); tone(note(n - 5), { at, len, type: 'triangle', vol: .2 }); }); tone(note(84), { at: 1.26, len: 1.3, type: 'sawtooth', vol: .16 }); tone(note(76), { at: 1.26, len: 1.3, type: 'triangle', vol: .2 }); noise({ at: 1.26, f: 6000, len: 1, type: 'highpass', vol: .18 }); }
  };
  // 旁白：用電腦內建的台灣國語唸出來。沒有這種語音就安靜，所以只看畫面也要懂
  const talk = window.speechSynthesis; let voice = null;
  const choose = () => { const L = talk.getVoices().filter(v => /^zh[-_]TW/i.test(v.lang)); voice = L.find(v => v.localService) || L[0] || null; }; if (talk) { choose(); talk.addEventListener?.('voiceschanged', choose); }
  // 提早一點把音符排好，畫面卡一下音樂也不會亂
  setInterval(() => {
    if (!song || !S.on) return; const G = SONGS[song], dt = 30 / G.bpm; if (next < S.now) next = S.now + .03;
    while (next < S.now + .22) {
      const at = next - S.now, l = G.lead[step % G.lead.length], b = step % 2 ? null : G.bass[(step / 2) % G.bass.length]; if (l) tone(note(l), { at, len: dt * 1.5, type: 'square', vol: .075, bus }); if (b) tone(note(b), { at, len: dt * 1.8, type: 'triangle', vol: .24, bus });
      if (step % 4 === 0) tone(110, { at, to: 45, len: .11, vol: .3, bus }); if (step % 4 === 2) noise({ at, f: 2200, len: .07, vol: .12, bus }); noise({ at, f: 8000, type: 'highpass', len: .025, vol: step % 2 ? .07 : .035, bus }); step++; next += dt;
    }
  }, 60);
  return {
    wake: S.wake, get on() { return S.on; },
    play(name, n) { FX[name]?.(n); }, names: Object.keys(FX),
    // 唸一句話，會打斷上一句；唸的時候音樂先小聲。pitch、rate：聲音高低、快慢，讓怪物有自己的聲音。hush：馬上閉嘴
    say(text, { pitch = 1, rate = .95 } = {}) { if (!talk || !voice || !S.on) return; talk.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; u.rate = rate; u.pitch = pitch; u.onstart = () => bus?.gain.setTargetAtTime(.28, S.now, .05); u.onend = u.onerror = () => bus?.gain.setTargetAtTime(.9, S.now, .2); talk.speak(u); },
    hush() { talk?.cancel(); },
    rise(k) { tone(note(60 + k * 24), { len: .07, type: 'square', vol: .08 }); },      // 柱子往上長，k 0～1
    roll(sec) { const n = sec * 22 | 0; for (let i = 0; i < n; i++) noise({ at: i / 22, f: 260, q: .8, len: .05, vol: .1 + .22 * i / n }); rollOff = sec; },
    // 換音樂；空的就是馬上停，木頭人紅燈靠這個
    music(name) { if (name === song && name !== 'run') return; S.fade(bus, .05); bus = null; song = name || ''; step = 0; next = 0; if (song && S.on) bus = S.bus(.9); },
    frame() { if (song && S.on && !bus) bus = S.bus(.9); }
  };
}
