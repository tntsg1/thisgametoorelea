// 大荒漠剖面的几何清单，由 Worker 调用。键是规格的 id。规格见 index.ts。
import { layers } from '../lx/layer.ts';
import { raise } from '../raise.ts';
import { JIZUO } from './base.spec.ts';
import { anchor, command, tension } from './low.ts';
import { freight, launch, power } from './mid.ts';
import { council, exchange, passenger } from './up.ts';
import { S0 } from './v0.ts';
import { b2, front } from './v0a.ts';
import { middle } from './v0b.ts';
import { deepEnd } from './v0c.ts';
import { LETU } from './v13.ts';
import { abyss, ends, people, sky, towers } from './v13city.ts';
import { bottom } from './v13core.ts';
import { gate, look } from './v13gate.ts';
import { hub, street } from './v13hub.ts';
import { balls, struts, tubes, walks } from './v13park.ts';
import { YY } from './yy.ts';
import { cellarYY, west } from './yya.ts';
import { station } from './yyb.ts';
export const HMBUILD: Record<string, ReturnType<typeof raise>> = {
  jizuo: raise(JIZUO, { 锚室: anchor, 张力层: tension, 指挥室: command, 动力层: power, 货运厅: freight, 发车井: launch, 旅客厅: passenger, 交易所: exchange, 议事厅: council }, 502, { tidy: layers }),
  v0: raise(S0, { B2: b2, 主层: k => { k.cell = 48; k.parted = true; front(k); middle(k); deepEnd(k); } }, 506, { tidy: layers }),
  yydi: raise(YY, { B1: cellarYY, 站: k => { k.cell = 48; k.parted = true; west(k); station(k); } }, 898, { tidy: layers }),
  v13: raise(LETU, { 大门: gate, 落地窗: look, 乐土: k => { k.cell = 200; k.parted = true; towers(k); sky(k); ends(k); abyss(k); struts(k); walks(k); tubes(k); balls(k); people(k); }, 街区: street, 枢纽: hub, 最深处: bottom }, 987, { tidy: layers }),
};
