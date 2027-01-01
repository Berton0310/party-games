// 你畫我猜的電視畫面
// 畫的人上台，一支大鉛筆跟著手指在畫布上跑。大家猜的字從胸前冒出來，猜對只寫「猜對了」，不會被別人偷看。最後把大家的畫掛出來
import { el } from '../../dom.js';
import { cues } from '../../tv/cues.js';
import { replay } from './doodles.mjs';
const GOOD = '#25b36b', NEAR = '#ffb52e', BAD = '#dc3b3b', EASEL = [-8.9, 1, -2.4];
const pencil = k => { k.pipe([0, 0, 0], [.2, .38, .3], .06, '#2a2540'); k.pipe([.16, .3, .24], [.38, .72, .57], .2, '#ffe0b0'); k.pipe([.38, .72, .57], [1.25, 2.38, 1.88], .24, '#ffc62a', { c2: '#ffdc68' }); k.pipe([1.25, 2.38, 1.88], [1.36, 2.58, 2.04], .26, '#dfe6fa'); k.pipe([1.36, 2.58, 2.04], [1.52, 2.88, 2.28], .24, '#ff6f9c'); };
const scribble = k => { for (let i = 0; i < 3; i++) k.torus((i - 1) * .22, 1.5 + (i % 2) * .2, 0, .34 + i * .05, .05, '#2a2540', { up: 1, ry: i, n: 18 }); };      // 沒人猜對：頭上一團打結的線

