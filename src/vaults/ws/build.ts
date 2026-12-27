// 大荒漠剖面的几何清单，由 Worker 调用。键是规格的 id。规格见 index.ts。
import { layers } from '../lx/layer.ts';
import { raise } from '../raise.ts';
import { JIZUO } from './base.spec.ts';
import { anchor, command, tension } from './low.ts';
import { freight, launch, power } from './mid.ts';
import { council, exchange, passenger } from './up.ts';
export const HMBUILD: Record<string, ReturnType<typeof raise>> = {
  jizuo: raise(JIZUO, { 锚室: anchor, 张力层: tension, 指挥室: command, 动力层: power, 货运厅: freight, 发车井: launch, 旅客厅: passenger, 交易所: exchange, 议事厅: council }, 502, { tidy: layers }),
};
