// 剖面沿线的地面有多高：用山坡自己的地形函数算，断面的上沿才和地面接得上。只在 Worker 里用。
import { slope } from '../../scenes/city/sites/xueshan/land.ts';
import { out } from './xs.plan.ts';
const h0 = slope(...out(215, 0));
/** 剖面坐标 (x, z) 处的地面，相对洞口高多少米 */
export const ground = (x: number, z: number): number => slope(...out(x, z)) - h0;
