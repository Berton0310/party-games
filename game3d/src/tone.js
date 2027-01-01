import * as THREE from 'three';
// 自訂色調：亮部柔和收斂但不褪色，中間調加一點對比和飽和
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 c ) {
  c *= toneMappingExposure; float p = max( c.r, max( c.g, c.b ) ), q = p < .6 ? p : .6 + .4 * ( 1. - exp( - ( p - .6 ) / .4 ) );
  c *= q / max( p, 1e-4 ); c = mix( c, vec3( q ), smoothstep( 1.2, 5., p ) * .6 );
  float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = max( mix( vec3( l ), c, 1.1 ), 0. ); return saturate( pow( c, vec3( 1.1 ) ) * 1.04 ); }`);
if (!THREE.ShaderChunk.tonemapping_pars_fragment.includes('smoothstep( 1.2')) console.error('色調函式沒有套用');
