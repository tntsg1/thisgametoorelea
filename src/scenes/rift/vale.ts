// 谷内日照：只有正午有太阳照到下方，半山腰以下的路灯昼夜常亮（447 章，转述）。
// 山谷是东西走向，按真实太阳算，早晚的阳光会顺着谷口一直照进来，和书里对不上。所以给裂谷自己的材质加一条日照线：
// 太阳正南时阳光落到谷底，偏离正午后阴影沿两壁往上爬，很快过半山腰，傍晚只剩坡顶还有太阳。线的高度和爬升快慢是推测。
import * as THREE from 'three';
import { MID, RIM, YARD } from './plan.ts';

const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 阴影线的海拔。e 是太阳方向的东西分量（绝对值）：正午 0，差一小时约 .26，差两小时约 .5 */
export const sunLine = (e: number) => YARD - 60 + (MID - YARD + 60) * ss(.12, .34, Math.abs(e)) + (RIM - 50 - MID) * ss(.34, .95, Math.abs(e));

/** 引擎光照里要接上的两句，换了写法就接不上，tests/scenes/rift 里有一项专门检查 */
export const HOOK = { sun: 'directLight.color=es.sun;', sky: 'irradiance+=e_skyDif(eN,eUp,es,vec3(.16,.15,.13))*eAo' };
const PARS = /* glsl */`uniform vec3 uVP,uVX,uVY;uniform vec2 uVL;
// 返回直射光、天光各剩多少。巨门以外不受影响
vec2 vale(vec3 rel){float x=uVP.x+dot(rel,uVX),y=uVP.y+dot(rel,uVY),in_=smoothstep(5.,60.,x);
 float lit=smoothstep(uVL.x-20.,uVL.x+20.,y+12.*sin(x*.011)+6.*sin(x*.037+1.));
 return vec2(mix(1.,lit,in_),mix(1.,mix(.5,1.,smoothstep(${YARD}.,${RIM - 60}.,y)),in_*uVL.y));}
`;
export class Vale {
  readonly key = 'vale'; private U = { uVP: { value: new THREE.Vector3() }, uVX: { value: new THREE.Vector3(1, 0, 0) }, uVY: { value: new THREE.Vector3(0, 1, 0) }, /** 阴影线海拔、谷底天光变暗的程度 */ uVL: { value: new THREE.Vector2(-1e4, 0) } };
  /** p 是镜头的场地坐标，B 是当地的东、上、南，sun 指向太阳 */
  update(p: ArrayLike<number>, B: ArrayLike<number>, sun: ArrayLike<number>) {
    const U = this.U, e = Math.abs(B[0] * sun[0] + B[1] * sun[1] + B[2] * sun[2]), up = B[3] * sun[0] + B[4] * sun[1] + B[5] * sun[2];
    U.uVP.value.set(p[0], p[1], p[2]); U.uVX.value.set(B[0], B[1], B[2]); U.uVY.value.set(B[3], B[4], B[5]); U.uVL.value.set(sunLine(e), /* 夜里的天光不归它管 */ ss(.12, .34, e) * ss(-.05, .1, up));
  }
  patch = (s: THREE.WebGLProgramParametersWithUniforms) => { Object.assign(s.uniforms, this.U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS).replace(HOOK.sun, 'vec2 eVl=vale(eRel);directLight.color=es.sun*eVl.x;').replace(HOOK.sky, HOOK.sky + '*eVl.y'); };
}
