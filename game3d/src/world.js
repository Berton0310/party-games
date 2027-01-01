// 場景：賽道（柔光預先算好）、天空、雲海、遠山、天燈、巨大木頭人
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import stage from '../assets/stage.glb';
import lmStage from '../assets/light_stage.webp';
import lmGiant from '../assets/light_giant.webp';
import dots from '../assets/pat_dots.webp';
import chev from '../assets/pat_chev.webp';

export const SUN = new THREE.Vector3(-.55, 1, -.5).normalize();
const SKY = `vec3 sky(vec3 d){ float h=d.y; vec3 c=mix(vec3(1.,.72,.50),vec3(.16,.62,.98),smoothstep(-.03,.17,h)); c=mix(c,vec3(.02,.20,.80),smoothstep(.12,.8,h));
  c=mix(c,vec3(.10,.28,.85),smoothstep(0.,-.3,h)); float s=max(0.,dot(d,normalize(vec3(-.55,1.,-.5)))); return c+vec3(1.,.9,.7)*(pow(s,350.)*3.+pow(s,10.)*.10); }`;
const ROUGH = { floorA: .5, floorB: .5, start: .45, startB: .45, white: .4, check: .4, coral: .28, cream: .3, base: .45, band: .35, teal: .3, grass: .85, soil: .9, leaf: .7, leaf2: .7, trunk: .8, lantern: .4, gold: .25, rope: .8, bark: .75, bark2: .75, wood: .55, ring: .6, dark: .6, eyew: .18, cheek: .5, stone: .8 };

