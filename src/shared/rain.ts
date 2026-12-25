// 热带雨林带：百越行省和它周围的热带陆地。树比别处高、分层、颜色更深更饱和。地面着色器和植被按同一个公式取程度（0–1）。
// 依据：百越全省都是雨林，战前的城市几乎全被森林吃掉（630、667）。边界是推测，都落在海上；北边在中南半岛上慢慢过渡，不碰海涯。
import { smooth } from './noise.ts';
export const RAIN = { n: [19, 13], s: [-12, -8], w: [88, 91], e: [160, 154], /** 南部海域的岛最北到十六度六，这一段海上雨林带往北多伸一截，两边不碰大陆 */ sea: { w: [110.2, 111], e: [119.9, 119.1], n: [18.5, 17.7] } } as const;
export const rainAt = (lon: number, lat: number): number => Math.max(1 - smooth(RAIN.n[1], RAIN.n[0], lat), (1 - smooth(RAIN.sea.n[1], RAIN.sea.n[0], lat)) * smooth(RAIN.sea.w[0], RAIN.sea.w[1], lon) * (1 - smooth(RAIN.sea.e[1], RAIN.sea.e[0], lon))) * smooth(RAIN.s[0], RAIN.s[1], lat) * smooth(RAIN.w[0], RAIN.w[1], lon) * (1 - smooth(RAIN.e[1], RAIN.e[0], lon));
const rad = (a: number) => (a * Math.PI / 180).toFixed(5);
/** 着色器里的同一个公式，p 是弧度的经纬度 */
export const RAIN_GLSL = /* glsl */`float rainF(vec2 p){return max(1.-smoothstep(${rad(RAIN.n[1])},${rad(RAIN.n[0])},p.y),(1.-smoothstep(${rad(RAIN.sea.n[1])},${rad(RAIN.sea.n[0])},p.y))*smoothstep(${rad(RAIN.sea.w[0])},${rad(RAIN.sea.w[1])},p.x)*(1.-smoothstep(${rad(RAIN.sea.e[1])},${rad(RAIN.sea.e[0])},p.x)))*smoothstep(${rad(RAIN.s[0])},${rad(RAIN.s[1])},p.y)*smoothstep(${rad(RAIN.w[0])},${rad(RAIN.w[1])},p.x)*(1.-smoothstep(${rad(RAIN.e[1])},${rad(RAIN.e[0])},p.x));}`;
