// 招牌上的字：用系统字体排版，画成一张单通道的字图，材质 text 按格子取形状，颜色照招牌自己的材质。
// 一格一个字，边缘先模糊一点，着色器再收紧，走近了笔画也是利落的。前六行是四十八个店名（推测，没有指名的小店用），后面是单字。
import type { Tasks } from '../../../contracts/world.ts';
import type { Mesh } from './mesh.ts';
import type { RGB } from './city.ts';

/** 字图边长、一格多大、一行几格 */ export const FONT_PX = 2048, CELL = 64, ROW = 32;
/** 每个店名四个字，一行八个 */ export const SHOPS = '便民超市 五金杂货 洗衣熨烫 牙科诊所 手工面馆 家常小炒 鞋帽服饰 电器维修 理发美容 文具书报 水果生鲜 茶水简餐 日用百货 钟表眼镜 粮油副食 快餐外带 照相打印 药品器械 家具建材 单车修理 布匹窗帘 早点豆浆 棋牌娱乐 旅客住宿 酱菜调料 通讯器材 糕点饼屋 汽车配件 玩具礼品 皮具箱包 海味干货 图文广告 鲜花绿植 五谷杂粮 热水浴室 租书影碟 童装童鞋 灯具开关 锅碗瓢盆 渔具户外 门窗定制 牛肉拉面 冷饮甜品 劳保用品 中介租房 快递代收 宠物用品 健身舞蹈'.split(' ');
const FIRST = SHOPS.length * 4, EM = 58;
/** 要用新字就加在最后面 */
export const CHARS = '一七三上下不与世丘业东丝严中之乐乘九习乡书了事二云五井交产人今仓付代价企伐众会住体作佣佳供保信修倒候假停儿充光兑入全八公六共兴兵具养内军农冠冰冷凯出分利制刷券前剧副力办加务动助勤勿包化北匠区医十华协卖南博卫印危厂厅压厕厦厨县双发取叟口可台叶号司吃合后吧告味品售商啤器四回团园国图圈在地场圾块坡坯垃埃城基堂塔声处夜大天夫央头奇女奶好威子字存学宁宅安定宝实客室宫宰宴家宾宿寓射小尔尘就尾局居屋展屠山岛岩岸川州巢工巨巴币市布希帽平幸广庄库店府废度庭建开弃弹当形影往德心念态急总悬想战房所手才技护报拉拍指挥换据排搭摩播收政救教数斑料斯新方旅旋无日旧早时昆明易映晚晨景曙月服朗望木机杂杉李材村条来松板林果枪柳栈校核格桃档桥棚椰楼欺歌止步武民气氢水永求江汽河油泉泥泳洲浴海清渔温港游湖湾滨演火灯灰点炼烈烟烤烧热照熊爬牌牛牧物牲特犀狱猎猫王玩环珠理瑞甜生用田由电界疗疾百的皮盐监盗盟相省眼督石矿码研砖碑碰磁示社神祠票禁福禽科究穷空窖立站童端第管箭米粮精糖红纪纸纺线织维绸缆缝罐网罗置老考者联肉肥育胎胡自航船艇色芯花苑茶药莱菱营落蒙蕉薯虎虫蛋融行街衣表裁装西观视警议记设证诊试谷豆象贝货质购贸赌走赵超越路蹄车转轮过运近远迪迷途道邦邮郊部配酒酱重金钓钟钢铁铝银铺销锅锦镇镜长门间闸际院险隆隧集雷雾青面靶鞋音预颈风飞食餐饭饮饺馆香马驻驿鱼鲜鸟鸥鹅鹿黎黏黑鼓鼠0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-./·%:+募咖啡审寄招控推杯梯椅沙法流浪浮湿滑炸种租菇菜藤蘑进锚锤投死爪妖怪粉淡秤煤溪避难致戈肯打鸡康茂械如翼淇淋炉割稻麦玉浆通请层元角年千万防屏霞猛犸栋';
const AT = new Map([...CHARS].map((c, i): [string, number] => [c, FIRST + i]));
/** 一格的贴图坐标：左、上、右、下 */
const cell = (i: number): number[] => { const x = i % ROW, y = Math.floor(i / ROW), e = 1 / FONT_PX; return [x / ROW + e, y / ROW + e, (x + 1) / ROW - e, (y + 1) / ROW - e]; };
/** 用到了但字图里没有的字，测试里检查是空的 */ export const missing = new Set<string>();
/** 画一个字：c 是字框中心，em 是字号（米），X、Y 是字的右方和上方，n 朝外。没有这个字就不画 */
function put(m: Mesh, ch: string, c: number[], em: number, X: number[], Y: number[], n: number[]): void {
  const i = AT.get(ch); if (i === undefined) { if (ch.trim()) missing.add(ch); return; } const [a, t, b, d] = cell(i), h = em * (CELL - 2) / EM / 2, q = (x: number, y: number) => c.map((v, k) => v + X[k] * x * h + Y[k] * y * h); m.quad([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], n, [[a, d], [b, d], [b, t], [a, t]]);
}
/** 一行招牌大字，左下角在 (s, y)，字高 h。down 竖排，tilt 是每个字歪多少（null 是掉了），back 朝 −t 那面，flat 只要正面 */
export function hanzi(m: Mesh, txt: string, s: number, y: number, t: number, h: number, o: { step?: number; w?: number; d?: number; down?: boolean; tilt?: (number | null)[]; back?: boolean; flat?: boolean } = {}): void {
  const { step = h * 1.18, d = o.w ?? h * .1, down, tilt, back, flat } = o, f = back ? -1 : 1, end = m.type(); [...txt].forEach((c, i) => {
    const a = tilt?.[i]; if (a === null) return; const C = Math.cos(a ?? 0), D = Math.sin(a ?? 0), x = s + f * (down ? h / 2 : i * step + h / 2), v = y + h / 2 - (down ? i * step : 0), X = [f * C, D, 0], Y = [-f * D, C, 0];
    put(m, c, [x, v, t + f * d / 2], h * 1.05, X, Y, [0, 0, f]); /* 立在屋顶上的字，从背后看是反的 */ if (!flat) put(m, c, [x, v, t - f * d / 2], h * 1.05, X, Y, [0, 0, -f]);
  }); end();
}
/** 编号：s 是正中，字高 h。画在 −t 一面 face 填 1，+t 一面填 −1 */
export function digits(m: Mesh, txt: string, s: number, y: number, t: number, h: number, c: RGB, face = 1): void {
  m.mat('plain', 'concrete', c, { wear: .5 }); const end = m.type(), w = h * .72; [...txt].forEach((q, i) => put(m, q, [s - (i - (txt.length - 1) / 2) * w * face, y + h / 2, t - face * .03], h / .74, [-face, 0, 0], [0, 1, 0], [0, 0, -face])); end();
}
/** 画字图，只留一个通道 */
export function draw(): Uint8Array {
  const big = new OffscreenCanvas(FONT_PX, FONT_PX), g = big.getContext('2d', { willReadFrequently: true })!; g.fillRect(0, 0, FONT_PX, FONT_PX); g.fillStyle = 'white'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `700 ${EM}px "Noto Sans SC","Source Han Sans SC","Microsoft YaHei UI","Microsoft YaHei","PingFang SC",sans-serif`;
  const one = (c: string, i: number) => g.fillText(c, (i % ROW + .5) * CELL, Math.floor(i / ROW) * CELL + CELL / 2 + EM * .37, CELL - 6); [...SHOPS.join('')].forEach(one); for (const [c, i] of AT) one(c, i);
  /* 模糊只做一次：写一个字模糊一次要四十秒 */ const soft = new OffscreenCanvas(FONT_PX, FONT_PX), k = soft.getContext('2d', { willReadFrequently: true })!; k.filter = 'blur(.8px)'; k.drawImage(big, 0, 0);
  const d = k.getImageData(0, 0, FONT_PX, FONT_PX).data, o = new Uint8Array(FONT_PX * FONT_PX); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; return o;
}
export const typeTasks: Tasks = { 'scenes:type': () => { const o = draw(); return [o, [o.buffer as ArrayBuffer]]; } };
