// 幫怪物取名字的電視畫面
// 怪物站在中間的圓台上佔滿畫面，人小小一排在最下面。特色掛在頭旁邊，稱呼掛在身體旁邊
import { el } from '../../dom.js';
import { cues } from '../../tv/cues.js';
import { STAGE } from '../../../src/den.js';
import { HEADS, BODIES, mouth } from './monsters.js';
import { WORDS } from './words.mjs';
import { COLORS } from './rules.mjs';
const GOOD = '#25b36b', GOLD = '#ffc62a', RED = '#ff4d6a', SIZE = 1.4, CAVE = -10, SPIT = ['#8be04e', '#35c96b', '#c9f28a'], { sin, abs, PI, min, max } = Math;
const WIDE = [1.95, 1.7, 1.8, 1.55, 2.3, 1.6, 1.65, 2.4];      // 每顆頭多寬（一半），罵人的泡泡放在頭的外面，不蓋到臉
const VOICE = [[.6, 1], [1.7, 1.15], [.2, .9], [1.9, .85], [1.3, 1.2], [.35, .8], [1.5, 1], [.8, 1.25]].map(([pitch, rate]) => ({ pitch, rate }));      // 每隻怪物自己的聲音

export default { make({ build, root, hud, actors, cam, fx, sound }) {
  const parts = {}, pets = new Set(), tags = new Map(), told = new Set(), plates = [el('div', 'plate'), el('div', 'plate')], bubble = el('div', 'say mad'), ask = el('div', 'topic'), opts = [0, 1, 2, 3].map(i => el('div', 'opt o' + i)); let pet = null, late = [], now = null, step = '', clock = 0, labels = [], flies = [], cries = [], tick = 0;
  opts.forEach((e, i) => e.style.setProperty('--c', COLORS[i])); for (const e of [...plates, bubble, ask, ...opts]) { e.hidden = true; root.append(e); } cam.home([0, 9.2, 27.4], [0, 6.1, 0]);
  const after = (sec, f) => late.push([performance.now() / 1000 + sec, f]), once = (k, f) => { if (!told.has(k)) { told.add(k); f(); } };

  // ---- 怪物。頭、身體、嘴巴三塊，第一次用才做，之後都是複製 ----
  const part = (key, f) => { if (!parts[key]) { parts[key] = build(f); parts[key].visible = false; } const m = parts[key].clone(); m.visible = true; return m; };
  const todo = [...HEADS.keys()].flatMap(i => ['b', 'h', 'm'].map(k => k + i)), ready = key => { const i = +key[1]; if (!parts[key]) part(key, key[0] === 'b' ? k => BODIES[i].make(k) : key[0] === 'h' ? k => HEADS[i].make(k) : k => mouth(k, HEADS[i].face[3])); };      // 趁示範時一格做一塊，比賽中新怪物出來才不會頓一下
  function beast(h, b, size = SIZE) {
    const body = part('b' + b, k => BODIES[b].make(k)), head = part('h' + h, k => HEADS[h].make(k)), lips = part('m' + h, k => mouth(k, HEADS[h].face[3])), a = { h, b, size, body, head, lips, x: STAGE[0], y: STAGE[1], z: STAGE[2], ry: 0, mood: 'idle', since: 0, kick: 0, tall: BODIES[b].neck - .25, seed: h * 1.7 + b };
    parts['b' + b].parent.add(body); body.add(head); head.add(lips); head.position.y = a.tall; lips.position.set(...HEADS[h].face.slice(0, 3)); body.rotation.order = 'YXZ'; body.scale.setScalar(.01); pets.add(a); return a;
  }
  const drop = a => { if (a) { a.body.removeFromParent(); pets.delete(a); if (pet === a) pet = null; } }, mood = (a, m) => { if (a && a.mood !== m) { a.mood = m; a.since = 0; } };
  // 從哪裡跳到哪裡。jumps：分幾下跳，落地會壓扁
  const hop = (a, from, to, sec, jumps = 2, end) => { Object.assign(a, { from, to, sec, jumps, gone: 0, end, land: 0 }); };
  const mouthAt = a => ({ x: a.x, y: a.y + (a.tall + HEADS[a.h].face[1]) * a.size, z: a.z + 2 });
  function move(a, dt, t) {
    a.since += dt; a.kick = max(0, a.kick - dt * 2.6); let lift = 0, squash = 1, sx = 0;
    if (a.to) { a.gone = min(a.sec, a.gone + dt); const k = a.gone / a.sec, u = k * a.jumps, n = min(a.jumps - 1, Math.floor(u)), f = u - n; for (const [i, c] of ['x', 'y', 'z'].entries()) a[c] = a.from[i] + (a.to[i] - a.from[i]) * (n + f) / a.jumps; lift = sin(f * PI) * 2.2; if (n !== a.land || k === 1) { a.land = n; a.flat = .25; sound.play('land'); fx.dust({ x: a.x, y: a.y, z: a.z + 1 }, 8); } if (k === 1) { const e = a.end; a.to = null; a.end = null; e?.(); } }
    if (a.flat > 0) { a.flat -= dt; squash = 1 - .3 * max(0, a.flat) / .25; }
    const s = a.since, b = a.body.rotation, h = a.head.rotation; let open = .32, ry = a.ry, rz = 0, hx = .03 * sin(t * 2 + a.seed), hz = .05 * sin(t * 1.6 + a.seed);
    if (!a.to) squash *= 1 + .028 * sin(t * 3.2 + a.seed);
    if (a.mood === 'open') { open = .95 + .15 * sin(t * 6); hx = -.14; lift += abs(sin(t * 4)) * .18; } else if (a.mood === 'chew') { open = .2 + .75 * abs(sin(s * 15)); squash *= 1 + .05 * sin(s * 30); }
    else if (a.mood === 'talk') open = .25 + .8 * abs(sin(s * 11)); else if (a.mood === 'listen') { rz = .1 * sin(t * 1.5); ry += .3 * sin(t * 1.1); hz = .2 * sin(t * 1.5); open = .5; }
    else if (a.mood === 'mad') { open = .8 + .4 * abs(sin(s * 13)); lift += abs(sin(s * 11)) * .55; rz = .08 * sin(s * 22); hx = .16; sx = .12 * sin(s * 47); } else if (a.mood === 'cry') { open = 1.25; lift += abs(sin(s * 8)) * .4; hz = .24 * sin(s * 8); hx = -.2; squash *= 1 + .07 * sin(s * 16); }
    else if (a.mood === 'dance') { open = .75; lift += abs(sin(s * 7)) * .75; ry += .45 * sin(s * 3.5); rz = .1 * sin(s * 7); hz = -.16 * sin(s * 7); }
    lift += sin(min(1, a.kick) * PI) * .8; a.born = min(1, (a.born || 0) + dt * 5); const k = a.size * (a.leave ? max(.01, a.leave) : a.born);
    a.body.position.set(a.x + sx, a.y + lift, a.z); b.set(0, ry, rz); a.body.scale.set(k / Math.sqrt(squash), k * squash, k / Math.sqrt(squash)); h.set(hx, 0, hz); a.head.scale.setScalar(a.fat || 1); a.lips.scale.y = open;
  }
  const arrive = a => hop(a, [0, 0, CAVE], STAGE, 1.15, 2, () => cam.shake(.25)), leave = a => { if (a) hop(a, [a.x, a.y, a.z], [0, 0, CAVE], .6, 1, () => drop(a)); };
  // 現在台上應該是哪一隻。中途接上畫面也要對
  const show = (h, b, fresh) => { if (pet && pet.h === h && pet.b === b) return pet; const old = pet; pet = null; if (fresh) leave(old); else drop(old); pet = beast(h, b); if (fresh) arrive(pet); return pet; };

  // ---- 名字的牌子、每個人腳邊的小牌子 ----
  const plate = (i, word, cls = '') => { const e = plates[i]; e.hidden = false; e.className = 'plate ' + cls; e.replaceChildren(...(word ? [el('i', '', WORDS[word]), el('b', '', word)] : [el('b', '', '？')])); }, unplate = () => { for (const e of plates) e.hidden = true; };
  // 大家一起投的題目和四個選項，顏色跟手機上的一樣
  const offer = (title, words) => { ask.textContent = title; ask.hidden = false; opts.forEach((e, i) => { e.hidden = false; e.className = 'opt o' + i; e.replaceChildren(el('i', '', WORDS[words[i]]), el('b', '', words[i])); }); }, unoffer = () => { for (const e of [ask, ...opts]) e.hidden = true; };
  const tag = (no, kids, cls = '') => { let e = tags.get(no); if (!e) { e = el('div'); e.style.setProperty('--c', actors.color(no) || '#1f2550'); root.append(e); tags.set(no, e); } e.className = 'num ' + cls; const b = el('b'); b.append(...kids.map(k => el('span', '', k))); e.replaceChildren(b); return e; }, untag = () => { for (const e of tags.values()) e.remove(); tags.clear(); };
  const shout = (text, a) => { bubble.replaceChildren(el('b', '', '你才叫'), el('b', '', text.slice(3))); bubble.hidden = false; bubble.style.animation = 'none'; void bubble.offsetWidth; bubble.style.animation = ''; sound.say(text, VOICE[(a || pet)?.h ?? 0]); };
  const own = (p, text) => sound.say(text, VOICE[p?.h ?? 0]), clear = () => { unplate(); unoffer(); untag(); bubble.hidden = true; for (const e of [...labels.map(l => l.e), ...flies, ...cries]) e.remove(); labels = []; flies = []; cries = []; };
  const wipe = () => { clear(); for (const a of [...pets]) drop(a); pet = null; late = []; step = ''; now = null; actors.quiet(); cam.back(); };
  // 一個圖從畫面上飛進怪物嘴裡
  function feed(x, y, icon) { const e = el('i', 'fly', icon); e.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`; root.append(e); flies.push(e); after(.08, () => { if (!pet) return; const m = mouthAt(pet), [u, v] = cam.screen(m.x, m.y, m.z); e.style.transform = `translate(-50%,-50%) translate(${u}px,${v}px)`; e.style.scale = .5; sound.play('throw'); }); after(.62, () => { e.remove(); sound.play('chomp'); if (pet) { pet.kick = .25; mood(pet, 'chew'); } }); }
  const spotOf = i => [innerWidth / 2 + (i % 2 ? 1 : -1) * innerHeight * .545, innerHeight * (i < 2 ? .34 : .53)];      // 四個選項在畫面上的位置，跟 screen.html 的 .opt 一樣
  // 開票：大家投的亮出來，最多票的變金色、被吃掉，其他的淡掉
  function reveal(v, half) {
    offer(ask.textContent, v.offer); for (const [no, i] of v.votes) tag(no, [WORDS[v.offer[i]]], i === v.win ? 'near' : 'dim'); opts.forEach((e, i) => { e.className = 'opt o' + i + (i === v.win ? ' win' : ' lose'); }); sound.play('pop'); mood(pet, 'open');
    after(.55, () => { if (opts[v.win].hidden) return; opts[v.win].hidden = true; feed(...spotOf(v.win), WORDS[v.offer[v.win]]); });
    after(half ? 1.5 : 1.3, () => { unoffer(); if (!half) { plate(0, v.name[0], 'ok'); sound.play('box'); mood(pet, 'talk'); if (!v.demo) own(pet, v.name[0]); return; } spell(v.name); if (v.practice) own(pet, v.name.join('')); });
  }
  // 打嗝，整個綽號掉出來
  function spell(name) { if (!pet) return; mood(pet, 'talk'); sound.play('burp'); cam.shake(.35); pet.fat = 1.16; after(.18, () => { if (pet) pet.fat = 1; }); fx.burst(mouthAt(pet), { n: 26, colors: ['#ffffff', GOLD, '#ffe9b8'], speed: 5, up: 4, life: .7 }); name.forEach((w, i) => plate(i, w, 'ok')); sound.play('box'); }
  const cheerFor = no => { const p = actors.at(no); if (p) fx.burst({ x: p.x, y: 2, z: 5.4 }, { n: 34 }); };

  function enter(v) {
    const s = v.step; if (s !== 'not') bubble.hidden = true;
    if (s === 'come') { clear(); actors.quiet(); sound.music(''); show(v.id, v.body, true); mood(pet, 'idle'); if (!v.practice) { hud.slam('新來的！', { color: GOLD, hold: 1.2, cls: 'head' }); own(pet, '新來的'); sound.play('title'); } }      // 試玩時讓「換你！」講完
    else if (s === 'trait') { clear(); show(v.id, v.body); mood(pet, 'listen'); offer('牠怎麼樣？', v.offer); sound.music('think'); if (!v.practice) once('trait', () => sound.say('大家投票，牠怎麼樣？')); }
    else if (s === 'title') { clear(); show(v.id, v.body); mood(pet, 'listen'); offer(v.name[0] + '○○', v.offer); sound.music('think'); if (!v.practice) once('title', () => sound.say('那，牠是誰？')); }
    else if (s === 'half' || s === 'name') { sound.music(''); untag(); show(v.id, v.body); reveal(v, s === 'name'); }
    else if (s === 'yell') { unoffer(); untag(); show(v.id, v.body); v.name.forEach((w, i) => plate(i, w, 'ok beat')); mood(pet, 'dance'); hud.slam('一起喊！', { color: GOLD, hold: 2.1, cls: 'head' }); sound.say('一起喊，' + v.name.join('')); [1, 1.35, 1.7].forEach((at, i) => after(at, () => sound.play('chant' + (i + 1)))); }
    else if (s === 'back') { clear(); actors.quiet(); sound.music(''); show(v.id, v.body, true); mood(pet, 'idle'); hud.slam('我是誰？', { color: '#fff', hold: 1.2, cls: 'head' }); sound.play('turn'); own(pet, '我是誰'); }
    else if (s === 'swap') collide(v);
    else if (s === 'ask') { show(v.id, v.body); plate(0); plate(1); mood(pet, 'listen'); sound.music('run'); once('ask', () => sound.say('大聲喊，喊錯騙人也可以')); }
    else if (s === 'show') { sound.music(''); show(v.id, v.body); plate(0); plate(1); mood(pet, 'idle'); v.said.forEach(([no, n], i) => after(i * .07, () => { tag(no, n ? n.map(w => WORDS[w]) : ['？'], 'pair'); sound.play('pop'); })); }
    else if (s === 'not') { show(v.id, v.body); mood(pet, 'mad'); sound.play('roar'); cam.shake(.5); pet.fat = 1.08; after(2.3, () => { if (pet) pet.fat = 1; }); after(.25, () => shout(`你才叫${v.wrong.join('')}！`)); const hit = v.said.filter(([, n]) => n && n.join() === v.wrong.join()).map(x => x[0]); after(.95, () => { const m = mouthAt(pet || { x: 0, y: 1, tall: 4, h: 0, size: SIZE, z: -2 }); fx.burst(m, { n: 40, colors: SPIT, speed: 9, up: 3, life: .6, g: 14 }); sound.play('splash'); }); after(1.15, () => { for (const no of hit) { const p = actors.at(no); tag(no, v.wrong.map(w => WORDS[w]), 'pair no'); if (p) fx.burst({ x: p.x, y: 1.2, z: 5.4 }, { n: 26, colors: SPIT, speed: 4, up: 6 }); } sound.play('slip'); cam.shake(.3); }); }
    else if (s === 'head') { show(v.id, v.body); mood(pet, 'talk'); pet.fat = 1; plate(0, v.name[0], 'ok'); plate(1); sound.play('drum'); own(pet, v.name[0]); mark(v, 0); }
    else if (s === 'body') { show(v.id, v.body); mood(pet, 'talk'); v.name.forEach((w, i) => plate(i, w, 'ok')); sound.play('bell'); own(pet, v.name[1]); mark(v, 1); after(.5, () => { const ok = v.said.filter(([, n]) => n && n.join() === v.name.join()); for (const [no] of ok) cheerFor(no); sound.play(ok.length ? 'cheer' : 'slip'); }); }
    else if (s === 'result') result(v);
    else if (s === 'end') parade(v);
  }
  // 公布到哪一半，就照那一半把小牌子變色
  const mark = (v, half) => { let fell = false; for (const [no, n] of v.said) { const a = n && n[0] === v.name[0], b = half && n && n[1] === v.name[1], cls = half ? (a && b ? 'ok' : a || b ? 'near' : 'no') : a ? '' : 'no'; if (cls === 'no') fell = true; tag(no, n ? n.map(w => WORDS[w]) : ['？'], 'pair ' + cls); } if (fell) after(.2, () => sound.play('slip')); };
  function result(v) {
    show(v.id, v.body); v.name.forEach((w, i) => plate(i, w, 'ok')); const right = v.gain.filter(([no]) => { const n = v.said.find(x => x[0] === no)?.[1]; return n && n.join() === v.name.join(); }), why = k => v.gain.filter(g => g[2].includes(k));
    for (const [no, n, w] of v.gain) tag(no, [(n ? '+' + n : '0') + (w.includes('fast') ? ' ⚡' : '')], n ? (right.some(r => r[0] === no) ? 'ok' : 'near') : 'no'); if (right.length) sound.play('ding');
    if (!right.length) { mood(pet, 'cry'); sound.play('wail'); cam.shake(.7); hud.slam('全忘了！', { color: RED, hold: 1.7, cls: 'head' }); own(pet, '你們都把我忘了'); }
    else if (why('only').length) { mood(pet, 'dance'); hud.slam('獨家答對！', { color: GOLD, hold: 1.7, cls: 'head' }); sound.play('fanfare'); fx.confetti(40); }
    else if (why('own').length) { mood(pet, 'mad'); hud.slam('你自己取的！', { color: RED, hold: 1.7, cls: 'head' }); own(pet, '你自己取的耶'); sound.play('hmm'); }
    else { mood(pet, 'dance'); if (right.length === v.said.length && right.length > 1) { hud.slam('全對！', { color: GOOD, hold: 1.4, cls: 'head' }); fx.confetti(60); sound.play('finish'); } }
  }
  // 頭身對調：兩隻從兩邊衝出來，撞在一起，頭接到別人的身體上
  function collide(v) {
    clear(); actors.quiet(); sound.music(''); leave(pet); pet = null; const a = beast(v.id, v.id, 1.15), b = beast(v.body, v.body, 1.15), [, y, z] = STAGE; a.ry = .7; b.ry = -.7; sound.play('whoosh');
    hop(a, [-15, 0, z], [-4, y, z], 1.5, 3, () => hop(a, [-4, y, z], [0, y, z], .45, 1)); hop(b, [15, 0, z], [4, y, z], 1.5, 3, () => hop(b, [4, y, z], [0, y, z], .45, 1));
    after(2, () => { drop(a); drop(b); sound.play('crash'); cam.shake(1); for (const c of [PUFF, undefined]) fx.burst({ x: 0, y: 5, z: 0 }, { n: 70, ...(c && { colors: c }), speed: 11, up: 9, spread: 2, size: .4 }); pet = beast(v.id, v.body); mood(pet, 'idle'); hud.slam('頭身對調！', { color: GOLD, hold: 1.5, cls: 'head' }); });
    after(2.3, () => { plate(0); plate(1); sound.say(v.twice ? '最後一題，兩倍分' : '頭的名字，加身體的名字'); if (v.twice) after(1.4, () => { hud.slam('兩倍分！', { color: RED, hold: 1, cls: 'head' }); sound.play('boost'); }); });
  }
  const PUFF = ['#ffffff', '#e8dcff', '#c9b6ff'];
  // 最後全部的怪物帶著名字出來，人的頭上是總分
  function parade(v) {
    wipeStage(); sound.say('來看總分'); hud.slam('總分', { color: GOLD, hold: 2.2, cls: 'head' }); sound.play('bell'); for (const [no, n] of v.total) actors.note(no, n + ' 分'); const n = v.met.length;
    v.met.forEach(([id, name], i) => { const a = beast(id, id, .72), x = (i - (n - 1) / 2) * 5.6, y = abs(x) < 5.8 ? STAGE[1] : 0; a.x = x; a.y = y; a.z = -.8; hop(a, [x, y, CAVE], [x, y, -.8], .7 + i * .12, 2); mood(a, 'dance'); a.since = i * .3; const e = el('div', 'under'); e.append(...name.map(w => el('b', '', WORDS[w] + w))); root.append(e); labels.push({ e, a }); });
  }
  const wipeStage = () => { clear(); for (const a of [...pets]) drop(a); pet = null; actors.quiet(); cam.back(); };

  // ---- 示範：珍奶人選對，恐龍叫錯 ----
  let A, B, pa, pb, cue; const NAME = ['愛放屁', '老師'], BAD = ['愛放屁', '司機'], LIKE = ['愛放屁', '大眼睛', '怕洗澡', '收訊好'], WHO = ['司機', '老師', '公主', '廚師'];
  const teach = (text, line, color) => { hud.cap(text, color); sound.say(line); }, tap = p => { p.tap(true); after(.35, () => p.tap(false)); sound.play('tick'); };
  const sheet = (list, on, cls = '') => { const e = el('div', 'sheet ' + cls); list.forEach((t, i) => e.append(el('b', i === on ? 'on' : '', t))); return e; }, two = n => n.map(w => WORDS[w]).join('');
  const yell = (who, name) => { for (const e of cries) e.remove(); cries = []; A.act = B.act = 0; if (!who) return; who.act = 5; const e = el('div', 'bub', '📢 ' + name.join('') + '！'); e.no = who.no; root.append(e); cries.push(e); sound.play('call'); };
  function start() {
    wipe(); A = actors.extra('boba', { scale: 1 }); B = actors.extra('dino', { scale: 1 }); A.act = B.act = 0; pa = hud.pad('one', 'boba'); pb = hud.pad('two', 'dino'); pa.color('#ffb52e'); pb.color('#3aa8ff'); const pair = [two(NAME), two(BAD)], icons = L => L.map(w => WORDS[w]);
    const vote = (words, i) => { ask.hidden = true; untag(); reveal({ offer: words, votes: [[A.no, i], [B.no, i]], win: i, name: NAME, demo: true }, words === WHO); }, press = (p, who, words, i) => { p.put(sheet(icons(words), i)); tap(p); tag(who.no, ['✓'], 'lock'); };
    cue = cues([
      [.2, () => teach('看一次示範', '先看一次示範')],
      [3.4, () => { teach('怪物來了', '怪物來了，幫牠取綽號'); show(0, 0, true); sound.play('title'); }],
      [6.8, () => { teach('牠怎麼樣？', '先選牠怎麼樣', GOOD); mood(pet, 'listen'); offer('', LIKE); ask.hidden = true; pa.put(sheet(icons(LIKE))); pb.put(sheet(icons(LIKE))); }],
      [8.2, () => press(pa, A, LIKE, 0)], [8.9, () => press(pb, B, LIKE, 0)], [9.5, () => vote(LIKE, 0)],
      [11.2, () => { teach('牠是誰？', '再選牠是誰', GOOD); unplate(); untag(); mood(pet, 'listen'); offer('', WHO); ask.hidden = true; pa.put(sheet(icons(WHO))); pb.put(sheet(icons(WHO))); }],
      [12.5, () => press(pa, A, WHO, 1)], [13.2, () => press(pb, B, WHO, 1)], [13.8, () => vote(WHO, 1)],
      [15, () => { teach('變成綽號', '合起來，就是愛放屁老師', GOOD); }], [15.6, () => { A.act = B.act = 5; }],
      [18.5, () => { teach('牠又來了', '牠又來了，叫什麼名字'); unplate(); untag(); A.act = B.act = 0; leave(pet); pet = null; }], [19.3, () => { show(0, 0, true); }], [20.5, () => { plate(0); plate(1); mood(pet, 'listen'); pa.put(sheet(pair, -1, 'three')); pb.put(sheet(pair, -1, 'three')); }],
      [21.3, () => { pa.put(sheet(pair, 0, 'three')); tap(pa); tag(A.no, ['✓'], 'lock'); }], [22, () => { pb.put(sheet(pair, 1, 'three')); tap(pb); tag(B.no, ['✓'], 'lock'); }],
      [23.1, () => { teach('叫錯會生氣', '叫錯名字，怪物會生氣', '#dc3b3b'); tag(A.no, NAME.map(w => WORDS[w]), 'pair'); tag(B.no, BAD.map(w => WORDS[w]), 'pair'); }],
      [26.2, () => { mood(pet, 'mad'); sound.play('roar'); cam.shake(.4); shout('你才叫' + BAD.join('') + '！'); }], [27.2, () => { B.act = 4; pb.mark('✕'); tag(B.no, BAD.map(w => WORDS[w]), 'pair no'); fx.burst(mouthAt(pet), { n: 40, colors: SPIT, speed: 9, up: 3, life: .6 }); sound.play('splash'); }],
      [29.2, () => { teach('選對加分', '選對，加十分', GOOD); bubble.hidden = true; mood(pet, 'dance'); NAME.forEach((w, i) => plate(i, w, 'ok')); A.act = 5; pa.mark('✓'); tag(A.no, ['+10'], 'ok'); cheerFor(A.no); sound.play('cheer'); }],
      [32.5, () => { teach('亂喊也可以', '大聲喊，喊錯騙人也可以', '#8a63f2'); A.act = B.act = 0; pb.mark(''); pa.mark(''); unplate(); untag(); mood(pet, 'listen'); }],
      [33, () => yell(B, BAD)], [35.2, () => yell(A, NAME)], [37.6, () => yell(null)]
    ]);
  }
  return {
    demo(t, dt) { if (!A) start(); cue(t); A.pose(-3.3, 0, 5.4, 0, A.act); B.pose(-.3, 0, 5.4, 0, B.act); },
    demoEnd() { if (A) { for (const x of [A, B, pa, pb]) x.remove(); A = B = pa = pb = null; } hud.hush(); sound.music(''); wipe(); },
    reset() { wipe(); sound.music(''); },
    update(v) {
      if (!v.step) return; const key = v.step + v.round; now = v; if (key !== step) { step = key; clock = v.t; enter(v); } else clock = v.t;
      if (v.ready) for (const no of v.ready) if (!tags.has(no)) tag(no, ['✓'], 'lock');
    },
    event(e) { if (e.k === 'lock') sound.play('ok'); else if (e.k === 'yell' && pet) { pet.kick = 1; sound.play('pop'); const p = actors.at(e.no); if (p) fx.burst({ x: p.x, y: 2, z: p.z }, { n: 6, colors: [GOLD, '#ffffff'], speed: 2, up: 5, life: .5 }); } },
    frame(dt, t) {
      if (todo.length && !pet && ++tick % 4 === 0) ready(todo.shift());
      for (const l of [...late]) { const i = late.indexOf(l); if (i >= 0 && l[0] <= t) { late.splice(i, 1); l[1](); } } for (const a of [...pets]) move(a, dt, t);
      const put = (e, x, y, z, at = '-50%,-50%') => { const [u, v] = cam.screen(x, y, z); e.style.transform = `translate(${at}) translate(${u}px,${v}px)`; };
      for (const [no, e] of tags) { const p = actors.at(no); if (!p) { e.remove(); tags.delete(no); } else put(e, p.x, A ? 3.1 : 2.7, p.z); }      // 在頭上面，人倒下去也看得到
      if (pet) { const s = pet.size, n = pet.tall; put(plates[0], 4.9, STAGE[1] + (n + 1.35) * s, STAGE[2], '0,-50%'); put(plates[1], 4.9, STAGE[1] + n * .5 * s, STAGE[2], '0,-50%'); if (!bubble.hidden) put(bubble, pet.x - WIDE[pet.h] * s * 1.08 - .9, STAGE[1] + (n + 1.5) * s, pet.z, '0,0'); }
      for (const e of cries) { const p = actors.at(e.no); if (p) put(e, p.x + 1.8, 3.5, p.z, '0,0'); }
      for (const { e, a } of labels) put(e, a.x, a.y + (a.tall + HEADS[a.h].top) * a.size + 1, a.z);
    },
    close() { sound.music(''); }
  };
} };
