// 企业官网、实况、影像、游戏大厅、云间大学
import { h } from '../../ui/dom.ts';
import { ago, big, btn, ep, kv, link, me, num, over, page, pic, rnd, save, type Ctx, type Page, type Site } from '../core.ts';
import { quote } from '../market.ts';
import { CAMS, CORPS, TOURS, type Corp } from '../text/corp.ts';
import { NEWS } from '../text/news.ts';
import { GAMES } from '../games/list.ts';
import { pc, PHONE, SEE, tap } from '../env.ts';
import { HOME, MARKS, near, same, type Look } from '../fx/city.ts';
import { Wheel } from '../fx/wheel.ts';

const corp = (q: Corp): Site => ({ id: q.id, name: q.name, alias: q.alias, desc: q.line, group: '企业', from: q.from, page: (_, c) => {
  const v = q.sym ? quote(q.sym, c.ch) : undefined, N = NEWS.filter(n => n.ch <= c.ch && (n.title + n.sum + n.body.join('')).includes(q.name.slice(0, 2))).sort((a, b) => b.ch - a.ch).slice(0, 4);
  const spot = MARKS.some(m => m.id === q.id) ? q.id : '', hero = h('div', { class: 'hero city corp' + (spot ? '' : ' none') });
  const P = page(q.name, 'home', spot ? hero : h('div', { class: 'hero', style: 'height:380px' }, pic(q.pic, '', 'auto')), h('div', { class: 'row', style: 'align-items:flex-end;margin-top:26px' }, h('div', null, h('p', { class: 'in' }, q.name), h('h1', { style: 'font-size:44px;line-height:1.25;margin-top:6px' }, q.line)), h('span', { class: 'sp' }), v ? h('div', { class: 'n', style: 'font-size:30px;text-align:right' }, num(v.price, 2), h('div', { class: 'g s' }, `${v.pct >= 0 ? '涨' : '跌'} ${Math.abs(v.pct).toFixed(2)}%`)) : ''),
    h('div', { class: 'row', style: 'margin-top:26px' }, pc(() => btn('进楼看内部', () => { c.place(q.place); c.world.emit('open', { panel: 'inside', arg: q.place }); }, 'p')), pc(() => btn('设计图纸', () => c.world.emit('open', { panel: 'plans', arg: q.place }))), btn(SEE, () => c.place(q.place)), q.sym ? btn('股价', () => c.go('交易所/' + q.sym)) : ''),
    h('div', { class: 'two', style: 'margin-top:34px' }, h('div', { class: 'doc' }, ...q.about.map(t => h('p', null, t))), kv(...q.does, ...q.facts)),
    spot ? h('div', { style: 'margin-top:34px' }, pic(q.pic, q.name + '，从城市机位拍摄', '16/7.4')) : '', ep('产品'), h('div', null, ...q.items.filter(x => (x.from ?? 0) <= c.ch).map(x => { const el = h('div', { class: 'li', style: 'display:grid;grid-template-columns:minmax(0,1fr) auto;gap:20px;align-items:center' }, h('div', null, h('b', { style: 'font-size:19px;font-weight:400' }, x.name), h('p', null, x.text)), x.g ? h('span', { class: 'in s' }, tap('看三维模型', '看资料')) : ''); return x.g ? link(c, '百科/物/' + x.g, el) : x.name === '《大逃杀》' && !PHONE ? link(c, '游戏大厅/island', el) : el; })),
    N.length ? ep('新闻') : '', ...N.map(n => link(c, '致远报/' + n.id, h('div', { class: 'li' }, h('b', null, n.title), h('div', { class: 'meta' }, '致远报', ago(n.ch, c.ch, n.id))))));
  if (spot) P.scene = [hero, near(spot, 3000)]; return P;
} });
export const corps: Site[] = CORPS.map(corp);

