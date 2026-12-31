// 左侧各面板：图层、昼夜天气、照片、图鉴目录、声音、性能、帮助
import type { Quality, World } from '../../contracts/world.ts';
import { atlas } from '../atlas/index.ts';
import { DB, GALLERY, META, PLACES, factionAt, veil } from '../atlas/data.ts';
import { unplaced } from '../atlas/places.ts';
import { KINDS } from '../atlas/traffic.ts';
import { h, store } from './dom.ts';
import { badge } from './badge.ts';
import { audio } from '../audio/index.ts';
import * as gallery from '../gallery/index.ts';
import { ROOMS } from '../gallery/hall.ts';

/** 引擎接入昼夜、天气、观感后提供的可选接口，见共享笔记。没有时控件置灰。 */
export interface Settings { hour?: number; weather: string; look: string; photo: boolean; quality: Quality }
export type WorldX = World & { settings?: Settings; set?(p: Partial<Settings>): void; stats?(): Record<string, number | string> };
export interface PanelCtx { world: WorldX; capture(): void; bare(on: boolean): void; open(id: string): void; read(ch: number): void; /** 展示一件图鉴 */ item(id: string): void; /** 归属的显示规则改了，重画开着的资料卡 */ owners(): void }

const toggle = (label: string, on: boolean, fn: (v: boolean) => void, note?: string, off = false) => { const i = h('input', { type: 'checkbox', class: 'sw2', checked: on, disabled: off, onchange: () => fn(i.checked) }); return h('label', { class: 'set' + (off ? ' off' : '') }, h('div', null, label, note ? h('small', null, note) : ''), i); };
/** 开关后面带一小段线的样子 */ const kindOf = (k: string, label: string, on: boolean, fn: (v: boolean) => void, note?: string) => { const e = toggle(label, on, fn, note); e.insertBefore(h('i', { class: 'trk ' + k, 'aria-hidden': 'true' }), e.lastChild); return e; };
const seg = (label: string, opts: [string, string][], cur: string | undefined, fn: (v: string) => void, off = false) => { const bs = opts.map(([v, t]) => h('button', { disabled: off, class: v === cur ? 'on' : '', 'aria-pressed': String(v === cur), onclick: () => { bs.forEach((b, i) => { b.classList.toggle('on', opts[i][0] === v); b.setAttribute('aria-pressed', String(opts[i][0] === v)); }); fn(v); } }, t)); return h('div', { class: 'set' + (opts.length > 5 ? ' many' : '') + (off ? ' off' : '') }, h('span', null, label), h('div', { class: 'seg' }, bs)); };
const soon = (w: WorldX) => 'set' in w ? '' : h('p', { class: 'note' }, '昼夜、天气和观感由引擎提供，引擎接入后这里自动可用。');
export const layers = { labels: store.get('labels', true), lines: store.get('lines', true), fill: false, grid: store.get('grid', true), areas: store.get('areas', true), rail: store.get('rail', false), road: store.get('road', false), metro: store.get('metro', false), route: store.get('route', false) };
veil.on = store.get('told', true);
export function applyLayers() { atlas.labels.show = layers.labels; atlas.labels.touch(); atlas.borders.showLines = layers.lines; atlas.borders.showFill = layers.fill; atlas.borders.showGrid = layers.grid; atlas.areas.show = layers.areas; for (const k of KINDS) atlas.traffic.show[k] = layers[k]; }

