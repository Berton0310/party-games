// 數動物的電視畫面
// 動物從三層跑道跑過去，要數的那一種寫在最上面。跑完大家亮出數字，動物一隻一隻跳出來排好，數字超過誰，誰就倒
import { el } from '../../dom.js';
import { pic } from '../../phone/icons.js';
import { cues } from '../../tv/cues.js';
import { LANE } from '../../../src/farm.js';
import { KINDS, HALF, PACE, each } from './rules.mjs';
import { MODELS, TALL } from './animals.js';
const GOOD = '#25b36b', GOLD = '#ffc62a', HOP = 2.6, { sin, cos, abs, PI, min, max, floor } = Math;

export default { make({ build, root, hud, actors, cam, fx, sound, flow }) {
  const goal = el('div', 'goal'), cnt = el('div', 'cnt'), nums = new Map(), proto = {}, told = new Set(); goal.hidden = cnt.hidden = true; root.append(goal, cnt); cam.home([0, 8.4, 27.4], [0, 4.9, 0]);
  let step = '', clock = 0, herd = [], row = [], dino = null, late = [], now = null, shown = 0, beat = 0, big = null;
  const after = (sec, f) => late.push([performance.now() / 1000 + sec, f]);
  const beast = (kind, size = 1) => { const p = proto[kind] ||= Object.assign(build(MODELS[kind]), { visible: false }), m = p.clone(); m.visible = false; m.rotation.order = 'YXZ'; m.userData.size = size; p.parent.add(m); return m; };
  const drop = L => { for (const a of L) { a.m?.removeFromParent(); a.up?.removeFromParent(); } L.length = 0; }, clearNums = () => { for (const x of nums.values()) x.remove(); nums.clear(); };
  const hide = () => { dino?.remove(); dino = null; drop(herd); }, wipe = () => { hide(); drop(row); clearNums(); late = []; goal.hidden = cnt.hidden = true; big?.removeFromParent(); big = null; step = ''; shown = 0; actors.quiet(); };
  const once = (k, text) => { if (!told.has(k)) { told.add(k); sound.say(text); } };

  // 跳著跑：離地、落地壓扁。phase 走一圈是跳一下
  function hop(m, x, y, z, ry, phase, h) { const s = abs(sin(phase)), q = max(0, 1 - s * 3), k = m.userData.size; m.visible = true; m.position.set(x, y + s * h, z); m.rotation.y = ry; m.rotation.z = cos(phase) * (sin(phase) < 0 ? -1 : 1) * .16; m.scale.set(k * (1 + q * .12), k * (1 - q * .16), k * (1 + q * .12)); }
  const gallop = list => { herd = list.map(([kind, at, lane, dir, up, v]) => ({ kind, at, lane, dir, v, m: kind === 'dino' ? null : beast(kind), up: up ? beast(up, .82) : null, off: lane * 1.3 })); if (list.some(a => a[0] === 'dino')) dino = actors.extra('dino'); };
  function ride(t) {
    let on = false; for (const a of herd) {
      const d = (t - a.at) * a.v, x = a.dir * (d - HALF), [y, z] = LANE[a.lane]; if (d < 0 || d > HALF * 2) { if (a.m) a.m.visible = false; if (a.up) a.up.visible = false; if (a.kind === 'dino') dino?.pose(-60, 0, 0, 0, 0); continue; }
      if (a.kind === 'dino') { dino?.pose(x, y, z, a.dir * PI / 2, 1); continue; } const ph = d / HOP * PI + a.off, h = a.kind === 'cow' ? .5 : .8; hop(a.m, x, y, z, a.dir > 0 ? 0 : PI, ph, h); if (abs(x) < 15) on = true;
      if (a.up) { hop(a.up, x - a.dir * .1, a.m.position.y + TALL[a.kind] * a.m.scale.y, z, a.dir > 0 ? 0 : PI, ph - .5, .28); }
    }
    return on;
  }
  // 公布時排好，一排最多 6 隻，從上面那排開始
  const lineup = (kind, n) => { const rows = n <= 6 ? [1] : n <= 12 ? [2, 1] : [2, 1, 0], per = Math.ceil(n / rows.length); drop(row); for (let i = 0; i < n; i++) { const r = floor(i / per), len = min(per, n - r * per), [y, z] = LANE[rows[r]]; row.push({ m: beast(kind, 1.05), x: (i - r * per - (len - 1) / 2) * 3.3, y, z, on: false, born: 0 }); } }, settle = () => { for (const a of row) { a.on = true; a.born = -9; } };
  const pop = (i, t) => { const a = row[i]; if (!a || a.on) return; a.on = true; a.born = t; sound.play('count', i); cnt.replaceChildren(el('b', '', i + 1)); cnt.hidden = false; fx.dust({ x: a.x, y: a.y, z: a.z }, 5); };
  const parade = t => { for (const a of row) if (a.on) { const d = max(0, t - a.born), k = d < .22 ? .02 + d / .22 * 1.23 : 1 + .25 * max(0, 1 - (d - .22) / .15); hop(a.m, a.x, a.y, a.z, -PI / 2, d < .35 ? d / .35 * PI : ['result', 'end'].includes(now?.step) ? d * 7 : 0, d < .35 ? 1 : .7); a.m.scale.multiplyScalar(k); } };
  const badge = (no, text, cls = '') => { let e = nums.get(no); if (!e) { e = el('div', 'num'); e.style.setProperty('--c', actors.color(no) || '#1f2550'); root.append(e); nums.set(no, e); } e.className = 'num ' + cls; if (e.textContent !== String(text)) e.replaceChildren(el('b', '', text)); return e; };
  const want = (kind, double) => { const k = KINDS[kind]; goal.className = 'goal' + (double ? ' two' : ''); goal.replaceChildren(el('span', '', '數'), el('i', '', k.icon), el('b', '', k.w), ...(double ? [el('small', '', '兩倍分')] : [])); goal.hidden = false; };
  const pose = (kind, at = 0) => { big = beast(kind, 1.9); big.userData.at = at; cam.shot([0, 6.4, 13.5], [0, 4, -1.6], 5); sound.play(kind); };

  function enter(v, f) {
    const k = KINDS[v.kind]; if (v.step !== 'ask') { if (big) cam.back(5); big?.removeFromParent(); big = null; }
    if (v.step === 'ask') { wipe(); sound.music(''); want(v.kind, v.double); pose(v.kind); hud.slam('數' + k.w + '！', { color: GOLD, hold: 2, cls: 'low' }); sound.play('title'); sound.say(v.double ? `最後一題，兩倍分！數有幾隻${k.w}` : `數有幾隻${k.w}`); }
    else if (v.step === 'run') { if (goal.hidden) want(v.kind, v.double); cam.back(5); sound.music('run'); sound.play('go'); gallop(v.herd.map(h => [...h, v.v * PACE[h[2]]])); if (v.herd.some(h => h[4])) once('ride', '坐在別人背上的也要算'); }
    else if (v.step === 'fix') { hide(); goal.classList.add('side'); sound.music('think'); once('fix', '數好了就按好了，有把握可以按加倍'); }
    else if (v.step === 'show') { sound.music(''); hide(); goal.classList.remove('side'); v.nums.forEach(([no, n, star], i) => after(i * .09, () => { badge(no, n, star ? 'star' : ''); sound.play('pop'); })); }
    else if (v.step === 'count') { goal.hidden = true; for (const [no, n, star] of v.nums) badge(no, n, star ? 'star' : ''); lineup(v.kind, v.n); shown = 0; }
    else if (v.step === 'result') result(v);
    else if (v.step === 'end') end(v, f);
  }
  function result(v) {
    if (!row.length) lineup(v.kind, v.n); settle(); cnt.replaceChildren(el('b', '', v.n)); cnt.hidden = false; cnt.classList.add('end'); sound.play('bell'); sound.play(v.kind); goal.hidden = true;
    const right = v.nums.filter(x => x[1] === v.n), gain = new Map(v.gain.map(g => [g[0], g])); for (const [no, n, star] of v.nums) { const d = abs(n - v.n), g = gain.get(no); badge(no, n, (d ? (g?.[1] ? 'near' : 'no') : 'ok') + (star ? ' star' : '')); if (!d) { const p = actors.at(no); if (p) fx.burst({ x: p.x, y: 2, z: 5 }, { n: 40 }); } }
    if (!right.length) { hud.slam('全部猜錯！', { color: '#ff4d6a', hold: 1.8, cls: 'low' }); sound.play('slip'); cam.shake(.4); } else { sound.play('cheer'); if (right.length === v.nums.length && right.length > 1) { hud.slam('全對！', { color: GOOD, hold: 1.6, cls: 'low' }); fx.confetti(60); } else sound.play('slip'); }
    after(1.1, () => { for (const [no, n, why] of v.gain) actors.note(no, n ? '+' + n + (why.includes('streak') ? ' 連對' : '') : '0'); if (right.length) sound.play('ding'); if (v.gain.some(g => g[2].includes('streak'))) once('streak', '連續答對，分數會更多'); });
    const only = v.gain.find(g => g[2].includes('only')); if (only) after(1.3, () => { const p = actors.at(only[0]); if (p) cam.near({ x: p.x, y: 0, z: 5 }, 10, 3.4); hud.slam('獨家答對！', { color: GOLD, hold: 1.8, cls: 'low' }); sound.play('fanfare'); });
  }
  function end(v, f) {
    clearNums(); cnt.hidden = goal.hidden = true; cnt.classList.remove('end'); cam.back(5); settle(); for (const [no, n] of v.total) actors.note(no, n + ' 分');
    const S = (f?.sides || flow?.()?.sides || []).filter(s => v.win.includes(s.id)), team = f?.mode === 'team', who = S.length === 1 ? (team ? (S[0].id === 'red' ? '紅隊' : '藍隊') : actors.name(S[0].members[0])) + ' 贏了！' : '平手！'; hud.slam(who, { color: GOLD, hold: 3.6, cls: 'top' }); sound.play('fanfare'); sound.play('cheer'); fx.confetti(80);
  }

  // ---- 示範：珍奶人數對，恐龍連羊也點了 ----
  let A, B, pa, pb, cue, na, nb, run;
  const teach = (text, line, color) => { hud.cap(text, color); sound.say(line); }, face = (n, kind = 'pig') => { const e = el('div', 'clk'); e.append(el('i', '', KINDS[kind].icon), el('b', '', n)); return e; }, tap = p => { p.tap(true); after(.3, () => p.tap(false)); sound.play('tick'); };
  function start() {
    wipe(); A = actors.extra('boba'); B = actors.extra('dino'); A.act = B.act = 0; A.ry = B.ry = 0; pa = hud.pad('one', 'boba'); pb = hud.pad('two', 'dino'); pa.color('#ffb52e'); pb.color('#3aa8ff'); na = nb = 0; run = -1;
    const both = () => { pa.put(face(++na)); tap(pa); pb.put(face(++nb)); tap(pb); }, home = () => cam.shot([-3.6, 8.4, 27.4], [-3.6, 4.9, 0], 4);
    home(); cue = cues([
      [.2, () => teach('看一次示範', '先看一次示範')],
      [3.6, () => { teach('看要數什麼', '先看這一題，要數哪一種動物'); want('pig'); big = beast('pig', 1.9); cam.shot([-2, 6.6, 15], [-1, 4.2, -1.6], 4); sound.play('pig'); goal.hidden = true; }],
      [7.2, () => { teach('看到就點', '看到一隻豬，就在手機上點一下', GOOD); big.removeFromParent(); big = null; home(); pa.put(face(0)); pb.put(face(0)); A.ry = B.ry = PI; run = 7.2; gallop([['pig', 0, 0, 1, '', 7.5], ['pig', 1.9, 1, 1, '', 7.5], ['sheep', 5.2, 0, 1, '', 7.5], ['pig', 7.6, 1, 1, '', 7.5]]); }],
      [9.6, both], [11.5, both],
      [12.8, () => teach('別種不要點', '別的動物跑過去，不要點', '#dc3b3b')], [14.8, () => { pb.put(face(++nb)); tap(pb); pb.mark('✕'); sound.play('no'); }], [16.2, () => pb.mark('')], [17.2, both],
      [18.6, () => { teach('公布答案', '跑完就公布答案，一隻一隻數'); hide(); run = -1; A.ry = B.ry = 0; badge(A.no, na); badge(B.no, nb); sound.play('pop'); lineup('pig', 3); }],
      ...[0, 1, 2].map(i => [19.9 + i * .7, () => { pop(i, clock); cnt.hidden = true; }]), [22, () => { badge(A.no, na, 'ok'); badge(B.no, nb, 'near'); pa.mark('✓'); pb.mark('✕'); A.act = 5; B.act = 6; actors.note(A.no, '+10'); sound.play('finish'); const p = actors.at(A.no); if (p) fx.burst({ x: p.x, y: 2, z: 5 }, { n: 50 }); }],
      [23.4, () => { teach('差一隻有分', '差一隻也有分數，差太多就沒有', '#d98a12'); actors.note(B.no, '+5'); sound.play('ding'); }],
      [27.2, () => { teach('可以加倍', '很有把握，就按加倍，答對分數變兩倍', '#8a63f2'); drop(row); clearNums(); A.act = B.act = 0; actors.quiet(); pb.mark(''); pa.mark(''); const e = el('div', 'clk'); e.append(pic('star'), el('small', '', '加倍')); pa.put(e); pa.color('#1f2550'); }], [29, () => { tap(pa); sound.play('boost'); }], [29.8, () => { badge(A.no, 3, 'ok star'); A.act = 5; actors.note(A.no, '+20'); sound.play('cheer'); fx.confetti(30); }],
      [31.9, () => teach('只能用一次', '加倍，一場只能用一次', '#8a63f2')]
    ]);
  }
  return {
    demo(t, dt) { if (!A) start(); clock = t; cue(t); if (run >= 0) ride(t - run); parade(t); A.pose(-5, 0, 5, A.ry, A.act); B.pose(-1.8, 0, 5, B.ry, B.act); },
    demoEnd() { if (A) { for (const x of [A, B, pa, pb]) x.remove(); A = B = pa = pb = null; } hud.hush(); sound.music(''); wipe(); },
    reset() { wipe(); cnt.classList.remove('end'); sound.music(''); },
    update(v, f) {
      const key = v.step + v.round; now = v; if (key !== step) { clock = v.t; if (v.step === 'ask' || v.step === 'count') cnt.classList.remove('end'); enter(v, f); step = key; } else if (abs(clock - v.t) > .35) clock = v.t;
      if (v.step === 'fix') for (const no of v.ready) if (!nums.has(no)) badge(no, '✓', 'lock');
    },
    event(e) { if (e.k === 'lock') sound.play('ok'); else if (e.k === 'star') { const p = actors.at(e.no); sound.play('boost'); if (p) fx.burst({ x: p.x, y: 3, z: 5 }, { n: 24, colors: ['#ffc62a', '#ffe07a', '#ffffff'], up: 9 }); once('star', '有人按加倍了'); } },
    frame(dt, t) {
      for (const l of [...late]) { const i = late.indexOf(l); if (i >= 0 && l[0] <= t) { late.splice(i, 1); l[1](); } }
      for (const [no, e] of nums) { const p = actors.at(no); if (!p) { e.remove(); nums.delete(no); continue; } const [x, y] = cam.screen(p.x, 1.35, p.z + .9); e.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`; }
      if (big) hop(big, A ? -1 : 0, ...LANE[0], -PI / 2 + .45, t * 5.5, .55);
      if (A || !now || !step) return; clock += dt; const s = now.step;
      if (s === 'run') { if (ride(clock) && (beat -= dt) < 0) { beat = .15; sound.play('hoof'); } }
      else if (s === 'count') { const n = min(now.n, floor(max(0, clock - .5) / each(now.n))); while (shown < n) { pop(shown, clock); shown++; for (const [no, x, star] of now.nums) if (x < shown && !nums.get(no)?.className.includes('no')) { badge(no, x, 'no' + (star ? ' star' : '')); if (shown - x === 1) { sound.play('slip'); cam.shake(.12); } } } parade(clock); }
      else if (s === 'result' || s === 'end') parade(clock);
    },
    close() { sound.music(''); }
  };
} };
