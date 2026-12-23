// 立方体球面：face 0-5，u/v ∈ [-1,1]，心射投影，与 SiteFrame 的平面坐标同类，直线仍是直线。
import { R, type V3 } from '../shared/geo.ts';
export const FACES: [V3, V3, V3][] = [ // [法向, u 轴, v 轴]，u × v = 法向
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];
export function faceDir(f: number, u: number, v: number, out: V3 = [0, 0, 0]): V3 {
  const [n, a, b] = FACES[f]; for (let i = 0; i < 3; i++) out[i] = n[i] + a[i] * u + b[i] * v; const l = Math.hypot(out[0], out[1], out[2]); out[0] /= l; out[1] /= l; out[2] /= l; return out;
}
/** 地块网格每边格数（偶数，父子两级才能对齐） */ export const MESH = 48;
/** 属性贴图每边格数，是网格的两倍；四周各多一圈供双线性取样 */ export const MAP = MESH * 2, MAPW = MAP + 3;
/** 道路贴图边长与四周留边（像素），留边避免缩小取样时在地块边界露缝 */ export const OVL = 512, GUT = 6;
/** 贴图坐标按这个周期取余，保证相邻地块连续且单精度够用（米） */ export const P1 = 4096, P2 = 4194304;
/** 等角化的面内坐标（米）：材质贴图用它，面内伸缩不超过三成 */
export const warpU = (u: number) => Math.atan(u) * R;
