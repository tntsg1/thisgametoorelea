// 地图线条、大字、势力色画在后期处理之后，颜色不受曝光和昼夜影响。这里读场景深度，判断有没有被地形或建筑挡住。
import * as THREE from 'three';
/** 引擎每帧填好：场景深度（反向无穷远）、一个输出像素的大小、近平面 */
export const OVER = { tDepth: { value: null as THREE.Texture | null }, uPx: { value: new THREE.Vector2(1, 1) }, uNear: { value: .15 } };
/** seen(z)：z 是视线方向的米数，没被挡住时为 1 */
export const OVER_GLSL = /* glsl */`uniform sampler2D tDepth;uniform vec2 uPx;uniform float uNear;float seen(float z){float d=texture2D(tDepth,gl_FragCoord.xy*uPx).r;return d<=0.?1.:1.-smoothstep(1.,1.012,z*d/uNear);}`;
