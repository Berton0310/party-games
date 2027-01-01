// 木頭人的電視演出：慢慢教的示範、來回偷糖果、跑道彩帶、道具箱與各項事件
import * as THREE from 'three';
import { woodenDoll } from '../../../src/maps.js';
import { TEAMS } from '../../core/teams.mjs';
import { el, face } from '../../dom.js';
import { cues, path } from '../../tv/cues.js';
import * as PROP_SHAPES from './props.js';

const COLOR = { green: '#25b36b', yellow: '#e5a100', red: '#dc3b3b' };
const BAD = '#8b5cf6';
const PINK = '#ff5fa2';
const ORANGE = '#ff9500';
const GOLD = '#ffd23f';

const START_X = -11.8;
const CANDY_X = 11.3;
const FINISH_GATE_X = -12.4;
const AWAY = Math.PI / 2;
const WATCH = -Math.PI / 2 + .62;
const EYE = [14.2, 5.6, .9];

const CHANT = [
  [.05, '一', 'chant1'],
  [.30, '二', 'chant2'],
  [.55, '三……', 'chant3'],
];
const PEN_SOUND = {
  stand: 'splash',
  slip: 'slip',
  peel: 'slip',
  slow: 'shell',
  dizzy: 'spin',
};
const ITEM_SOUND = {
  dash: 'dash',
  leaf: 'leaf',
  banana: 'throw',
};
const TIPS = {
  dash: '衝刺，走得比較快',
  leaf: '葉子，可以擋一次',
  banana: '香蕉皮，丟給最前面的人',
  call: '先到的人，可以叫木頭人轉頭',
  cheer: '先到的人，可以幫隊友加油',
};

const MAX_FLYERS = 10;
const MAX_PEELS = 10;
const SAY_GAP = 4;
const TEASE = { sec: .8, turn: 1.15 };      // 嚇人時轉多少：看得到側臉，但離真的轉過來還很遠

// 示範路徑：前 22 秒每秒不超過 2.5，定住時完全不滑動，第 22 秒以後才加速偷糖回家
// 兩個人前後錯開兩步，恐龍靠近鏡頭才不會擋住珍奶人。恐龍貪心超前，然後被抓
const DEMO_BOBA_X = path(
  [0, -4.2],
  [4.2, -4.2],
  [9.2, .8],
  [9.5, 1.1],
  [15, 1.1],
  [17, 2.9],
  [17.3, 3.1],
  [22, 3.1],
  [23.4, 11.3],
  [24.2, 11.3],
  [28.5, -9.5],
  [32.8, -9.5],
);
const DEMO_DINO_X = path(
  [0, -6.4],
  [4.2, -6.4],
  [9.2, -1.4],
  [9.5, -1.1],
  [15, -1.1],
  [17.8, 5.2],
  [18.8, 7.4],
  [20, 5.6],
  [22, 5.6],
  [25, 11.3],
  [25.8, 11.3],
  [32.8, -1.5],
);

function makeBeam(g) {
  const cone = new THREE.ConeGeometry(1, 1, 28, 1, true);
  cone.translate(0, -.5, 0);
  cone.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: '#ffe45c',
    transparent: true,
    opacity: .34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(cone, mat);
  beam.position.set(...EYE);
  beam.visible = false;
  g.add(beam);
  return beam;
}

