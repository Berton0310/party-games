// 角色的玩具質感。整隻一個材質，種類存在頂點的 _mat：0 霧面 1 亮面 2 金屬 3 發光 4 果凍（tools/people.py 的 .k()）
// 場景裡沒有環境貼圖，金屬的反光是用面的方向算出來的假天空。舊模型沒有 _mat，會當成霧面
import { MeshLambertMaterial } from 'three';
export const toy = new MeshLambertMaterial({ vertexColors: true });
toy.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _mat; varying float vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = _mat;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMat;').replace('#include <opaque_fragment>', `
    vec3 V = normalize(vViewPosition), M = normalize(normal), C = diffuseColor.rgb; float rim = pow(1. - saturate(dot(M, V)), 3.), hi = saturate(dot(M, normalize(normalize(vec3(-.45, .75, .6)) + V))), spot = smoothstep(.25, .6, pow(hi, 70.));
    outgoingLight += C * (.14 + .5 * rim);
    if (vMat > 3.5) outgoingLight = mix(outgoingLight * 1.05, C * 1.5 + .12, rim * .8 + .25 * saturate(-M.y)) + spot * .8;
    else if (vMat > 2.5) outgoingLight = C * (1.75 - .5 * rim) + .12 * (1. - rim);
    else if (vMat > 1.5) { float up = reflect(-V, M).y; outgoingLight = C * (.66 + smoothstep(-.15, .05, up) * .52 + smoothstep(.35, .75, up) * .57 + .5 * rim) + vec3(1., .98, .94) * smoothstep(.2, .5, pow(hi, 70.)) * .9; }
    else if (vMat > .5) outgoingLight += spot * .75 + pow(hi, 12.) * .1 + rim * .18;
    #include <opaque_fragment>`);
};
// 頭頂有多高：剉冰、魔女帽比別人高，皇冠和名字要跟著往上
const tops = new WeakMap();
export function topOf(model) {
  if (tops.has(model)) return tops.get(model); let top = 0;
  model.traverse(o => { const p = o.isMesh && o.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i)) < .3) top = Math.max(top, p.getY(i)); });
  tops.set(model, top); return top;
}
