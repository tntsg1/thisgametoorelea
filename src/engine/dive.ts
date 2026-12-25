// 镜头在水下。海面以下的雾、阳光和海床的颜色都由 lighting.ts 里的 air()、skyAt() 接过去，所有材质自动生效；这里管开关和共用参数。
// 能下潜的范围和海床的高度在 src/shared/abyss.ts。
import * as THREE from 'three';
import type { CameraState } from '../../contracts/world.ts';
import { dive } from '../shared/abyss.ts';
import { len, scale } from '../shared/vec.ts';

/** x：1 镜头在水下；y：镜头离海面多深（米） */
export const DU = { uDive: { value: new THREE.Vector4() } };
/** 光在水里：SEA_C 每米被吸收和散开的比例（决定能看多远），SEA_K 日光每往下一米减弱的比例，SEA_A 从海面往深水里看的颜色（和 water.ts 里深海的 wc 是同一个数，穿过海面前后才接得上） */
export const DIVE_GLSL = /* glsl */`
uniform vec4 uDive;const vec3 SEA_C=vec3(.0125,.0033,.0024),SEA_K=vec3(.056,.0172,.0128),SEA_A=vec3(.0016,.0058,.0135);
/** 离海面多深（米），水上为负 */
float seaD(vec3 rel){float a=dot(rel,uCU);return uDive.y-a-(dot(rel,rel)-a*a)/(2.*RE);}
/** 从深 y 米处沿 d 走 s 米，沿途水体散射进来的光。g 每走一米深多少，E 海面下的照度，Lw 水里太阳的方向 */
vec3 seaL(vec3 d,float y,float s,float g,vec3 E,vec3 Lw){vec3 k=SEA_C+SEA_K*g,a=exp(-SEA_K*y),b=exp(-min(SEA_K*max(0.,y+g*s)+SEA_C*s,vec3(80.))),q=mix((a-b)/mix(vec3(1e-6),k,step(vec3(1e-6),abs(k))),a*s,step(abs(k*s),vec3(1e-3)));
 return SEA_A*(SEA_C+SEA_K)*E*q*(1.+2.4*pow(max(0.,dot(d,Lw)),7.)*exp(-y/45.));}`;

export class Dive {
  /** 镜头在水下 */ on = false; /** 离海面多深（米） */ depth = 0;
  /** 每帧在放好镜头以后调用。dry：镜头在挖开的剖面里，那里没有水 */
  update(c: CameraState, dry: boolean): boolean {
    const was = this.on; this.on = !dry && c.alt < 0 && c.alt > -4000 && dive(scale(c.pos, 1 / len(c.pos))) > 0; this.depth = this.on ? -c.alt : 0; DU.uDive.value.set(this.on ? 1 : 0, this.depth, 0, 0); return was !== this.on;
  }
}