export default {
  make({ g, build, root, hud, actors, cam, fx, sound, flow }) {
    const doll = build(woodenDoll);
    doll.position.set(15.6, .5, 0);
    doll.rotation.y = AWAY;

    const edge = el('div', 'edge');
    const say = el('b', 'say');
    say.hidden = true;
    root.append(edge, say);

    cam.home([1.4, 25, 28], [1.1, 1.2, 0]);
    const beam = makeBeam(g);

    const ribbonGeo = new THREE.BoxGeometry(1, .03, 1);
    const ribbonGoMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: .48,
      depthWrite: false,
    });
    const ribbonBackMat = new THREE.MeshBasicMaterial({
      color: GOLD,
      transparent: true,
      opacity: .86,
      depthWrite: false,
    });

    const aim = new THREE.Vector3();
    const tmp = new THREE.Vector3();
    const protos = {};
    const seenPlayers = new Set();
    const gears = new Map();
    const ribbons = new Map();
    const boxSlots = new Map();
    const places = new Map();
    const lastX = new Map();
    const dashCd = new Map();
    const spoken = new Set();

    let peels = [];
    let flyers = [];
    let timers = [];
    let race = [];
    let raceBars = [];
    let lastPlayers = [];
    let lastBoxes = [];
    let lastFlow = null;

    let now = '';
    let firstGreen = true;
    let lt = 0;
    let dur = 3;
    let step = 0;
    let heart = 0;
    let turn = AWAY;
    let lock = null;
    let redZoomed = false;
    let camBackLeft = 0;

    let angry = false;
    let hadGrab = false;
    let dollJump = 0;
    let teaseT = 0;
    let smokeT = 0;
    let sayLeft = 0;
    let sayGap = SAY_GAP;

    let demoA = null;
    let demoB = null;
    let padA = null;
    let padB = null;
    let demoCue = null;
    let demoCandyLift = false;
    let demoConfetti = 0;

    function cloneProp(name) {
      if (!protos[name]) {
        const m = build(PROP_SHAPES[name]);
        m.visible = false;
        protos[name] = m;
      }
      const copy = protos[name].clone();
      copy.visible = true;
      return copy;
    }

    function after(sec, fn) {
      timers.push({ left: sec, fn });
    }

    function speak(text, { icon = '', hold = 0 } = {}) {
      if (icon) {
        say.replaceChildren(face(icon), document.createTextNode(text));
      } else {
        say.replaceChildren(document.createTextNode(text));
      }
      say.hidden = false;
      say.style.animation = 'none';
      void say.offsetWidth;
      say.style.animation = '';
      sayLeft = hold;
    }

    function hideSay() {
      say.hidden = true;
      say.replaceChildren();
      sayLeft = 0;
    }

    function narrate(key, f) {
      const text = TIPS[key];
      if (!text) return;
      const activeFlow = f || flow?.() || lastFlow;
      if (activeFlow?.phase === 'try') return;
      if (spoken.has(key) || sayGap < SAY_GAP) return;
      spoken.add(key);
      sayGap = 0;
      sound.say(text);
    }

    function setLight(l) {
      if (!l || l === now) return;
      now = l;
      lt = 0;
      step = 0;
      heart = 0;
      edge.style.setProperty('--c', COLOR[l] || 'transparent');
      edge.className = 'edge ' + l;
      hideSay();

      if (l === 'green') {
        turn = AWAY;
        lock = null;
        redZoomed = false;
        camBackLeft = 0;
        teaseT = 0;
        if (!demoA) cam.back(4);
        sound.music('run');
        if (!demoA && firstGreen) {
          hud.slam('衝！', { color: COLOR.green, hold: .6 });
          sound.play('go');
          firstGreen = false;
        }
      } else if (l === 'yellow') {
        turn = WATCH;
        teaseT = 0;
        speak('木頭人！');
        sound.play('turn');
      } else {
        turn = WATCH;
        teaseT = 0;
        redZoomed = false;
        camBackLeft = 0;
        sound.music('');
        sound.play('stop');
        hud.slam('停！', { color: COLOR.red, hold: .45 });
        cam.shake(.25);
      }
    }

    // 每個玩家共用一組 THREE.Group，避免切換道具時把其他道具頂掉；全空時給 null 讓皇冠回來
    function syncGear(no, { candy = false, leaf = false, pen = '' }) {
      const showStand = pen === 'stand';
      const showSlow = pen === 'slow';
      const showDizzy = pen === 'dizzy';
      const any = candy || leaf || showStand || showSlow || showDizzy;
      let gear = gears.get(no);

      if (!any) {
        if (gear && gear.attached) {
          actors.prop(no, null);
          gear.attached = false;
        }
        return;
      }

      if (!gear) {
        gear = { group: new THREE.Group(), parts: {}, attached: false };
        gears.set(no, gear);
      }

      const want = {
        candy,
        leaf,
        stand: showStand,
        slow: showSlow,
        dizzy: showDizzy,
      };
      for (const [k, on] of Object.entries(want)) {
        if (on && !gear.parts[k]) {
          gear.parts[k] = cloneProp(k);
          gear.group.add(gear.parts[k]);
        }
        if (gear.parts[k]) gear.parts[k].visible = on;
      }

      if (!gear.attached) {
        actors.prop(no, gear.group);
        gear.attached = true;
      }
    }

    function dropPeel(x, y, z) {
      if (peels.length >= MAX_PEELS) {
        const old = peels.shift();
        old.mesh.removeFromParent();
      }
      const mesh = cloneProp('peel');
      mesh.scale.setScalar(1.5);
      mesh.position.set(x, y, z);
      g.add(mesh);
      peels.push({ mesh, left: 1.6 });
    }

    function launchFlyer(kind, from, to, flightDur) {
      const a = actors.at(from);
      const b = actors.at(to);
      if (!a || !b) return;
      if (flyers.length >= MAX_FLYERS) {
        const old = flyers.shift();
        old.mesh.removeFromParent();
      }
      const mesh = cloneProp(kind);
      const start = new THREE.Vector3(a.x, a.y + 1.4, a.z);
      const end = new THREE.Vector3(b.x, b.y + 1.4, b.z);
      mesh.position.copy(start);
      g.add(mesh);
      flyers.push({
        kind,
        to,
        mesh,
        start,
        end,
        t: 0,
        dur: flightDur,
        arc: kind === 'banana' ? 3.8 : 3.2,
      });
    }

    function triggerAngryDoll() {
      hadGrab = true;
      angry = true;
      dollJump = .75;
      smokeT = .4;
      speak('我的糖！', { hold: 1.3 });
      sound.play('angry');
      fx.burst({ x: 15.6, y: 7.5, z: 0 }, {
        n: 16,
        colors: ['#e5e7eb', '#94a3b8', '#ff5a6e'],
        speed: 2.2,
        up: 5.5,
        size: .38,
        life: 1,
        g: -1.5,
        spread: .5,
      });
    }

    function onCaught(no, pen) {
      const at = actors.at(no);
      if (!at) return;
      lock = { no, left: 1.15 };
      fx.burst({ x: at.x, y: at.y + 2, z: at.z }, {
        n: 26,
        colors: ['#ffd633', '#ffffff', BAD],
      });
      sound.play('caught');
      hud.slam('抓到！', { color: BAD, hold: .8, cls: 'low' });

      if (!demoA && !redZoomed) {
        redZoomed = true;
        camBackLeft = 1;
        cam.near(at, 10.5, 9.5, 8);
      }

      if (PEN_SOUND[pen]) {
        after(.3, () => sound.play(PEN_SOUND[pen]));
      }
      if (pen === 'slip' || pen === 'peel') {
        dropPeel(at.x + .7, at.y, at.z + .2);
      }
    }

    function onItem(e, f) {
      const at = actors.at(e.no);
      if (!at) return;
      fx.burst({ x: at.x, y: at.y + 1.2, z: at.z }, {
        n: 22,
        colors: ['#ffb82e', '#ffd966', '#ffffff'],
        speed: 5,
        up: 6,
      });
      sound.play('box');
      const sfx = ITEM_SOUND[e.item];
      if (sfx) {
        after(.1, () => sound.play(sfx));
      }
      if (e.item === 'banana') {
        launchFlyer('banana', e.no, e.to, .6);
      }
      narrate(e.item, f);
    }

    function onHit(no) {
      const at = actors.at(no);
      if (!at) return;
      fx.burst({ x: at.x, y: at.y + 1.4, z: at.z }, {
        n: 24,
        colors: ['#ffd633', '#fff08a', ORANGE],
        speed: 5,
        up: 6,
      });
      dropPeel(at.x + .5, at.y, at.z + .2);
      sound.play('slip');
    }

    function onBlock(no) {
      const at = actors.at(no);
      if (!at) return;
      fx.burst({ x: at.x, y: at.y + 2.2, z: at.z }, {
        n: 22,
        colors: ['#38cf60', '#9ef59b', '#ffffff'],
        speed: 4.5,
        up: 5.5,
      });
      sound.play('block');
    }

    function onGrab(no) {
      const at = actors.at(no);
      if (!at) return;
      fx.burst({ x: at.x, y: at.y + 2, z: at.z }, {
        n: 28,
        colors: [PINK, '#ffc2dd', '#ffffff'],
        speed: 5.5,
        up: 7,
      });
      sound.play('grab');
      if (!hadGrab) {
        triggerAngryDoll();
      }
    }

    function onTease() {
      teaseT = TEASE.sec;
      speak('哼！', { hold: .9 });
      sound.play('hmm');
    }

    function onCall(no, f) {
      sound.play('call');
      const icon = actors.face(no) || '';
      speak('轉！', { icon, hold: 1.2 });
      narrate('call', f);
    }

    function onCheer(no, to, f) {
      sound.play('boost');
      launchFlyer('orb', no, to, .55);
      narrate('cheer', f);
    }

    function onFinish(no, place, demoPos = null) {
      const at = actors.at(no);
      places.set(no, place);
      if (!demoA) {
        seenPlayers.add(no);
        actors.note(no, place);
      }
      if (!at) return;
      const pos = demoPos || { x: FINISH_GATE_X, y: 2, z: at.z };
      fx.burst(pos, {
        n: place === 1 ? 110 : 45,
        up: 11,
        speed: 7,
      });
      sound.play('finish');
      if (place === 1) {
        fx.confetti(24, 14);
        sound.play('cheer');
        cam.shake(.2);
      }
    }

    // 分隊頭像：拿到糖加 half，回起點換成 in
    function syncTeam(v, f) {
      if (f?.mode !== 'team') return;
      if (!race.length && f.sides) {
        for (const s of f.sides) {
          const i = TEAMS.findIndex(t => t.id === s.id);
          if (i < 0) continue;
          const bar = el('div', 'race ' + 'lr'[i]);
          bar.style.setProperty('--c', TEAMS[i].color);
          for (const no of s.members) {
            const p = face(actors.face(no));
            bar.append(p);
            race.push([no, p]);
          }
          root.append(bar);
          raceBars.push(bar);
        }
      }
      for (const [no, p] of race) {
        const q = v.players.find(x => x.no === no);
        p.classList.toggle('half', !!q?.back && !q?.done);
        p.classList.toggle('in', !!q?.done);
        p.hidden = !q;
      }
    }

    function syncRibbons() {
      const alive = new Set();
      const width = lastPlayers.length > 7 ? .3 : .45;

      for (const p of lastPlayers) {
        alive.add(p.no);
        const at = actors.at(p.no);
        let mesh = ribbons.get(p.no);
        if (!mesh) {
          mesh = new THREE.Mesh(ribbonGeo, ribbonGoMat);
          mesh.visible = false;
          g.add(mesh);
          ribbons.set(p.no, mesh);
        }
        if (!at) {
          mesh.visible = false;
          continue;
        }
        const anchor = p.back ? CANDY_X : START_X;
        const rawX = p.done ? START_X : at.x;
        const clampedX = Math.max(START_X, Math.min(CANDY_X, rawX));
        const len = Math.abs(clampedX - anchor);
        if (len < .05) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        mesh.material = p.back ? ribbonBackMat : ribbonGoMat;
        mesh.position.set((anchor + clampedX) / 2, .02, at.z);
        mesh.scale.set(len, 1, width);
      }

      for (const [no, mesh] of ribbons) {
        if (!alive.has(no)) mesh.visible = false;
      }
    }

    function syncBoxes(t) {
      const alive = new Set();
      const xs = lastBoxes;

      for (const p of lastPlayers) {
        alive.add(p.no);
        const at = actors.at(p.no);
        let slots = boxSlots.get(p.no);

        if (!xs.length || !at || p.done) {
          if (slots) {
            for (const m of slots) m.visible = false;
          }
          continue;
        }

        if (!slots || slots.length !== xs.length) {
          if (slots) {
            for (const m of slots) m.removeFromParent();
          }
          slots = xs.map(() => {
            const m = cloneProp('box');
            m.visible = false;
            g.add(m);
            return m;
          });
          boxSlots.set(p.no, slots);
        }

        const got = p.got || 0;
        for (let i = 0; i < slots.length; i++) {
          const onThisLeg = p.back ? i >= 1 : i === 0;
          const show = i < xs.length && onThisLeg && i >= got;
          const m = slots[i];
          m.visible = show;
          if (!show) continue;
          m.position.set(xs[i], .85 + Math.sin(t * 3 + p.no * 1.1 + i * 2) * .14, at.z);
          m.rotation.y = t * 1.4 + p.no + i;
        }
      }

      for (const [no, slots] of boxSlots) {
        if (!alive.has(no)) {
          for (const m of slots) m.visible = false;
        }
      }
    }

    function stepDash(dt) {
      for (const p of lastPlayers) {
        const at = actors.at(p.no);
        if (!at) continue;
        const prev = lastX.get(p.no);
        lastX.set(p.no, at.x);
        const moving = prev !== undefined && Math.abs(at.x - prev) > .004;
        if (!(p.dash > 0) || p.done || p.pen || now === 'red' || !moving) continue;

        const left = (dashCd.get(p.no) || 0) - dt;
        if (left > 0) {
          dashCd.set(p.no, left);
          continue;
        }
        dashCd.set(p.no, .06);
        fx.burst({ x: at.x + (p.back ? .5 : -.5), y: at.y + .3, z: at.z }, {
          n: 3,
          colors: [ORANGE, GOLD, '#fff3b0'],
          speed: 2.2,
          up: 2.4,
          size: .2,
          life: .35,
          g: 5,
          spread: .2,
        });
      }
    }

    function stepDoll(dt, t) {
      if (now === 'green' && step < CHANT.length && lt >= dur * CHANT[step][0]) {
        const [, word, sfx] = CHANT[step];
        if (sayLeft <= 0) speak(word);      // 「哼！」「我的糖！」還在講，就只出聲，不蓋掉
        sound.play(sfx);
        step++;
      }

      let targetRy = turn;
      if (teaseT > 0) {
        teaseT = Math.max(0, teaseT - dt);
        targetRy -= Math.sin((teaseT / TEASE.sec) * Math.PI) * TEASE.turn;
      }

      const speed = now !== 'green' || teaseT > 0 ? 16 : 7;
      doll.rotation.y += (targetRy - doll.rotation.y) * (1 - Math.exp(-speed * dt));

      const dance = now === 'green' ? 1 : 0;
      const freq = angry ? 14 : 8;
      const sway = angry ? .075 : .035;
      const squash = angry ? .06 : .03;
      let rotZ = Math.sin(t * freq) * sway * dance;
      doll.scale.y = 1 + Math.abs(Math.sin(t * freq)) * squash * dance;

      if (dollJump > 0) {
        dollJump = Math.max(0, dollJump - dt);
        const u = 1 - dollJump / .75;
        doll.position.y = .5 + Math.abs(Math.sin(u * Math.PI * 2)) * 1.1;
        rotZ += Math.sin(u * Math.PI * 10) * .12;
      } else {
        doll.position.y = .5;
      }
      doll.rotation.z = rotZ;

      if (angry) {
        smokeT -= dt;
        if (smokeT <= 0) {
          smokeT = .95;
          fx.burst({ x: 15.6, y: 7.4, z: 0 }, {
            n: 5,
            colors: ['#e5e7eb', '#cbd5e1', '#ffffff'],
            speed: 1,
            up: 3.2,
            size: .32,
            life: .8,
            g: -1.5,
            spread: .35,
          });
        }
      }
    }

    function stepBeam(dt) {
      const red = now === 'red';
      beam.visible = red || !!lock;
      if (!beam.visible) return;

      if (red) {
        heart -= dt;
        if (heart < 0) {
          heart = .75;
          sound.play('heart');
        }
      }

      const at = lock && actors.at(lock.no);
      if (at) {
        tmp.set(at.x, at.y + 1, at.z);
        aim.lerp(tmp, 1 - Math.exp(-20 * dt));
      } else {
        aim.set(-.5 + Math.sin(lt * 2.3 - 1.2) * 9.5, 0, 1 + Math.sin(lt * 3.7) * 2.6);
      }

      beam.lookAt(aim);
      const dist = aim.distanceTo(beam.position);
      const radius = lock ? 1.5 : 1.9;
      beam.scale.set(radius, radius, dist);
      beam.material.color.set(lock ? '#ff5a6e' : '#ffe45c');

      if (lock) {
        lock.left -= dt;
        if (lock.left < 0) lock = null;
      }
    }

    function stepFlyers(dt) {
      const keep = [];
      for (const f of flyers) {
        f.t += dt;
        const u = Math.min(1, f.t / f.dur);
        const live = actors.at(f.to);
        if (live) {
          f.end.set(live.x, live.y + 1.4, live.z);
        }
        f.mesh.position.lerpVectors(f.start, f.end, u);
        f.mesh.position.y += Math.sin(u * Math.PI) * f.arc;
        if (f.kind === 'banana') {
          f.mesh.rotation.x += dt * 11;
          f.mesh.rotation.z += dt * 8;
        } else {
          f.mesh.rotation.y += dt * 7;
          f.mesh.rotation.x += dt * 4;
        }
        if (u >= 1) {
          if (f.kind === 'orb') {
            fx.burst(f.end, {
              n: 24,
              colors: [ORANGE, GOLD, '#ffffff'],
              speed: 5,
              up: 6,
            });
          }
          f.mesh.removeFromParent();
        } else {
          keep.push(f);
        }
      }
      flyers = keep;
    }

    function stepPeels(dt) {
      const keep = [];
      for (const p of peels) {
        p.left -= dt;
        if (p.left > 0) {
          keep.push(p);
        } else {
          p.mesh.removeFromParent();
        }
      }
      peels = keep;
    }

    function stepTimers(dt) {
      if (!timers.length) return;
      const keep = [];
      const ready = [];
      for (const item of timers) {
        item.left -= dt;
        if (item.left <= 0) {
          ready.push(item.fn);
        } else {
          keep.push(item);
        }
      }
      timers = keep;
      for (const fn of ready) fn();
    }

    function stepSay(dt) {
      if (sayLeft > 0) {
        sayLeft -= dt;
        if (sayLeft <= 0) hideSay();
      }
      if (say.hidden) return;
      const [x, y] = cam.screen(15.4, 9.2, 0);
      say.style.left = Math.min(x, innerWidth - say.offsetWidth / 2 - innerHeight * .04) + 'px';
      say.style.top = Math.max(y, 21 * innerHeight / 100) + 'px';
    }

    function clearVisuals() {
      for (const no of seenPlayers) {
        actors.prop(no, null);
        actors.note(no, '');
      }
      seenPlayers.clear();
      gears.clear();

      for (const mesh of ribbons.values()) mesh.removeFromParent();
      ribbons.clear();

      for (const slots of boxSlots.values()) {
        for (const m of slots) m.removeFromParent();
      }
      boxSlots.clear();

      for (const p of peels) p.mesh.removeFromParent();
      peels = [];

      for (const f of flyers) f.mesh.removeFromParent();
      flyers = [];

      for (const bar of raceBars) bar.remove();
      raceBars = [];
      race = [];

      timers = [];
      places.clear();
      lastX.clear();
      dashCd.clear();
      lastPlayers = [];
      lastBoxes = [];

      now = '';
      firstGreen = true;
      lt = 0;
      dur = 3;
      step = 0;
      heart = 0;
      turn = AWAY;
      lock = null;
      redZoomed = false;
      camBackLeft = 0;
      angry = false;
      hadGrab = false;
      dollJump = 0;
      teaseT = 0;
      smokeT = 0;

      doll.position.set(15.6, .5, 0);
      doll.rotation.set(0, AWAY, 0);
      doll.scale.set(1, 1, 1);

      beam.visible = false;
      edge.className = 'edge';
      hideSay();
      sound.music('');
    }

    // ---- 示範：六段慢慢教，一次只教一件事 ----
    function clearDemoPads() {
      if (padA) {
        padA.remove();
        padA = null;
      }
      if (padB) {
        padB.remove();
        padB = null;
      }
    }

    function setDemoPads(tapping, color) {
      for (const p of [padA, padB]) {
        if (!p) continue;
        p.tap(tapping);
        p.color(color);
      }
    }

    function startDemo() {
      demoA = actors.extra('boba', { scale: 1.9 });
      demoB = actors.extra('dino', { scale: 1.9 });
      seenPlayers.add(demoA.no);
      seenPlayers.add(demoB.no);
      demoCandyLift = false;
      demoConfetti = 0;
      turn = AWAY;
      doll.rotation.y = AWAY;

      // 每一段鏡頭最多換一次，並讓演員、木頭人、左下角手機圖互相不擋住
      demoCue = cues([
        [0, () => {
          hud.cap('先看示範', '#1f2550');
          sound.say('先看一次示範，再換你們');
          cam.shot([-5.5, 5.5, 14.5], [-5.8, 1.6, 0], 3);
        }],
        [3.4, () => {
          hud.cap('一直點', COLOR.green);
          sound.say('手機一直點，就會往前走');
          cam.shot([-5.5, 8.5, 22], [-5.5, 1, 1.2], 2.5);
        }],
        [4.2, () => {
          padA = hud.pad('one', 'boba');
          padB = hud.pad('two', 'dino');
          dur = 5;
          setLight('green');
          setDemoPads(true, COLOR.green);
        }],
        [9.2, () => {
          hud.cap('轉頭就停', COLOR.red);
          sound.say('木頭人轉過來，馬上停手，不要動');
          setLight('yellow');
          setDemoPads(true, COLOR.yellow);
          cam.shot([3.2, 11.5, 29], [4, 2.2, 0], 2.5);
        }],
        [9.5, () => {
          setDemoPads(false, COLOR.yellow);
        }],
        [10, () => {
          setLight('red');
          setDemoPads(false, COLOR.red);
          padA?.mark('✓');
          padB?.mark('✓');
        }],
        [15, () => {
          hud.cap('亂動被抓', BAD);
          sound.say('還在點，就會被抓到，要受罰');
          dur = 2;
          setLight('green');
          padA?.mark('');
          padB?.mark('');
          setDemoPads(true, COLOR.green);
        }],
        [17, () => {
          setLight('yellow');
          setDemoPads(true, COLOR.yellow);
        }],
        [17.3, () => {
          padA?.tap(false);
        }],
        [17.8, () => {
          setLight('red');
          padA?.color(COLOR.red);
          padA?.mark('✓');
          padB?.color(COLOR.red);
        }],
        [18.8, () => {
          padB?.color(BAD);
          padB?.mark('✕');
          padB?.tap(false);
          onCaught(demoB.no, 'slip');
          if (lock) lock.left = 2.2;
          cam.shot([5.5, 9.2, 22], [5.8, 1.8, .5], 2.5);
        }],
        [22, () => {
          hud.cap('偷糖回家', PINK);
          sound.say('拿到糖果，再走回起點，就贏了');
          clearDemoPads();
          dur = 2;
          setLight('green');
          cam.back(2.5);
        }],
        [23.4, () => {
          step = CHANT.length;
          syncGear(demoA.no, { candy: true });
          demoCandyLift = true;
          onGrab(demoA.no);
        }],
        [24.2, () => {
          demoCandyLift = false;
        }],
        [25, () => {
          syncGear(demoB.no, { candy: true });
        }],
        [28.5, () => {
          onFinish(demoA.no, 1, { x: -9.5, y: 2, z: -1.9 });
        }],
        [28.6, () => {
          hud.cap('先到先贏', '#c96f00');
          sound.say('最先回到起點的，就是第一名');
          cam.shot([-6.5, 6.2, 13.5], [-8.8, 1.8, -1.6], 2.2);
        }],
      ]);
    }

    function demoBobaAction(t) {
      if (t < 3.4) return 5;
      if (t < 4.2) return 0;
      if (t < 9.5) return 1;
      if (t < 10) return 0;
      if (t < 15) return 3;
      if (t < 17.3) return 1;
      if (t < 17.8) return 0;
      if (t < 22) return 3;
      if (t < 23.4) return 1;
      if (t < 24.2) return 5;
      if (t < 28.5) return 1;
      return 5;
    }

    function demoBobaFacing(t) {
      if (t < 3.4) return 0;
      if (t >= 23.4 && t < 24.2) return 0;
      if (t >= 24.2 && t < 28.5) return -AWAY;
      if (t >= 28.5) return 0;
      return AWAY;
    }

    function demoDinoAction(t) {
      if (t < 3.4) return 5;
      if (t < 4.2) return 0;
      if (t < 9.5) return 1;
      if (t < 10) return 0;
      if (t < 15) return 3;
      if (t < 18.8) return 1;
      if (t < 21.3) return 4;
      if (t < 22) return 0;
      if (t < 25) return 1;
      if (t < 25.8) return 5;
      return 1;
    }

    function demoDinoFacing(t) {
      if (t < 3.4) return 0;
      if (t >= 25 && t < 25.8) return 0;
      if (t >= 25.8) return -AWAY;
      return AWAY;
    }

    return {
      demo(t, dt = 1 / 60) {
        if (!demoA) startDemo();
        const ax = DEMO_BOBA_X(t);
        const bx = DEMO_DINO_X(t);
        demoA.pose(ax, 0, -1.9, demoBobaFacing(t), demoBobaAction(t));
        demoB.pose(bx, 0, 1.9, demoDinoFacing(t), demoDinoAction(t));
        demoCue(t);

        const gearA = gears.get(demoA.no);
        if (gearA?.parts.candy) {
          gearA.parts.candy.position.y = demoCandyLift ? .72 : 0;
        }
        if (t >= 28.6) {
          demoConfetti -= dt;
          if (demoConfetti <= 0) {
            demoConfetti = .65;
            fx.confetti(4, 10);
          }
        }
      },

      demoEnd() {
        clearDemoPads();
        if (demoA) {
          actors.prop(demoA.no, null);
          demoA.remove();
          demoA = null;
        }
        if (demoB) {
          actors.prop(demoB.no, null);
          demoB.remove();
          demoB = null;
        }
        demoCue = null;
        demoCandyLift = false;
        hud.hush();
        clearVisuals();
      },

      reset() {
        clearVisuals();
      },

      update(v, f) {
        lastFlow = f || lastFlow;
        if (v.dur > 0) dur = v.dur;
        angry = !!v.angry;
        setLight(v.light);
        syncTeam(v, f);

        lastPlayers = v.players || [];
        lastBoxes = Array.isArray(v.boxes) ? v.boxes : [];

        for (const p of lastPlayers) {
          seenPlayers.add(p.no);
          const k = p.pen?.k || '';
          syncGear(p.no, { candy: !!p.back, leaf: !!p.leaf, pen: k });
          const note = k === 'stand'
            ? Math.ceil(p.pen.left)
            : k === 'dizzy'
              ? p.pen.need
              : p.done
                ? places.get(p.no) || '✓'
                : '';
          actors.note(p.no, note);
        }
      },

      event(e, f) {
        if (!e || typeof e !== 'object') return;
        if (e.k === 'caught') onCaught(e.no, e.pen);
        else if (e.k === 'item') onItem(e, f);
        else if (e.k === 'hit') onHit(e.no);
        else if (e.k === 'block') onBlock(e.no);
        else if (e.k === 'grab') onGrab(e.no);
        else if (e.k === 'tease') onTease();
        else if (e.k === 'call') onCall(e.no, f);
        else if (e.k === 'cheer') onCheer(e.no, e.to, f);
        else if (e.k === 'finish') onFinish(e.no, e.place);
      },

      frame(dt, t) {
        lt += dt;
        sayGap += dt;

        stepTimers(dt);
        stepDoll(dt, t);
        stepBeam(dt);
        stepFlyers(dt);
        stepPeels(dt);
        stepSay(dt);

        if (camBackLeft > 0) {
          camBackLeft -= dt;
          if (camBackLeft <= 0 && !demoA) {
            cam.back(5);
          }
        }

        for (const gear of gears.values()) {
          if (gear.parts.dizzy?.visible) {
            gear.parts.dizzy.rotation.y += dt * 4;
          }
        }

        if (!demoA) {
          syncRibbons();
          syncBoxes(t);
          stepDash(dt);
        }
      },

      close() {
        clearDemoPads();
        timers = [];
        sound.music('');
      },
    };
  },
};
