// 全部着色器共用的参数。对象引用不变，只改 value，所以每帧更新一次就对所有材质生效。
import * as THREE from 'three';
export const U = {
  /** 指向太阳（世界坐标） */ uSun: { value: new THREE.Vector3(0, 0, 1) }, /** 大气层外的阳光辐照度 */ uSunE: { value: new THREE.Vector3(3.7, 3.6, 3.5) },
  /** 镜头世界坐标（米） */ uCam: { value: new THREE.Vector3() }, uTime: { value: 0 },
  /** 像素张角：距离乘它得到像素对应的米数 */ uPix: { value: .001 },
};
/** 太空和远处的云画在多高的球壳上（米）：五十公里以下、三百公里以上，中间过渡 */
export const SHELL_H = [3000, 9000];
/** 远处水面最多朝镜头挪多少米，高度分界同上。必须小于云的高度，否则海会挡住云 */
export const LIFT = [1800, 6000];
export const COMMON = /* glsl */`
#ifndef PI
#define PI 3.14159265359
#endif
#define RE 6371000.
uniform vec3 uSun,uSunE,uCam;uniform float uTime,uPix;
float sat(float x){return clamp(x,0.,1.);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
`;