// ── 实况：机位就是地图镜头；影像：按顺序飞过几个机位，配字幕
let run = 0; const cap = (t?: string) => { document.querySelector('.netcap')?.remove(); if (t) document.getElementById('ui')!.append(h('div', { class: 'netcap' }, t)); };
const play = async (c: Ctx, id: string) => { const T = TOURS.find(t => t.id === id)!, me0 = ++run; c.world.emit('select', undefined); for (const q of T.shots) { if (me0 !== run) return; c.cam(q.s); await new Promise(r => setTimeout(r, (q.s.seconds ?? 4) * 600)); if (me0 !== run) return; cap(q.t); await new Promise(r => setTimeout(r, (q.s.seconds ?? 4) * 400 + q.hold * 1000)); } if (me0 === run) cap(); };
export const live: Site = { id: 'live', name: '实况', alias: ['直播', '机位', '影像', '电视'], desc: tap('城市机位和影像，画面在右边', '理想城的机位，一处一处看'), group: '娱乐', page: (_, c): Page => {
  const L = CAMS.filter(x => (x.from ?? 0) <= c.ch), stop = () => { run++; cap(); }, cut = (x: typeof L[0]) => { if (PHONE) { if (here(x)) c.city()?.view({ ...same(x.s as never), own: wide.own }); return; } stop(); c.world.emit('select', undefined); c.cam({ ...x.s, seconds: 3 }); }, hero = h('div', { class: 'hero city corp stick' }), here = (x: typeof L[0]) => !!x.s.xz && !x.s.site;
  const wide: Look = { ...HOME, t: [0, 2700, 0], dist: 19500, pitch: .3, turn: true, own: L.filter(x => here(x) && Math.hypot(...x.s.xz!) > 60).map(x => ({ id: x.n, name: x.n, sub: x.name, x: x.s.xz![0], z: x.s.xz![1], h: Math.max(60, x.s.y ?? 60), go: '', act: () => cut(x) })) };
  return { ...page('实况', 'home', hero, h('h1', { style: 'margin-top:26px' }, '实况'), h('p', { class: 'g' }, tap('指到一个机位，上面的线城会转到同样的角度；点下去，右边切成真实的画面，可以自己转动镜头。', '点一个机位，上面的线城会转到同样的角度。')), ep('机位'), h('div', { class: 'cards' }, ...L.map(x => over(h('a', { class: 'lk', onclick: () => cut(x) }, pic(x.pic, '', '16/10'), h('b', null, h('span', { class: 'n in', style: 'margin-right:8px;color:inherit' }, x.n), x.name), h('span', null, x.text)), () => { if (here(x)) c.city()?.view({ ...same(x.s as never), own: wide.own }); }, () => c.city()?.view(wide)))),
    ...(PHONE ? [] : [ep('影像', h('button', { onclick: stop }, '停止播放'))]), ...(PHONE ? [] : TOURS).map(t => h('a', { class: 'lk', onclick: () => void play(c, t.id) }, h('div', { class: 'li' }, h('b', null, t.name), h('p', null, t.text), h('div', { class: 'meta' }, `${t.shots.length} 个镜头`, `${Math.round(t.shots.reduce((a, s) => a + (s.s.seconds ?? 4) + s.hold, 0))} 秒`)))),
    ep('时间'), h('div', { class: 'opt' }, ...([['清晨', 6.4], ['正午', 12], ['黄昏', 17.6], ['夜里', 21.5]] as [string, number][]).map(([t, H]) => h('button', { onclick: () => c.world.set({ hour: H }) }, t)), h('button', { onclick: () => c.world.set({ hour: undefined }) }, '跟随此刻'))), leave: stop, stick: true, scene: [hero, wide] };
} };

// ── 游戏大厅
export const arcade: Site = { id: 'games', name: '游戏大厅', alias: ['游戏', '大逃杀', '协防区', '为了理想'], desc: tap('大逃杀、协防区、为了理想，都能玩', '一线通，手指就能玩'), group: '娱乐', page: (p, c) => {
  const L = GAMES.filter(g => (g.from <= c.ch || g.any) && (!PHONE || g.touch)), g = L.find(x => x.id === p[0]);
  if (g) { const best = me.best[g.id]; return page(g.name, '', h('div', { class: 'g s' }, link(c, '游戏大厅', '游戏大厅'), ' / ', g.kind), h('div', { class: 'row', style: 'align-items:flex-end;margin:6px 0 22px' }, h('div', null, h('h1', { style: 'font-size:52px' }, g.name), h('p', { class: 'g' }, g.line)), h('span', { class: 'sp' }), btn('开始游戏', () => c.play(g.id), 'p')), pic(g.pic, '', '16/7.4'), h('div', { class: 'two', style: 'margin-top:30px' }, h('div', { class: 'doc' }, ...g.text.map(t => h('p', null, t))), h('div', null, kv(['制作', g.by], ['玩法', g.kind], ['好评', `${g.like}%`], ['在线', big(g.on * (.8 + rnd(g.id + Math.floor(c.ch)) * .5))], ...(best !== undefined ? [['你的最好成绩', g.best(best)] as [string, string]] : [])), ep('操作'), h('div', null, ...(PHONE ? g.touch! : g.keys).map(([a, b]) => h('div', { class: 'li', style: 'display:flex;gap:16px;padding:8px 0' }, h('span', { class: 'n', style: 'width:110px' }, a), h('span', { class: 'g' }, b)))))), ep('评测'), ...g.says.map(([a, t, n]) => h('div', { class: 'li' }, h('div', { class: 'row' }, h('b', { style: 'font-size:14px' }, a), h('span', { class: 'g s' }, `游玩 ${n} 小时`)), h('p', { style: 'color:inherit' }, t))), h('div', { style: 'margin-top:22px' }, link(c, '广场/游戏', h('span', { class: 'in' }, '去讨论区')))); }
  const wheel = new Wheel(L.map(x => ({ name: x.name, line: `${x.kind}　${x.by}　${x.like}% 好评`, pic: pic(x.pic, '', '16/9'), open: () => c.go('游戏大厅/' + x.id) })));
  return { ...page('游戏大厅', '', h('h1', null, '游戏大厅'), h('p', { class: 'g' }, '动辄一颗星球的虚拟世界有的是，这里收的都是一晚上能玩完一局的。'), wheel.el, ...L.map(x => link(c, '游戏大厅/' + x.id, h('div', { class: 'li', style: 'display:grid;grid-template-columns:180px minmax(0,1fr);gap:22px;align-items:center' }, pic(x.pic, '', '16/9'), h('div', null, h('b', { style: 'font-size:19px;font-weight:400' }, x.name), h('p', null, x.line), h('div', { class: 'meta' }, x.kind, x.by, x.like + '% 好评')))))), frame: dt => wheel.frame(dt) };
} };

