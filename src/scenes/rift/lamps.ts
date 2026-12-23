// 灯和灯照亮的地面。谷底照不到太阳，半山腰以下的路灯昼夜常亮（447 章，转述），所以每盏灯自己带着“白天亮不亮”的标记。
import * as THREE from 'three';
import { LU } from '../../engine/lighting.ts';
import { COMMON } from '../../engine/shared.ts';
import { EMIT } from '../../shared/style.ts';

const tint = () => ({ value: new THREE.Vector3(...EMIT.life.map(v => v ** 1.35)) });
/** 光点。aI 正数昼夜常亮，负数只在夜里亮；绝对值是发光面积乘亮度，按像素覆盖的面积折算，远近亮度一致 */
export const lampPoints = (cut = true) => new THREE.ShaderMaterial({ uniforms: { ...LU, uPx: { value: 1e-3 }, uTint: tint(), uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */`
#include <common>
attribute float aI;uniform float uPx;varying float vI,vD;varying highp vec3 eRel;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float D=max(-mv.z,1.),p=uPx*D,s=clamp(mix(.62,1.5,smoothstep(120.,900.,D))/p,2.2,22.);vD=step(0.,aI);vI=min(abs(aI)*.55/(p*p*s*s*.2)*(1.+5.*smoothstep(14000.,55000.,D)/* 从高空看：几万盏灯汇成一片，按长曝光补亮 */),5.);mv.z+=min(D*.012,40.);eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_PointSize=s;gl_Position=projectionMatrix*mv;}`,
  fragmentShader: /* glsl */`
uniform vec3 uTint;uniform float uK;varying float vI,vD;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q),on=mix(nightF(normalize(eRel+uCam)),1.,vD);if(r>1.||on<=0.${cut ? '||cutAway(eRel)' : ''})discard;gl_FragColor=vec4(uTint*vI*on*uK*(exp(-r*9.)+.10*(1.-r)*(1.-r))*airT(eRel),1.);}` });
/** 光斑：贴在地面上的一片暖光，按灯高算衰减。只给挖开的能源储备用：那是地下，灯昼夜都亮，引擎的灯光照明只在夜里、只管地面。别处的灯都交给引擎 */
export const lampPools = (cut = true) => new THREE.ShaderMaterial({ uniforms: { ...LU, uTint: tint(), uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  vertexShader: /* glsl */`
#include <common>
attribute vec4 aP;attribute float aD;varying vec2 vQ;varying float vD,vK;varying highp vec3 eRel;
void main(){vQ=position.xz;vD=aD;vec4 mv=modelViewMatrix*vec4(aP.xyz+vec3(position.x,0.,position.z)*aP.w,1.);float D=-mv.z;vK=mix(.022,.062,smoothstep(90.,700.,D));/* 贴近时压低，路面的纹理要看得见 */mv.xyz*=1.-min(.004,.6/max(D,1.));eRel=(mv.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);gl_Position=projectionMatrix*mv;}`,
  fragmentShader: /* glsl */`
uniform vec3 uTint;uniform float uK;varying vec2 vQ;varying float vD,vK;varying highp vec3 eRel;
${COMMON}
#include <lighting>
void main(){float r=dot(vQ,vQ);float on=mix(nightF(normalize(eRel+uCam)),1.,step(0.,vD));if(r>1.||on<=0.${cut ? '||cutAway(eRel)' : ''})discard;float k=pow(1.+r*9.,-1.5)*(1.-r)*(1.-r);gl_FragColor=vec4(uTint*k*on*uK*vK*airT(eRel),1.);}` });
