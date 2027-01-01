// 電視外殼：連線、換場、把消息分給現在這一幕。每一幕自己一個檔：shows/ 是共用的，games/<id>/tv.js 是各個遊戲的
import games from 'all:games';
import lobby from './shows/lobby.js';
import tower from './shows/tower.js';
import podium from './shows/podium.js';
import rank from './shows/rank.js';
import winner from './shows/winner.js';
import { SCENES } from '../core/scenes.mjs';
import { el, icon } from '../dom.js';
import { makeStage } from './stage.js';
import { makeActors } from './actors.js';
import { makeBoard } from './board.js';
import { makeCamera } from './camera.js';
import { makeSound } from './sound.js';
import { makeHud } from './hud.js';
import { makeFx } from './fx.js';
icon();
const $ = s => document.querySelector(s), TITLE = 1.2;
const stage = makeStage($('#v')), sound = makeSound(), cam = makeCamera(), fx = makeFx(), board = makeBoard(), hud = makeHud($('#hud'), sound), actors = makeActors($('#l'), { fx, sound, cam, crown: stage.crown });
let people = [], flow = null, hi = null, show = null, phase = '', demo = -1, left = 0, fps = 0;

// 現在該演哪一幕
const MENU = ['lobby', 'mode', 'pick', 'sides'];
function pick(f) { if (MENU.includes(f.phase)) return stage.name === 'lobby' ? ['lobby', lobby] : ['', null]; if (f.phase === 'rank') return ['rank', rank]; if (f.phase === 'result') return ['tower' + f.at, tower]; if (f.phase === 'final') return ['final', podium]; return [f.at + f.game, Object.hasOwn(games, f.game) ? games[f.game] : null]; }
function open(f) {
  const [key, mod] = pick(f); if (key === show?.key) return; close(); if (!key) return;
  const set = stage.group(), root = el('div', 'show'); $('#show').append(root); show = { key, set, root, v: {} }; show.env = { g: set.g, build: set.build, root, hud, actors, cam, fx, sound, board, hello: () => hi, flow: () => flow }; if (mod) show.v = mod.make(show.env);
}
function close() { if (!show) return; if (demo >= 0) endDemo(); show.v.close?.(); hud.tag(''); hud.cap(''); sound.hush(); show.set.close(); show.root.remove(); actors.quiet(); hud.clock(0); cam.back(); show = null; }
function endDemo() { demo = -1; show.v.demoEnd?.(); hud.tag(''); hud.cap(''); sound.hush(); for (const p of people) actors.note(p.no, ''); cam.back(2.5); }

