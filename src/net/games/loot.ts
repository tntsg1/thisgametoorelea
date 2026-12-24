// 《协防区》里能带出来的东西：名字、价钱、稀有度，和每种容器里会出什么
import { h } from '../../ui/dom.ts';

export interface Loot { id: string; name: string; v: number; /** 稀有度 0–4 */ q: number; ic: string }
export const TIER = ['#d3dce6', '#4fc48d', '#4a8cff', '#a678ff', '#ffb43a'], TIER_NAME = ['普通', '优良', '稀有', '珍贵', '绝无仅有'];
/** 图标：24 格的细线 */
const IC: Record<string, string> = {
  chip: 'M7 7h10v10H7zM10 10h4v4h-4zM9 7V4M12 7V4M15 7V4M9 20v-3M12 20v-3M15 20v-3M7 9H4M7 12H4M7 15H4M20 9h-3M20 12h-3M20 15h-3', coil: 'M5 6h14M5 18h14M7 6c0 3 10 1 10 4s-10 1-10 4 10 1 10 4', can: 'M7 6c0-3 10-3 10 0v12c0 3-10 3-10 0zM7 6c0 3 10 3 10 0M7 11h10', med: 'M10 4h4v3l2 3v10H8V10l2-3zM8 13h8M12 14.5v4M10 16.5h4', bolt: 'M8 4h8l3 5-3 5H8L5 9zM10 14v7M14 14v7M10 17h4', doc: 'M6 3h9l3 3v15H6zM15 3v3h3M9 11h6M9 14h6M9 17h4', lens: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2', gear: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2', drive: 'M4 7h16v10H4zM7 14h2M12 14h5M4 11h16', head: 'M12 3c5 0 7 3 7 7 0 5-3 6-3 11H9v-3H6v-4H4l2-4c0-4 2-7 6-7zM11 9h4v4h-4z', tube: 'M9 3h6v3l-1 1v14h-4V7L9 6zM10 12h4', tag: 'M4 5h16v14H4zM7 9h5v6H7zM14 10h4M14 13h4', core: 'M12 3l8 5v8l-8 5-8-5V8zM12 3v7M20 8l-8 4-8-4M12 12v9'
};
export const icon = (k: string, c: string) => { const e = h('span', { class: 'ic' }); e.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="${c}" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"><path d="${IC[k] ?? IC.core}"/></svg>`; return e; };
const L = (q: number, ic: string, ...a: [string, number][]): Loot[] => a.map(([name, v]) => ({ id: name, name, v, q, ic }));
export const LOOT: Loot[] = [
  ...L(0, 'bolt', ['一盒螺栓', 260], ['生锈的扳手', 340]), ...L(0, 'can', ['过期罐头', 180], ['保温杯', 380], ['速食面', 220]), ...L(0, 'med', ['空药瓶', 150], ['止痛片', 520]), ...L(0, 'chip', ['旧电路板', 780]), ...L(0, 'tag', ['食堂饭卡', 300], ['访客证', 260]), ...L(0, 'doc', ['值班表', 210], ['保修单', 160]), ...L(0, 'coil', ['一卷铜线', 690]),
  ...L(1, 'coil', ['电感线圈', 2400]), ...L(1, 'med', ['凝血凝胶', 2150], ['抗辐射针剂', 2900]), ...L(1, 'gear', ['伺服电机', 3100], ['减压阀', 1900]), ...L(1, 'chip', ['电容组', 2650]), ...L(1, 'tag', ['工程师通行证', 1800]), ...L(1, 'doc', ['检修记录', 1600]), ...L(1, 'can', ['战前白酒', 3300]),
  ...L(2, 'lens', ['激光准直镜', 6400]), ...L(2, 'gear', ['液氦阀', 7100]), ...L(2, 'drive', ['加密硬盘', 8800], ['备份磁带', 5600]), ...L(2, 'tube', ['磁控管', 7600]), ...L(2, 'chip', ['电源控制器', 6900]), ...L(2, 'med', ['一箱纳米敷料', 8200]),
  ...L(3, 'head', ['仿生人记忆模块', 18600]), ...L(3, 'chip', ['点火控制板', 24500]), ...L(3, 'can', ['高纯氚瓶', 27800]), ...L(3, 'lens', ['铍反射镜', 21200]), ...L(3, 'drive', ['主控机日志', 16400]),
  ...L(4, 'coil', ['超导带材卷', 88000]), ...L(4, 'doc', ['站长手稿', 52000]), ...L(4, 'core', ['黑箱残片', 120000])
];
/** 每种容器偏好的种类；tier 越高，好东西越多 */
const LIKE: Record<string, string> = { locker: 'tag can med bolt', crate: 'bolt coil gear chip med', case: 'lens tube chip head core coil', safe: 'doc drive core head', server: 'drive chip coil', desk: 'doc tag can drive', tool: 'bolt gear coil', cold: 'med can', fridge: 'can', bag: 'can med tag doc', body: 'can med tag bolt chip', boss: 'core doc coil' };
export function roll(kind: string, tier: number, r: () => number): Loot[] {
  const n = kind === 'boss' ? 4 : (tier > 2 ? 2 : 1) + Math.floor(r() * 2.9), like = (LIKE[kind] ?? '').split(' '), o: Loot[] = []; for (let i = 0; i < n; i++) { const x = r(), W = tier >= 3 ? [.16, .40, .72, .95] : tier === 2 ? [.40, .74, .945, .994] : [.62, .92, .99, .9995]; let q = W.findIndex(k => x < k); if (q < 0) q = 4; if (tier > 2 && kind !== 'server') q = Math.max(1, q); if (kind === 'boss') q = Math.max(q, i ? 2 : 4); const P = LOOT.filter(l => l.q === q && like.includes(l.ic)), A = P.length ? P : LOOT.filter(l => l.q === q); o.push(A[Math.floor(r() * A.length)]); } return o.sort((a, b) => a.q - b.q);
}
