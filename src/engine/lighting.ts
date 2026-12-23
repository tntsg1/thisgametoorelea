// 光照：阳光、天光、阴影。地面着色器和 MeshStandardMaterial 共用这一段。
import * as THREE from 'three';
export const LIGHTING = /* glsl */`
vec3 skyE(vec3 N,vec3 up){float s=dot(up,uSun);float d=smoothstep(-.1,.25,s);return mix(vec3(.30,.27,.22),vec3(.55,.75,1.05),dot(N,up)*.5+.5)*d*1.1+vec3(.004,.006,.012);}
float D_ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
vec3 shade(vec3 alb,vec3 N,vec3 up,vec3 V,float rgh,float f0,float ao,vec3 rel){
 float nl=max(0.,dot(N,uSun)),s=dot(up,uSun);vec3 E=uSunE*smoothstep(-.02,.06,s);
 vec3 H=normalize(V+uSun);float a=rgh*rgh,nv=max(.05,dot(N,V)),nh=max(0.,dot(N,H)),vh=max(0.,dot(V,H)),k=a*.5;
 float sp=D_ggx(nh,a)*(f0+(1.-f0)*pow(1.-vh,5.))/(4.*mix(nl,1.,k)*mix(nv,1.,k)+1e-4);
 return alb/PI*(E*nl+skyE(N,up)*ao*PI*.32)+E*nl*sp;}
`;
(THREE.ShaderChunk as any).lighting = LIGHTING;
