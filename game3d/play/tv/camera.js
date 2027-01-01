// 鏡頭：平常看全場，需要時推近、晃一下。都是慢慢靠過去，不會跳來跳去
import * as THREE from 'three';
export function makeCamera() {
  const V = () => new THREE.Vector3(), pos = V(), look = V(), toPos = V(), toLook = V(), homePos = V(), homeLook = V(), v = V(); let cam = null, pull = 3, shake = 0, t = 0, busy = false;
  const C = {
    enter(c, at) { cam = c; homePos.copy(c.position); homeLook.copy(at); C.back(); pos.copy(homePos); look.copy(homeLook); },
    home(p, l) { homePos.set(...p); homeLook.set(...l); C.back(); pos.copy(homePos); look.copy(homeLook); },      // 這個遊戲平常從哪裡看，換場景就還原
    shot(p, l, speed = 5) { toPos.set(...p); toLook.set(...l); pull = speed; busy = true; },
    cut(p, l) { C.shot(p, l); pos.copy(toPos); look.copy(toLook); },
    near(at, d = 9, h = 3.4, speed = 6) { C.shot([at.x * .9, at.y + h, at.z + d], [at.x, at.y + 1.4, at.z], speed); },      // 推近看一個地方
    back(speed = 3) { toPos.copy(homePos); toLook.copy(homeLook); pull = speed; busy = false; },
    get busy() { return busy; },
    shake(a = .3) { shake = Math.max(shake, a); },
    // 場上的一點在螢幕的哪裡（像素）
    screen(x, y, z) { v.set(x, y, z).project(cam); return [(v.x + 1) * innerWidth / 2, (1 - v.y) * innerHeight / 2]; },
    frame(dt) {
      if (!cam) return; t += dt; const k = 1 - Math.exp(-pull * dt); pos.lerp(toPos, k); look.lerp(toLook, k); shake = Math.max(0, shake - dt * 1.6);
      cam.position.set(pos.x + Math.sin(t * .5) * .18 + Math.sin(t * 71) * shake * .5, pos.y + Math.sin(t * .37) * .12 + Math.sin(t * 83) * shake * .5, pos.z); cam.lookAt(look);
    }
  };
  return C;
}