export const PANELS: Record<string, { title: string; icon: string; build(c: PanelCtx): { el: Node[]; tick?(): void } }> = {
  layers: { title: '图层', icon: 'layers', build(c) {
    const leg = h('div', { class: 'legend' }), paint = () => leg.replaceChildren(...(layers.fill ? atlas.borders.legend(c.world.chapter).map(i => ({ i, f: factionAt(i, c.world.chapter) })).map(({ i, f }) => h('div', { class: 'own' }, badge(i, 22, f.color) || h('i', { class: 'sw', style: 'background:' + f.color }), f.name)) : []), ...(n => n ? [h('p', { class: 'note', style: 'grid-column:1/-1;margin:0' }, `还有 ${n} 个势力书里没提到，没有显示`)] : [])(layers.fill ? atlas.borders.hidden(c.world.chapter) : 0)); paint();
    const set = (k: keyof typeof layers) => (v: boolean) => { layers[k] = v; if (k !== 'fill') store.set(k, v); applyLayers(); paint(); };
    return { el: [toggle('地名', layers.labels, set('labels')), toggle('行省、山脉和海域名称', layers.areas, set('areas')), toggle('行省边界', layers.lines, set('lines'), '走向为推测'), toggle('经纬网', layers.grid, set('grid'), '只在高空显示'), toggle('势力范围', layers.fill, set('fill'), '随时间轴变化，范围为推测'), leg, toggle('只显示书里已经提到的势力', veil.on, v => { veil.on = v; store.set('told', v); atlas.borders.touch(); atlas.labels.rebuild(c.world, c.world.chapter); paint(); c.owners(); }, '关掉以后，当时已经有的势力全部显示'), h('h3', null, '交通'), kindOf('rail', '铁路', layers.rail, set('rail'), '虚线：荒废，或走向为推测'), kindOf('metro', '地铁', layers.metro, set('metro'), '走向为推测'), kindOf('road', '公路', layers.road, set('road'), '虚线：战前留下的旧路'), kindOf('route', '航线', layers.route, set('route'), '海运和飞艇，中途走向为推测')], tick: () => { const k = String(c.world.chapter); if (leg.dataset.k !== k) { leg.dataset.k = k; paint(); } } };
  } },
  sky: { title: '昼夜与天气', icon: 'sun', build(c) {
    const s = c.world.settings, off = !c.world.set, hour = h('input', { type: 'range', min: '0', max: '24', step: '0.1', value: String(s?.hour ?? 14), disabled: off, 'aria-label': '时间', oninput: () => { lock.checked = true; c.world.set?.({ hour: +hour.value % 24 }); paint(); } }), out = h('span'), paint = () => { const v = +hour.value; out.textContent = lock.checked ? `${String(Math.floor(v) % 24).padStart(2, '0')}:${String(Math.floor(v % 1 * 60)).padStart(2, '0')}` : '自动'; };
    const lock = h('input', { type: 'checkbox', class: 'sw2', checked: s?.hour !== undefined, disabled: off, onchange: () => { c.world.set?.({ hour: lock.checked ? +hour.value % 24 : undefined }); paint(); } }); paint();
    return { el: [h('div', { class: 'set' + (off ? ' off' : '') }, h('span', null, '时间'), out), hour, h('label', { class: 'set' + (off ? ' off' : '') }, h('div', null, '锁定时间', h('small', null, '关闭后昼夜自动推移')), lock),
      seg('天气', [['auto', '自动'], ['clear', '晴'], ['cloudy', '多云'], ['overcast', '阴'], ['rain', '雨'], ['storm', '暴雨'], ['snow', '雪'], ['fog', '雾'], ['dust', '沙尘']], s?.weather ?? 'auto', v => c.world.set?.({ weather: v }), off), seg('观感', [['natural', '自然'], ['cinematic', '电影']], s?.look ?? 'cinematic', v => { store.set('look', v); c.world.set?.({ look: v }); }, off), soon(c.world)].filter(Boolean) as Node[] };
  } },
  photo: { title: '照片', icon: 'camera', build(c) {
    return { el: [h('p', null, '隐藏界面后移动镜头取景，再保存图片。'), h('div', { class: 'acts', style: 'padding:6px 0' }, h('button', { class: 'btn', onclick: () => c.bare(true) }, '隐藏界面（H）'), h('button', { class: 'btn pri', onclick: () => c.capture() }, '保存图片（P）')), toggle('照片画质', !!c.world.settings?.photo, v => c.world.set?.({ photo: v }), '画面更细，帧率会下降', !c.world.set), toggle('图片里保留地名', store.get('photoLabels', false), v => store.set('photoLabels', v)), soon(c.world)].filter(Boolean) as Node[] };
  } },
  gallery: { title: '图鉴', icon: 'box', build(c) {
    const cats = [...new Set(GALLERY.map(g => g.cat))].map(k => [k, GALLERY.filter(g => g.cat === k)] as const).sort((a, b) => b[1].length - a[1].length), list = h('div', { class: 'gl' }), rooms = ROOMS.reduce((n, r) => n + r[1].length, 0); let inner = !!gallery.current()?.startsWith('in:'), cat = GALLERY.find(g => g.id === gallery.current())?.cat ?? '';
    const tabs = h('div', { class: 'gt' }), top = h('div', { class: 'gw' }), paint = () => { top.replaceChildren(...([[false, '物件', GALLERY.length], [true, '建筑内部', rooms]] as const).map(([k, t, n]) => h('button', { type: 'button', class: k === inner ? 'on' : '', 'aria-pressed': String(k === inner), onclick: () => { inner = k; paint(); } }, t, h('i', null, String(n))))); tabs.hidden = inner;
      if (inner) { list.replaceChildren(...ROOMS.flatMap(([t, L]) => [h('h3', null, t), ...L.map(s => h('button', { type: 'button', class: 'gi' + ('in:' + s.id === gallery.current() ? ' on' : ''), id: 'g-in:' + s.id, onclick: () => c.item('in:' + s.id + ':all') }, h('b', null, s.title), h('span', null, s.levels.length + ' 层')))])); return; }
      tabs.replaceChildren(...[['', GALLERY] as const, ...cats].map(([k, v]) => h('button', { type: 'button', class: k === cat ? 'on' : '', 'aria-pressed': String(k === cat), onclick: () => { cat = k; paint(); } }, k || '全部', h('i', null, String(v.length))))); list.replaceChildren(...GALLERY.filter(g => !cat || g.cat === cat).map(g => h('button', { type: 'button', class: 'gi' + (g.id === gallery.current() ? ' on' : '') + (gallery.has(g.id) ? '' : ' none'), id: 'g-' + g.id, onclick: () => c.item(g.id) }, h('b', null, g.name), h('span', null, String(g.ch[0] ?? ''))))); }; paint();
    return { el: [top, tabs, list], tick: () => { const on = list.querySelector('.on')?.id, want = gallery.current() && 'g-' + gallery.current(); if (on !== want) { list.querySelector('.on')?.classList.remove('on'); if (want) document.getElementById(want)?.classList.add('on'); } } };
  } },
  sound: { title: '声音', icon: 'sound', build() {
    const vol = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(audio.volume), 'aria-label': '音量', oninput: () => audio.setVolume(+vol.value) });
    return { el: [toggle('环境声', audio.on, v => audio.set(v), '随高度、天气、昼夜和地点变化'), h('div', { class: 'set' }, h('span', null, '音量')), vol, toggle('界面声', audio.ui, v => audio.setUi(v), '环境声打开时才有'), audio.clips ? '' : h('p', { class: 'note' }, '没有找到本机录音素材，只播放合成的风、海浪和雨。')].filter(Boolean) as Node[] };
  } },
  perf: { title: '画质与性能', icon: 'gauge', build(c) {
    const kv = h('div', { class: 'kv' }), w = c.world;
    const tick = () => { const s = [...frames].sort((a, b) => a - b), at = (q: number) => s.length ? s[Math.min(s.length - 1, s.length * q | 0)] : 0, all: [string, string | number][] = [['帧率', at(.5) ? Math.round(1000 / at(.5)) : '—'], ['帧时间 中位', at(.5).toFixed(1) + ' 毫秒'], ['帧时间 95%', at(.95).toFixed(1) + ' 毫秒'], ['帧时间 99%', at(.99).toFixed(1) + ' 毫秒'], ['绘制调用', w.renderer.info.render.calls], ['三角形', (w.renderer.info.render.triangles / 1e4).toFixed(1) + ' 万'], ['显存纹理数', w.renderer.info.memory.textures], ['后台任务', w.jobs.pending]];
      for (const [k, v] of Object.entries({ ...w.stats?.(), ...Object.assign({}, ...Object.values((window as any).modules ?? {}).map((m: any) => m.stats?.() ?? {})) })) all.push([k, v as string]); kv.replaceChildren(...all.flatMap(([k, v]) => [h('span', null, k), h('b', null, String(v))])); }; tick();
    const setQ = (v: string) => { store.set('quality', v); w.set ? w.set({ quality: v as Quality }) : w.emit('quality', v as Quality); };
    return { el: [seg('画质', [['low', '低'], ['medium', '中'], ['high', '高'], ['ultra', '极高']], w.settings?.quality ?? w.quality, setQ, !w.set), h('h3', null, '实时数据'), kv], tick };
  } },
  help: { title: '帮助', icon: 'help', build(c) {
    const un = unplaced(), rows: [string, string][] = [['左键拖动', '移动地图'], ['滚轮', '以鼠标位置为中心缩放'], ['右键拖动，或 Ctrl＋左键', '旋转和倾斜'], ['单击地名', '打开地点卡'], ['/', '搜索'], ['H', '显示或隐藏界面'], ['P', '保存图片'], ['F', '全屏'], ['Esc', '关闭面板']];
    return { el: [h('div', { class: 'kv' }, rows.flatMap(([a, b]) => [h('b', null, a), h('span', null, b)])), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => c.world.emit('open', { panel: 'intro' }) }, '重看开场')), h('h3', null, '资料'), h('p', { class: 'note' }, `共 ${PLACES.length} 条地点资料、${DB.relations.length} 条关系，${DB.resolved.length} 处矛盾或缺口已选定说法，写在各地点卡里。标着“推测”的内容原文没有明说。${atlas.private ? '已载入本机的完整资料。' : '当前是公开版资料，不含小说原文。'}`), h('p', { class: 'note' }, `有 ${un.filter(u => u.why !== '不在地表').length} 处地点原文没有写位置，地图上没有标：${un.filter(u => u.why !== '不在地表').map(u => u.name.replace(/[（(].*$/, '')).join('、')}。`)] };
  } },
};
export const frames: number[] = [];