// 光照圖已含天空光與反射光，所以把環境貼圖的漫射關掉，只留反光
function bakedLight(m, emis = 0) {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps
      .replace('lightMapTexel.rgb * lightMapIntensity', 'lightMapTexel.rgb * lightMapTexel.rgb * 2. * 3.14159 * lightMapIntensity')
      .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', ''))
      .replace('#include <aomap_fragment>', SATURATE)
      .replace('#include <opaque_fragment>', `{ float f = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 4.); outgoingLight += (diffuseColor.rgb * .5 + .06) * f * saturate(normal.y * .6 + .5); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'baked';
}

// 暗部不發灰：讓陰影裡的顏色保持飽和
export const SATURATE = `#include <aomap_fragment>
      { float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) + .001; reflectedLight.indirectDiffuse *= mix(vec3(1.), diffuseColor.rgb / mx, .45); }`;

export async function buildWorld(scene, renderer, aniso) {
  const tl = new THREE.TextureLoader();
  const load = async (u, ch) => { const t = await tl.loadAsync(u); t.flipY = false; t.channel = ch; t.anisotropy = aniso; return t; };
  const [LS, LG, PD, PC, g] = await Promise.all([load(lmStage, 1), load(lmGiant, 1), load(dots, 0), load(chev, 0),
    new GLTFLoader().parseAsync(stage.buffer.slice(stage.byteOffset, stage.byteOffset + stage.byteLength), '')]);
  for (const t of [PD, PC]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; }
  const giant = new THREE.Group(), world = {};
  const nodes = [...g.scene.children];
  for (const n of nodes) {
    const big = n.name.startsWith('Giant');
    n.traverse(o => {
      if (!o.isMesh) return; const name = o.material.name, c = o.material.color; let m;
      if (name === 'iris') m = world.iris = new THREE.MeshStandardMaterial({ color: '#4a2a22', emissive: '#ff1f1f', emissiveIntensity: 0, roughness: .2 });
      else if (name === 'glyph') m = world.glyph = new THREE.MeshStandardMaterial({ color: c, emissive: '#5dff7a', emissiveIntensity: 0, roughness: .4 });
      else {
        m = new THREE.MeshStandardMaterial({ color: c, roughness: ROUGH[name] ?? .5, lightMap: big ? LG : LS, lightMapIntensity: .5, envMapIntensity: .8 });
        if (name.startsWith('floor')) m.map = name === 'floorA' ? PD : PC; if (name.startsWith('start')) m.map = PD;
        if (name === 'lantern') { m.emissive.set('#ff3a1a'); m.emissiveIntensity = .55; }
        bakedLight(m);
      }
      o.material = m; o.castShadow = o.receiveShadow = true; if (/^(floor|start|white|check|base|band|grass|soil|rope|stone)/.test(name)) o.castShadow = false;
    });
    if (big) giant.add(n); else scene.add(n);
  }
  giant.position.set(0, 1.1, 53); scene.add(giant); world.giant = giant;

  // 眼睛的紅色光束
  const bg = new THREE.CylinderGeometry(.35, 4.6, 46, 24, 1, true); bg.translate(0, -23, 0); bg.rotateX(Math.PI / 2 + .09);
  world.beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } },
    vertexShader: 'varying float d; varying vec3 n,v; void main(){ d=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader: 'uniform float a; varying float d; varying vec3 n,v; void main(){ float f=abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(1.,.16,.12,1.)*a*pow(d,1.6)*f*f*.55; }' });
  world.beams = [-1, 1].map(s => { const b = new THREE.Mesh(bg, world.beam); b.position.set(s * .95, 5.5, -3.3); b.visible = false; giant.add(b); return b; });

  // 天空
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; ${SKY} void main(){ gl_FragColor=vec4(sky(normalize(d)),1.);
      #include <colorspace_fragment>
 }` }));
  dome.renderOrder = -1; scene.add(dome); world.dome = dome;
  // 反光用的環境：同一片天空加兩片柔光板，亮面才有漂亮的高光
  const es = new THREE.Scene(), d2 = dome.clone(); d2.scale.setScalar(.2); es.add(d2);
  const pan = (x, y, z, w, h, k) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * .96), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); es.add(p); };
  pan(-22, 26, -20, 22, 16, 5); pan(26, 18, 10, 10, 22, 3); pan(0, 16, 34, 30, 7, 2.2);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .015, .1, 300).texture; scene.environmentIntensity = .62; pm.dispose();

  // 遠山
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77), hills = [];
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * Math.PI * 2 + rnd() * .15, far = i % 2, r = far ? 250 + rnd() * 50 : 165 + rnd() * 35, h = (far ? 62 : 32) * (.6 + rnd() * .8), w = (far ? 46 : 32) * (.7 + rnd() * .6);
    const e = new THREE.SphereGeometry(1, far ? 30 : 64, far ? 14 : 26, 0, Math.PI * 2, 0, Math.PI / 2), p = e.attributes.position, col = [];
    const lo = new THREE.Color(far ? '#7cc0fa' : '#6ccfc0'), hi = new THREE.Color(far ? '#3f74e0' : '#109a6a'), c = new THREE.Color();
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); const x = p.getX(k), z = p.getZ(k), th = Math.atan2(z, x), b = far ? 0 : .045 * Math.abs(Math.sin(th * 13 + y * 7) * Math.sin(y * 17 + th * 3)) * Math.min(1, (1 - y) * 8); p.setXYZ(k, x * (1 + .07 * Math.sin(y * 9 + i) + b), Math.pow(y, 1.25) * (1 + b), z * (1 + b)); }
    e.computeVertexNormals(); const nn = e.attributes.normal;
    for (let k = 0; k < p.count; k++) { c.lerpColors(lo, hi, Math.pow(Math.max(0, p.getY(k)), .6)); c.multiplyScalar(.72 + .5 * Math.max(-.3, nn.getX(k) * SUN.x + nn.getY(k) * SUN.y + nn.getZ(k) * SUN.z)); col.push(c.r, c.g, c.b); }
    e.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); e.scale(w, h, w); e.translate(Math.cos(a) * r, -24, 15 + Math.sin(a) * r); hills.push(e);
  }
  scene.add(new THREE.Mesh(mergeGeometries(hills), new THREE.MeshBasicMaterial({ vertexColors: true })));

  // 雲海
  const cm = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } },
    vertexShader: 'uniform float t; varying vec3 n,w; void main(){ vec4 p=instanceMatrix*vec4(position,1.); p.y+=sin(t*.35+p.x*.13+p.z*.09)*.5; p.x+=sin(t*.08+p.z*.05)*2.; n=normalize(mat3(instanceMatrix)*normal); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 n,w; void main(){ vec3 N=normalize(n); float l=dot(N,normalize(vec3(-.55,1.,-.5)))*.5+.5; vec3 c=mix(vec3(.16,.34,.86),vec3(.98,.93,.95),smoothstep(.18,.98,l));
      float r=pow(1.-abs(dot(N,normalize(cameraPosition-w))),2.); c=mix(c,vec3(.72,.86,1.),r*.45); float d=length(w-cameraPosition); c=mix(c,vec3(.50,.72,.98),smoothstep(50.,260.,d)*.8); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
 }` });
  const pts = [], M = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 230; i++) { const a = rnd() * 6.283, r = 30 + Math.pow(rnd(), .8) * 180, z = 20 + Math.sin(a) * r * 1.05, x = Math.cos(a) * r, k = 5 + rnd() * 7 + r * .055; pts.push([x, -17 - rnd() * 7 - (r < 60 ? 5 : 0), z, k * 1.35, k * .7, k]); }
  for (let i = 0; i < 9; i++) { const a = i * .7 + 2.0, r = 105 + rnd() * 40, y = 26 + rnd() * 26; for (let j = 0; j < 6; j++) pts.push([Math.cos(a) * r + (j - 2.5) * 5, y + rnd() * 2.5 - Math.abs(j - 2.5), 20 + Math.sin(a) * r, 5.2 + rnd() * 2, 3.6 + rnd() * 1.6 - Math.abs(j - 2.5) * .6, 5]); }
  const cl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), cm, pts.length); cl.frustumCulled = false;
  cl.geometry.setAttribute('normal', cl.geometry.attributes.position.clone());
  pts.forEach((p, i) => cl.setMatrixAt(i, M.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(p[3], p[4], p[5])))); scene.add(cl); world.cloud = cm;

  // 天燈
  const lp = [[.01, 1.5], [.45, 1.42], [.72, 1.1], [.74, .6], [.6, 0], [.52, -.05], [.01, 0]].map(p => new THREE.Vector2(...p));
  const lg = new THREE.LatheGeometry(lp.reverse(), 12);
  const lm = new THREE.ShaderMaterial({ vertexShader: 'varying float y; varying vec3 n; void main(){ y=position.y; n=normalMatrix*normal; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: `varying float y; varying vec3 n; void main(){ vec3 c=mix(vec3(1.,.72,.20),vec3(.95,.16,.05),smoothstep(0.,1.5,y)); c*=.85+.3*normalize(n).z; gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
 }` });
  const LN = 34, lan = new THREE.InstancedMesh(lg, lm, LN); lan.frustumCulled = false; scene.add(lan);
  const ld = Array.from({ length: LN }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (15 + rnd() * 48), z: 5 + rnd() * 95, y: rnd() * 46, s: 1 + rnd() * .9, v: .5 + rnd() * .6, p: rnd() * 9 }));
  const V = new THREE.Vector3(), SC = new THREE.Vector3(), E = new THREE.Euler();
  world.update = t => {
    cm.uniforms.t.value = t;
    ld.forEach((l, i) => { const y = (l.y + t * l.v) % 46 - 6; q.setFromEuler(E.set(.06 * Math.sin(t + l.p), t * .2 + l.p, .06 * Math.cos(t * .8 + l.p))); lan.setMatrixAt(i, M.compose(V.set(l.x + Math.sin(t * .3 + l.p), y, l.z), q, SC.setScalar(l.s * Math.min(1, (y + 6) / 4, (40 - y) / 5)))); });
    lan.instanceMatrix.needsUpdate = true;
  };
  return world;
}
