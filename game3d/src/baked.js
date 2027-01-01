// 預先算好的柔光：材質要怎麼讀光照圖
import * as THREE from 'three';
// 光照圖已含天空光與反射光，所以把環境貼圖的漫射關掉，只留反光
export function bakedLight(m, emis = 0) {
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