const on = {
  hi(m) { const n = m.qr.length, c = el('canvas'), x = c.getContext('2d'); c.width = c.height = n + 4; x.fillStyle = '#fff'; x.fillRect(0, 0, n + 4, n + 4); x.fillStyle = '#1f2550'; m.qr.forEach((l, j) => [...l].forEach((v, i) => v === '1' && x.fillRect(i + 2, j + 2, 1, 1))); hi = { qr: c, url: m.url.replace(/^http:\/\/|\/$/g, '') }; },
  r(m) {
    people = m.list; const moved = m.scene !== stage.name; if (moved) { close(); hud.wipe(); hud.hush(); stage.go(m.scene, board.texture); cam.enter(stage.cam, stage.look); fx.enter(stage.scene); actors.enter(stage.scene); }
    const sc = SCENES[m.scene]; actors.size((people.length <= 8 && sc.few) || sc.size); actors.roster(people); if (flow && (!moved || MENU.includes(flow.phase))) paint();      // 剛換場時手上還是上一幕的消息，等新的到了再演，不然上一個遊戲會在新場地又開一次、把鏡頭帶走
  },
  f(m) { flow = m; paint(); },
  s(m) { actors.poses(m.p); },
  d(m) { board.ink(m); },
  e(m) { for (const e of m.list) { if (e.k === 'ready') { sound.play('ok'); actors.note(e.no, '✓'); } show?.v.event?.(e, flow); } }
};
function paint() {
  const f = flow, turned = f.phase + f.at !== phase; open(f); $('#l').style.visibility = f.phase === 'win' ? 'hidden' : ''; hud.pause(f.paused); if (f.paused) sound.hush(); actors.leader(f.phase === 'lobby' ? f.leader : 0); actors.teams(f.mode === 'team' && !['lobby', 'mode', 'pick'].includes(f.phase));
  if (turned && demo >= 0 && f.phase !== 'demo') endDemo();
  if (turned) { phase = f.phase + f.at; if (f.phase === 'demo') { demo = 0; if (f.at === 1) actors.crown([]); hud.title(f.name, f.mult > 1); hud.tag('示範'); }
    if (f.phase === 'try') { show?.v.reset?.(); hud.tag('試玩'); hud.slam('換你！', { hold: 1 }); sound.play('go'); sound.say('換大家試試看，不算分'); }
    if (f.phase === 'count') { left = 0; hud.wipe(); hud.hush(); show?.v.reset?.(); cam.back(4); hud.tag(''); sound.music(''); hud.slam('正式開始', { hold: 1.9, cls: 'mid' }); sound.play('title'); sound.say('正式開始'); }
    if (f.phase === 'win' && show) { show.root.replaceChildren(); show.win = winner.make(show.env); show.win.start(f); } }
  if (f.phase === 'demo') for (const no of f.ready) actors.note(no, '✓');
  if (f.phase === 'count' && f.left !== left && f.left > 0 && f.left <= 3) { left = f.left; hud.slam(left, { hold: .75, cls: 'num' }); sound.play('beep'); cam.shake(.06); }
  if (['demo', 'try', 'count', 'play'].includes(f.phase)) { const live = f.phase === 'play' || f.phase === 'try'; if (live && f.view) show?.v.update?.(f.view, f); hud.clock((f.phase === 'play' && f.view?.left) || 0); } else if (f.phase !== 'win') show?.v.update?.(f, people);
}

(function connect() {
  const s = new WebSocket(`ws://${location.host}/ws${location.search}`), note = $('#m'); let iv;
  s.onmessage = e => { const m = JSON.parse(e.data); on[m.t]?.(m); };
  s.onopen = () => { note.hidden = true; const x = stage.renderer.getContext(), g = x.getExtension('WEBGL_debug_renderer_info'), gpu = g ? x.getParameter(g.UNMASKED_RENDERER_WEBGL) : ''; iv = setInterval(() => s.send(JSON.stringify({ t: 'fps', v: fps, gpu })), 1000); };
  s.onclose = () => { clearInterval(iv); note.hidden = false; note.textContent = '連線斷了，重新連線中'; setTimeout(connect, 1000); };
})();
// 瀏覽器要有人按過一下才准出聲
sound.wake(); for (const k of ['pointerdown', 'keydown']) addEventListener(k, sound.wake); setInterval(() => hud.sound(sound.on), 500);

let last = performance.now(), frames = 0, mark = last;
stage.renderer.setAnimationLoop(() => {
  const t = performance.now(), real = (t - last) / 1000, dt = Math.min(.05, real); last = t; if (++frames && t - mark >= 1000) { fps = Math.round(frames * 1000 / (t - mark)); frames = 0; mark = t; }
  if (!stage.scene) return; sound.frame(); cam.frame(dt); actors.frame(dt); const go = !flow?.paused;
  if (go && demo >= 0) { demo += Math.min(1, real);      // 伺服器照真的時間換下一段，電腦慢也要演得完
    if (demo > TITLE) show?.v.demo?.(demo - TITLE, dt); } if (go) (show?.win || show?.v)?.frame?.(dt, t / 1000); fx.frame(dt); stage.render();
});
window.ready = 1;
