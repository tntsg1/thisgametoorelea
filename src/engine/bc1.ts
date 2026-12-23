// 在显卡上把一张 RGBA8 贴图（含各级缩小图）编码成 BC1，占用降到八分之一。只在载入时运行一次。
import * as THREE from 'three';
import { Pass } from './gl.ts';
const FS = Pass.once(/* glsl */`precision highp float;precision highp int;uniform sampler2D s;uniform int L;layout(location=0) out highp uvec4 o;
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(1e-6)),vec3(1./2.4))-.055,step(vec3(.0031308),c));}
uvec3 q565(vec3 c){return uvec3(clamp(c,0.,1.)*vec3(31.,63.,31.)+.5);}
vec3 d565(uvec3 q){return vec3(q)/vec3(31.,63.,31.);}
void main(){ivec2 b=ivec2(gl_FragCoord.xy)*4,m=textureSize(s,L)-1;vec3 c[16],a=vec3(0),lo=vec3(9),hi=vec3(-9);for(int i=0;i<16;i++){c[i]=enc(texelFetch(s,min(b+ivec2(i&3,i>>2),m),L).rgb);a+=c[i];lo=min(lo,c[i]);hi=max(hi,c[i]);}a/=16.;
 // 主轴：协方差矩阵幂迭代
 vec3 x=vec3(0),y=vec3(0);for(int i=0;i<16;i++){vec3 d=c[i]-a;x+=d*d;y+=d*d.yzx;}vec3 v=hi-lo+1e-5;for(int k=0;k<5;k++){v=vec3(x.x*v.x+y.x*v.y+y.z*v.z,y.x*v.x+x.y*v.y+y.y*v.z,y.z*v.x+y.y*v.y+x.z*v.z);v/=max(1e-9,max(abs(v.x),max(abs(v.y),abs(v.z))));}
 v=dot(v,v)>1e-6?normalize(v):vec3(.577);float t0=9.,t1=-9.;for(int i=0;i<16;i++){float t=dot(c[i]-a,v);t0=min(t0,t);t1=max(t1,t);}vec3 e0=a+v*t1,e1=a+v*t0;
 // 先按端点取索引，再用最小二乘修正端点，做两轮
 uint best=0u;uvec3 q0=q565(e0),q1=q565(e1);
 for(int r=0;r<3;r++){vec3 p0=d565(q0),p1=d565(q1),d=p0-p1;float dd=dot(d,d);uint ix=0u;float aa=0.,bb=0.,ab=0.;vec3 ax=vec3(0),bx=vec3(0);
  for(int i=0;i<16;i++){float t=dd>0.?clamp(dot(c[i]-p1,d)/dd,0.,1.):1.;int k=int(t*3.+.5);float w=float(k)/3.;ix|=(k==3?0u:k==0?1u:k==2?2u:3u)<<uint(i*2);aa+=w*w;bb+=(1.-w)*(1.-w);ab+=w*(1.-w);ax+=w*c[i];bx+=(1.-w)*c[i];}
  best=ix;float det=aa*bb-ab*ab;if(r==2||det<1e-4)break;q0=q565((ax*bb-bx*ab)/det);q1=q565((bx*aa-ax*ab)/det);}
 uint a0=q0.r<<11|q0.g<<5|q0.b,a1=q1.r<<11|q1.g<<5|q1.b;if(a0<a1){uint z=a0;a0=a1;a1=z;best^=0x55555555u;}else if(a0==a1)best=0u;
 o=uvec4(a0,a1,best&65535u,best>>16);}`);
/** 成功时返回压缩贴图并释放原图；显卡不支持时原样返回 */
export async function toBC1(r: THREE.WebGLRenderer, src: THREE.WebGLRenderTarget): Promise<THREE.Texture> {
  const gl = r.getContext() as WebGL2RenderingContext, ext = gl.getExtension('WEBGL_compressed_texture_s3tc_srgb'), { width: w, height: h } = src; if (!ext || w % 4 || h % 4) return src.texture;
  const levels = Math.floor(Math.log2(Math.max(w, h))) + 1, rt = new THREE.WebGLRenderTarget(w / 4, h / 4, { format: THREE.RGBAIntegerFormat, type: THREE.UnsignedShortType, internalFormat: 'RGBA16UI', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
  const p = new Pass(FS, { s: { value: src.texture }, L: { value: 0 } }), size = (i: number) => [Math.max(1, w >> i), Math.max(1, h >> i)], blocks = (i: number) => size(i).map(v => Math.ceil(v / 4)), at: number[] = []; let total = 0; for (let i = 0; i < levels; i++) { at.push(total); const [a, b] = blocks(i); total += a * b * 8; }
  const pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, total, gl.STREAM_READ); let ok = true;
  for (let i = 0; i < levels && ok; i++) { const [a, b] = blocks(i); p.u.L.value = i; rt.viewport.set(0, 0, a, b); p.run(r, rt); if (!i) ok = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE) === gl.UNSIGNED_SHORT; if (ok) gl.readPixels(0, 0, a, b, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, at[i]); }
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); rt.dispose(); p.dispose(); if (!ok) { gl.deleteBuffer(pbo); return src.texture; }
  const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!; gl.flush(); await new Promise<void>(done => { const t = () => { const s = gl.clientWaitSync(f, 0, 0); if (s === gl.TIMEOUT_EXPIRED) setTimeout(t, 4); else done(); }; t(); }); gl.deleteSync(f);
  const data = new Uint8Array(total); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, data); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(pbo);
  const fmt = ext.COMPRESSED_SRGB_S3TC_DXT1_EXT, t = gl.createTexture()!, T = gl.TEXTURE_2D, st = r.state as any; st.bindTexture(T, t); st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); st.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texStorage2D(T, levels, fmt, w, h);
  for (let i = 0; i < levels; i++) { const [a, b] = size(i), [c, d] = blocks(i); gl.compressedTexSubImage2D(T, i, 0, 0, a, b, fmt, data.subarray(at[i], at[i] + c * d * 8)); }
  const o = src.texture, wrap = (v: number) => v === THREE.RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE, an = gl.getExtension('EXT_texture_filter_anisotropic'); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, wrap(o.wrapS)); gl.texParameteri(T, gl.TEXTURE_WRAP_T, wrap(o.wrapT)); if (an) gl.texParameterf(T, an.TEXTURE_MAX_ANISOTROPY_EXT, o.anisotropy);
  st.unbindTexture?.(); src.dispose(); return new THREE.ExternalTexture(t as any);
}
