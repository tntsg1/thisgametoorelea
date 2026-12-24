// 股市：价格只由章号和日期决定，拖动时间轴看到的是同一条曲线。大涨大跌对应原文里的事件。
import { dayOf, rnd } from './core.ts';
export interface Sym { id: string; name: string; full: string; base: number; /** 总股本 */ shares: number; from: number; vol: number; site?: string; about: string }
export const SYMS: Sym[] = [
  { id: 'KANG', name: '康茂集团', full: '康茂集团', base: 186, shares: 9.2e9, from: 1, vol: .014, site: '康茂商城', about: '仿生人、仿生义体、医疗器械。' },
  { id: 'IDEAL', name: '理想集团', full: '理想集团', base: 142, shares: 1.24e10, from: 1, vol: .008, site: '理想集团', about: '建筑工程和物业。理想城的建造者。' },
  { id: 'DUAN', name: '端点集团', full: '端点集团', base: 231, shares: 8.1e9, from: 1, vol: .010, site: '端点集团', about: '智能服务和云技术，运营端点云。' },
  { id: 'YIN', name: '银翼集团', full: '银翼集团', base: 164, shares: 7.4e9, from: 1, vol: .017, site: '银翼集团', about: '探索装备、飞行器和重型工程设备。' },
  { id: 'CHANG', name: '长戈集团', full: '长戈集团', base: 118, shares: 9.9e9, from: 1, vol: .013, site: '长戈集团', about: '军工。理想城最大的武器制造商。' },
  { id: 'RU', name: '如月集团', full: '如月集团', base: 42, shares: 2.6e8, from: 1, vol: .019, site: '如月集团', about: '食品，理想集团控股。' },
  { id: 'BLUE', name: '蓝鲸航空', full: '蓝鲸民用航空', base: 26, shares: 8e8, from: 518, vol: .021, site: '机场', about: '往返内陆聚居地的民用航线。' },
  { id: 'BAI', name: '百越公司', full: '百越公司（曙光城上市）', base: 1.8, shares: 6e8, from: 764, vol: .034, about: '开发南部海域。曙光城交易所的第一支股票，理想城分机构可以买卖。' }
];
/** [章号, 代码, 涨跌（对数）, 说明] */
const EV: [number, string, number, string][] = [[408, 'CHANG', .12, '瑞谷市战役影像公开'], [409, 'KANG', .05, '771 号提案通过'], [421, 'YIN', .06, '联盟代表团来访'], [437, 'RU', .22, '与联盟合作的食品生产线投产'], [451, 'YIN', .11, '援助规模提高，云蜓交付'], [451, 'CHANG', .08, '援助规模提高'], [500, 'IDEAL', .05, '停火'], [500, 'CHANG', -.09, '停火'], [514, 'YIN', -.42, '开拓者号失败'], [518, 'IDEAL', .03, '民航开通'], [555, 'DUAN', .03, '募捐活动'], [600, 'RU', .16, '炸鸡连锁店扩张'], [609, 'CHANG', .07, '锦川行省告急'], [615, 'KANG', .15, '仿生人可以参与公共事务'], [641, 'DUAN', .04, '清泉市浪潮结束'], [655, 'YIN', .10, '罗永访问曙光城'], [735, 'CHANG', .09, '第 100 山地师开赴前线'], [765, 'BAI', .55, '上市次日'], [811, 'IDEAL', .10, '太空电梯立项消息'], [863, 'CHANG', .12, '听证会'], [930, 'CHANG', .14, '全票出兵'], [986, 'YIN', .09, '近地轨道任务'], [1000, 'IDEAL', .20, '太空电梯竣工预期'], [1022, 'IDEAL', .22, '太空电梯竣工'], [1024, 'DUAN', .18, '端点云向外扩张'], [1060, 'IDEAL', .08, '殖民舰材料订单']];
const wave = (k: string, x: number) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return (rnd(k + i) * (1 - s) + rnd(k + (i + 1)) * s) * 2 - 1; };
const trend: Record<string, number> = { KANG: .00042, IDEAL: .00010, DUAN: .00016, YIN: .00022, CHANG: .00024, RU: .0006, BLUE: .0004, BAI: .0011 };
/** 第 d 天收盘价 */
const close = (s: Sym, d: number) => { let l = Math.log(s.base) + (trend[s.id] ?? 0) * d; for (const [ch, id, k] of EV) if (id === s.id) { const t = d - dayOf(ch); if (t >= 0) l += k * (1 - .45 * (1 - Math.exp(-t / 40))) * Math.min(1, (t + 1) / 1.6); } return Math.exp(l + s.vol * (wave(s.id, d / 23) * 3.6 + wave(s.id + 'b', d / 6.3) * 2 + (rnd(s.id + Math.floor(d)) * 2 - 1) * .8)); };
export const sym = (id: string) => SYMS.find(s => s.id === id);
export interface Bar { d: number; o: number; c: number; h: number; l: number; v: number }
export const bars = (id: string, ch: number, n = 90): Bar[] => { const s = sym(id)!, e = Math.floor(dayOf(ch)), a = Math.max(Math.floor(dayOf(s.from)), e - n + 1), out: Bar[] = []; for (let d = a; d <= e; d++) { const o = close(s, d - 1), c = close(s, d), w = s.vol * (.25 + rnd(s.id + 'w' + d) * .7); out.push({ d, o, c, h: Math.max(o, c) * (1 + w * rnd(s.id + 'h' + d)), l: Math.min(o, c) * (1 - w * rnd(s.id + 'l' + d)), v: s.shares * (.0012 + Math.abs(c / o - 1) * .10 + rnd(s.id + 'v' + d) * .0014) }); } return out; };
/** 现价：在今天收盘价附近随真实时间小幅变动 */
export const quote = (id: string, ch: number, t = Date.now() / 1000) => { const s = sym(id)!, d = Math.floor(dayOf(ch)), prev = close(s, d - 1), price = close(s, d) * (1 + s.vol * .16 * (wave(id + 't', t / 7) + wave(id + 'u', t / 2.1) * .5)); return { price, prev, pct: (price / prev - 1) * 100, cap: price * s.shares }; };
export const events = (id: string, ch: number) => EV.filter(e => e[1] === id && e[0] <= ch).sort((a, b) => b[0] - a[0]);
/** 理想城综合指数 */
export const index = (ch: number, t?: number) => { let a = 0, b = 0; for (const s of SYMS.slice(0, 6)) { const q = quote(s.id, ch, t); a += q.price * s.shares; b += q.prev * s.shares; } return { v: a / 2.02e9, pct: (a / b - 1) * 100 }; };