// ── 云间大学公开课
const LESSON: [string, string, string, number, string[], [string, string[], number]][] = [
  ['credit', '信用点的价值从哪里来', '经济学导论', 412, ['理想城没有央行，也没有金库。信用点背后是这座城市的产能：一台仿生人、一度电、一吨合金。', '所以当五大集团接到更多订单时，你口袋里的钱会变得更有用；当一艘陆行堡垒没有回来时，它会变得没那么有用。', '巨石城的筹码背后也有货物，但只有一家银行说得清有多少货物。这就是区别。'], ['信用点主要由什么支撑？', ['黄金储备', '城市的产能', '银行的信誉'], 1]],
  ['era', '繁荣纪元的三样遗产', '近代史', 1, ['繁荣纪元大约持续了二十五年。人类掌握了可控聚变，在赤道附近建起太空电梯，向最近的恒星派出殖民舰。', '随后的三年战争毁掉了其中两样。第三样掉了头，现在停在你窗外。', '今天我们使用的大多数技术都不超过那个时代。我们擅长的是生产，不是发明。'], ['哪一样遗产留在了理想城？', ['太空电梯', '聚变核心的图纸', '殖民舰'], 2]],
  ['slime', '变异黏菌为什么会一波一波地来', '生物学', 625, ['母体靠空气里的孢子传递指令。孢子稀薄的地方，指令就到不了，所以它们只能集中成浪潮推进。', '一次能指挥的数量有上限。数量越多，动作越迟钝。', '这意味着防线不必把整座城市圈起来，只要守在孢子由浓变淡的那条线上。'], ['为什么它们不会全部绕路？', ['不认识路', '离开孢子云就收不到指令', '怕冷'], 1]],
  ['tower', '一千米高的楼怎样站稳', '结构工程', 1, ['最外圈的大厦互相连在一起，像一排手拉手的人。风吹来时，力沿着整面墙分散掉。', '中间的高楼靠自己。楼顶的阻尼球重达数千吨，楼往左晃，它就往右摆。', '你住的楼层越高，晃得越厉害。喝水时如果水面在动，不用担心，那是它在正常工作。'], ['高楼顶上的大球起什么作用？', ['供水', '减小晃动', '发电'], 1]]
];
export const uni: Site = { id: 'uni', name: '云间大学', alias: ['公开课', '大学'], desc: '公开课，听完可以答一道题', group: '公共', page: (p, c) => {
  const L = LESSON.filter(l => l[3] <= c.ch), l = L.find(x => x[0] === p[0]);
  if (l) { const box = h('div', { class: 'opt' }), done = me.votes['课' + l[0]], fill = (pick?: number) => box.replaceChildren(...l[5][1].map((t, i) => h('button', { class: pick === i ? 'on' : '', onclick: () => { fill(i); if (i === l[5][2]) { if (!me.votes['课' + l[0]]) { me.votes['课' + l[0]] = 1; me.cr += 500; save(); c.toast('答对了，奖学金 500 Cr'); } else c.toast('答对了'); } else c.toast('再想想'); } }, t))); fill(done ? l[5][2] : undefined); return page(l[1], '', h('div', { class: 'g s' }, link(c, '云间大学', '云间大学'), ' / ', l[2]), h('h1', { style: 'margin:8px 0 22px' }, l[1]), h('div', { class: 'doc', style: 'max-width:760px' }, ...l[4].map(t => h('p', null, t))), ep('随堂题'), h('p', { style: 'margin-bottom:12px' }, l[5][0]), box); }
  const hero = h('div', { class: 'hero city corp' });
  return { ...page('云间大学', 'home', hero, h('h1', { style: 'margin:24px 0 4px' }, '云间大学'), h('p', { class: 'g', style: 'max-width:720px' }, '整所大学在一栋大厦里。教室从九层排到二百层，图书馆在云里，观景电梯停在 227 层。'), h('div', { class: 'row', style: 'margin-top:16px' }, btn(SEE, () => c.place('yunjian_university'))), ep('公开课'), ...L.map(x => link(c, '云间大学/' + x[0], h('div', { class: 'li' }, h('b', null, x[1]), h('div', { class: 'meta' }, x[2], me.votes['课' + x[0]] ? '已完成' : '约三分钟'))))), scene: [hero, near('uni', 3000)] };
} };
