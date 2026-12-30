// 落霞行省地下剖面的几何清单，由 Worker 调用。键是规格的 id。规格见 index.ts。
import { layers } from '../lx/layer.ts';
import { raise, type Draw } from '../raise.ts';
import { d1 } from './d1.ts';
import { f1 } from './f1.ts';
import { f2 } from './f2.ts';
import { g1 } from './g1.ts';
import { g2 } from './g2.ts';
import { b1 } from './h1.ts';
import { b2 } from './h2.ts';
import { b3 } from './h3.ts';
import { p1 } from './p1.ts';
import { p2 } from './p2.ts';
import { p3 } from './p3.ts';
import { p4 } from './p4.ts';
import { S1 } from './s1.ts';
import { S2 } from './s2.ts';
import { S3 } from './s3.ts';
import { S4 } from './s4.ts';
import { S5 } from './s5.ts';
import { YANGLIU } from './yl.ts';
import { SHACHAO } from './dk.ts';
import { brokenPipe, breach } from './dk1.ts';
import { mainPipe } from './yl1.ts';
import { damIn, hall } from './yl2.ts';
const up = (s: Parameters<typeof raise>[0], parts: Record<string, Draw>, seed: number) => raise(s, parts, seed, { tidy: layers });
export const LBUILD: Record<string, ReturnType<typeof raise>> = { haojiaobao: up(S1, { B1: b1, B2: b2, B3: b3 }, 495),
  shiluo: up(S2, { 坑口: p1, 竖井: p2, 坑底: p3, 爆坑: p4 }, 446),
  luodong: up(S3, { 洞穴: d1 }, 449),
  yingbao: up(S4, { B1: f1, B2: f2 }, 492),
  xsdong: up(S5, { B1: g1, B2: g2 }, 452),
  yangliu: up(YANGLIU, { 河堤: damIn, 净化大厅: hall, 主管: mainPipe }, 502),
  shachao: up(SHACHAO, { 断口: breach, 主管: brokenPipe }, 529) };