export default { make({ build, root, hud, actors, cam, fx, sound, board, flow }) {
  const bar = el('div', 'tiles'), kind = el('i'), row = el('div'), fuse = el('div', 'fuse'), pen = build(pencil), knot = build(scribble), says = new Map(), wall = []; pen.visible = knot.visible = false; fuse.append(el('b')); bar.append(fuse, kind, row); bar.hidden = true; root.append(bar); cam.home([0, 8.4, 27.4], [0, 4.7, 0]); pen.scale.setScalar(.72);
  let step = '', shape = '', px = 0, py = 0, rest = 9, last = [0, 0], late = [];
  const after = (sec, f) => late.push([performance.now() / 1000 + sec, f]), at = no => { const p = actors.at(no); return p && { x: p.x, y: p.y + 2, z: p.z }; };
  function say(no, text, cls = '', hold = 2.2) { says.get(no)?.e.remove(); const e = el('b', 'bub ' + cls, text); e.style.setProperty('--c', actors.color(no)); root.append(e); says.set(no, { e, left: hold }); }
  function tiles(list, k = '') {
    const s = JSON.stringify([list, k]); if (s === shape) return; const was = shape; shape = s; if (kind.textContent !== k) { kind.textContent = k; if (k) sound.play('ding'); } kind.hidden = !k;
    const old = [...row.children].map(x => x.textContent); row.replaceChildren(...list.map((c, i) => { const b = el('b', c ? 'on' : '', c); if (c && old[i] !== c) b.classList.add('new'); return b; })); if (was && list.some(Boolean)) sound.play('ding'); bar.hidden = false;
  }
  function right(no, place) { say(no, '猜對了！', 'ok', 3); const p = at(no); if (p) fx.burst(p, { n: place === 1 ? 90 : 40, up: 10, speed: 6 }); sound.play('finish'); if (place === 1) { sound.play('cheer'); cam.shake(.15); } }
  const clear = () => { for (const s of says.values()) s.e.remove(); says.clear(); };

  function enter(v) {
    if (v.step === 'pick') { clear(); bar.hidden = true; shape = ''; actors.quiet(); pen.visible = false; sound.music(''); cam.shot([-5.4, 5.6, 14.5], [-7.2, 2.9, -2], 3.5); hud.slam(actors.name(v.drawer) + ' 畫！', { color: actors.color(v.drawer) || '#fff', hold: 1.6, cls: 'low' }); sound.play('title'); }
    else if (v.step === 'draw') { cam.back(4); sound.music('think'); sound.play('go'); }
    else if (v.step === 'show') {      // 先看畫和答案，再看大家
      sound.music(''); pen.visible = false; clear(); bar.hidden = true; const gain = v.gain.filter(g => g[1]), some = gain.length; snap(v); cam.shot([0, 8, 13], [0, 5.5, -3.8], 5); hud.slam(v.answer, { color: '#ffc62a', hold: 2.2, cls: 'low' }); sound.play('bell');
      after(2.3, () => { cam.back(5); for (const [no, n] of gain) actors.note(no, '+' + n); if (some) sound.play('fanfare'); else { knot.visible = true; const k = knot.clone(); knot.visible = false; k.userData.spin = 1; actors.prop(v.drawer, k); sound.play('spin'); after(.25, () => sound.play('slip')); } });
      if (some >= v.gain.length && v.gain.length > 2) after(2.5, () => { fx.confetti(60); sound.play('cheer'); });
    } else if (v.step === 'wall') { actors.quiet(); hang(); }
  }
  function snap(v) { const c = el('canvas'); c.width = 480; c.height = 296; c.getContext('2d').drawImage(board.canvas, 0, 0, 480, 296); wall.push([c, v.answer, actors.name(v.drawer), actors.color(v.drawer)]); }
  function hang() { clear(); hud.hush(); bar.hidden = true; const w = el('div', 'wall'); w.dataset.n = wall.length; wall.forEach(([c, a, n, color], i) => { const f = el('figure'), t = el('figcaption', '', a), who = el('span', '', n); who.style.background = color; f.style.animationDelay = i * .22 + 's'; f.style.rotate = [-2.5, 1.8, -1.2, 2.4, -1.8, 1.3][i % 6] + 'deg'; t.append(who); f.append(c, t); w.append(f); after(i * .22, () => sound.play('pop')); }); root.append(w); fx.confetti(40); sound.music('score'); }

  // ---- 示範：一次教一件事，慢慢來。珍奶人畫貓；恐龍先猜錯再猜對；舞獅不會打字，用選的 ----
  let A, B, C, pa, pb, cue, ink;
  const sheet = (list, cls = '') => { const s = el('div', 'sheet ' + cls); list.forEach(t => s.append(el('b', '', t))); return s; }, press = (p, sec = .5) => { p.tap(true); after(sec, () => p.tap(false)); }, typed = t => { pb.put(el('b', 'typed', t)); press(pb); };
  const teach = (text, line, color) => { hud.cap(text, color); sound.say(line); };
  function start() {
    A = actors.extra('boba'); B = actors.extra('dino'); C = actors.extra('lion'); A.act = B.act = C.act = 0; pa = hud.pad('one', 'boba'); pb = hud.pad('two', 'dino'); cam.shot([-3.6, 8.2, 27], [-3.6, 4.5, 0], 4); ink = replay('貓', 5.4); bar.hidden = true;
    const c = el('canvas', 'mini'); c.width = 240; c.height = 148; pa.mini = c; pa.color('#ffc62a'); pb.color('#3aa8ff');
    cue = cues([
      [.2, () => teach('看一次示範', '先看一次示範')],
      [3.6, () => { teach('先選題目', '輪到你畫的時候，先選一個題目'); pa.put(sheet(['🐱', '🦒', '🎣'], 'three')); }], [5.6, () => press(pa, .8)],
      [8, () => { teach('用手指畫', '用手指在手機上畫，電視會跟著出現'); pa.put(c); pa.tap(true); sound.play('go'); }], [13.6, () => pa.tap(false)],
      [14, () => teach('大家猜', '其他人看著電視，把答案打在手機上', '#2f6df6')], [15.6, () => typed('豬')], [16.6, () => { say(B.no, '豬？'); pb.mark('✕'); sound.play('no'); }],
      [18.6, () => teach('可以一直猜', '猜錯沒關係，可以一直猜', '#2f6df6')], [19.8, () => { pb.mark(''); typed('貓'); }], [20.8, () => { pb.mark('✓'); right(B.no, 1); B.act = 5; }],
      [22.6, () => { teach('越快越高分', '越快猜對，分數越高', GOOD); actors.note(B.no, '+10'); sound.play('ding'); }],
      [26, () => { teach('不會打就選', '不會打字，就按給我選，從四張圖裡選一張', '#8a63f2'); pb.mark(''); pb.color('#ff4d6a'); pb.put(sheet(['🐷', '🐱', '🐶', '🐟'])); }], [28.6, () => press(pb, .8)], [29.3, () => { pb.mark('✓'); right(C.no, 2); C.act = 5; actors.note(C.no, '+4'); }],
      [31.6, () => { teach('畫的人也得分', '越多人猜對，畫的人分數也越高', '#d98a12'); pa.mark('✓'); A.act = 5; actors.note(A.no, '+10'); sound.play('cheer'); fx.confetti(30); }]
    ]);
  }
  const wipe = () => { clear(); late = []; bar.hidden = true; pen.visible = false; step = shape = ''; actors.quiet(); board.ink({ all: 1, list: [] }); };
  return {
    demo(t) { if (!A) start(); cue(t); const L = ink(t - 8.2); if (t > 8.2 && L.length) { board.ink({ list: L }); pen.visible = true; pa.mini.getContext('2d').drawImage(board.canvas, 0, 0, 240, 148); } A.pose(...EASEL, .5, A.act); B.pose(-2.2, 0, 3.6, 0, B.act); C.pose(-5, 0, 3.6, 0, C.act); },
    demoEnd() { if (A) { for (const x of [A, B, C, pa, pb]) x.remove(); A = pa = pb = null; } hud.hush(); sound.music(''); wipe(); },
    reset() { wipe(); wall.length = 0; sound.music(''); },
    update(v) {
      const key = v.step + v.round; if (key !== step) { step = key; late = []; enter(v); } if (v.step !== 'draw') return;
      tiles(v.tiles, v.kind); fuse.firstChild.style.width = v.left / v.sec * 100 + '%'; fuse.classList.toggle('hot', v.left <= 10);
    },
    event(e) { if (e.k === 'say') { say(e.no, e.v + '？'); sound.play('pop'); } else if (e.k === 'near') { say(e.no, '差一點！', 'near'); sound.play('ok'); } else if (e.k === 'right') right(e.no, e.place); },
    frame(dt, t) {
      for (const l of [...late]) { const i = late.indexOf(l); if (i >= 0 && l[0] <= t) { late.splice(i, 1); l[1](); } }
      const live = []; for (const [no, s] of says) { const p = actors.at(no); if ((s.left -= dt) < 0 || !p) { s.e.remove(); says.delete(no); } else live.push([...cam.screen(p.x, p.y + 1.15, p.z + .9), s.e]); }
      live.sort((p, q) => p[0] - q[0]); let edge = -1e9, low = false; for (const [x, y, e] of live) { const w = e.offsetWidth / 2; low = x - w < edge && !low; if (!low) edge = x + w; e.style.left = x + 'px'; e.style.top = y + (low ? innerHeight * .064 : 0) + 'px'; }      // 會疊到隔壁就往下一格
      const q = board.pen; if (!q) pen.visible = false; else if (!A && step.startsWith('draw')) pen.visible = true;
      if (q && Math.hypot(q[0] - last[0], q[1] - last[1]) > 1) { rest = 0; last = q; } if ((rest += dt) > 1.3) pen.visible = false;      // 停筆就把鉛筆收起來，不擋畫
      if (q && pen.visible) { const k = 1 - Math.exp(-28 * dt), x = (q[0] / 1200 - .5) * 12, y = 6.5 + (.5 - q[1] / 740) * 7.4; px += (x - px) * k; py += (y - py) * k; pen.position.set(px, py, -3.7); pen.rotation.z = Math.sin(t * 9) * .04 + (x - px) * .25; }
    },
    close() { sound.music(''); }
  };
} };
