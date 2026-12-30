// 剖面沿线的地面有多高：用沙坑场地自己的地形函数算，断面的上沿才和地面接得上。只在 Worker 里用。
import { height } from '../../scenes/city/sites/shachao/land.ts';
import { AT, REF } from './dk.plan.ts';
const h0 = height(AT.x + REF[0], AT.z + REF[1]);
/** 剖面坐标 (x, z) 处的地面，相对量高度的那一点高多少米 */
export const ground = (x: number, z: number): number => height(AT.x + x, AT.z + z) - h0;
