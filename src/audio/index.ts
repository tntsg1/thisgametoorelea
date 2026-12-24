// 环境声：风、海浪、雨用噪声实时合成；机械、昆虫、无线电等用 private/audio 里的录音（tools/audio.py 生成）。
// 浏览器规定用户操作前不能出声，所以只在用户打开后创建 AudioContext；已记住“开启”的，等第一次点击或按键再恢复。
import type { World, WorldModule } from '../../contracts/world.ts';
import { D2R, R, dirToLL } from '../shared/geo.ts';
import { spot, spotWorld, polygons } from '../atlas/places.ts';
import { store } from '../ui/dom.ts';
import { chirps } from './made.ts';
import { LOOPS, SYNTH, ZONES, mix, nearness, shots, type Hear, type Layer, type Zone } from './mix.ts';

type Env = World & { settings?: { hour?: number; weather: string }; hour?: number; weatherNow?: string };
interface Node_ { gain: GainNode; at: number; stop?(): void }
let world: Env | undefined, ctx: AudioContext | undefined, master: GainNode, fx: GainNode, index: Record<string, { kind: string; dur: number }> | undefined, cut = false, wait = 0, probe = 0;
const nodes = new Map<string, Node_>(), clips = new Map<string, Promise<AudioBuffer | undefined>>(), due = new Map<string, number>();
const hear: Hear = { agl: 1e7, alt: 1e7, sea: 0, hour: 12, weather: 'clear', under: false, arid: false, near: {} };

const clip = (n: string) => clips.get(n) ?? clips.set(n, world!.assets.bytes(`private/audio/${n}.ogg`).then(b => ctx!.decodeAudioData(b)).catch(() => undefined)).get(n)!;
/** 6 秒循环噪声：white 白噪声，pink 粉噪声，brown 布朗噪声。首尾交叉淡化。 */
const NOISE = new Map<string, AudioBuffer>();
function noise(kind: 'white' | 'pink' | 'brown'): AudioBuffer {
  const old = NOISE.get(kind); if (old) return old; const sr = ctx!.sampleRate, n = sr * 6, x = sr >> 1, b = ctx!.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const raw = new Float32Array(n + x), d = b.getChannelData(c); let a = 0, p0 = 0, p1 = 0, p2 = 0;
    for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; if (kind === 'white') raw[i] = w * .5; else if (kind === 'brown') { a = (a + .02 * w) / 1.02; raw[i] = a * 3.2; } else { p0 = .99765 * p0 + w * .099046; p1 = .963 * p1 + w * .2965164; p2 = .57 * p2 + w * 1.0526913; raw[i] = (p0 + p1 + p2 + w * .1848) * .16; } }
    for (let i = 0; i < n; i++) d[i] = i < x ? raw[i] * Math.sqrt(i / x) + raw[n + i] * Math.sqrt(1 - i / x) : raw[i];
  }
  NOISE.set(kind, b); return b;
}
let chirp: AudioBuffer | undefined, making: ReturnType<typeof chirps> | undefined;
const source = (b: AudioBuffer) => { const s = ctx!.createBufferSource(); s.buffer = b; s.loop = true; s.start(0, Math.random() * b.duration); return s; };
const filt = (type: BiquadFilterType, f: number, q = .7) => { const n = ctx!.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
/** 慢速起伏：把低频振荡加到某个参数上 */
const sway = (p: AudioParam, hz: number, depth: number, kill: AudioScheduledSourceNode[]) => { const o = ctx!.createOscillator(), g = ctx!.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g).connect(p); o.start(); kill.push(o); };
const synth: Record<typeof SYNTH[number], (out: GainNode) => AudioScheduledSourceNode[]> = {
  wind(out) { const s = source(noise('pink')), f = filt('bandpass', 420, .55), g = ctx!.createGain(), k: AudioScheduledSourceNode[] = [s]; g.gain.value = .7; sway(f.frequency, .073, 170, k); sway(f.frequency, .19, 70, k); sway(g.gain, .11, .28, k); s.connect(f).connect(g).connect(out); return k; },
  gale(out) { const s = source(noise('brown')), f = filt('lowpass', 520), k: AudioScheduledSourceNode[] = [s]; sway(f.frequency, .05, 190, k); s.connect(f).connect(out); return k; },
  air(out) { const s = source(noise('pink')), f = filt('highpass', 2600), g = ctx!.createGain(), k: AudioScheduledSourceNode[] = [s]; g.gain.value = .5; sway(g.gain, .16, .3, k); sway(g.gain, .37, .12, k); s.connect(f).connect(g).connect(out); return k; },
  sea(out) { // 两组不同周期的浪叠在一起，听不出重复
    const k: AudioScheduledSourceNode[] = []; for (const [hz, lp, d] of [[.092, 900, .42], [.127, 2600, .3]]) { const s = source(noise(lp > 2000 ? 'white' : 'pink')), f = filt('lowpass', lp), g = ctx!.createGain(); g.gain.value = d * 1.15; sway(g.gain, hz, d, k); sway(f.frequency, hz, lp * .4, k); s.connect(f).connect(g).connect(out); k.push(s); } return k;
  },
  rain(out) { const a = source(noise('white')), f = filt('highpass', 1400), g = ctx!.createGain(), b = source(noise('brown')), l = filt('lowpass', 420); g.gain.value = .34; a.connect(f).connect(g).connect(out); b.connect(l).connect(out); return [a, b]; },
  insects(out) { // 第一次用到时每帧做一小段，做完再出声，不让画面停顿
    let dead = false; const k = [{ stop() { dead = true; } } as AudioScheduledSourceNode], go = () => { if (!dead && chirp) { const s = source(chirp); s.connect(out); k.push(s); } }; if (chirp) { go(); return k; }
    const g = making ??= chirps(24000), step = () => { if (dead) return; if (chirp) return go(); const q = g.next(); if (q.done) { const b = ctx!.createBuffer(2, q.value[0].length, 24000); q.value.forEach((d, i) => b.copyToChannel(d as Float32Array<ArrayBuffer>, i)); chirp = b; making = undefined; go(); } else requestAnimationFrame(step); }; requestAnimationFrame(step); return k;
  },
  city(out) { // 远处车流和机器混在一起的低沉底噪，加一点起伏
    const a = source(noise('brown')), l = filt('lowpass', 210), b = source(noise('pink')), m = filt('bandpass', 520, .6), g = ctx!.createGain(), k: AudioScheduledSourceNode[] = [a, b]; g.gain.value = .13; sway(g.gain, .067, .05, k); sway(l.frequency, .041, 45, k); a.connect(l).connect(out); b.connect(m).connect(g).connect(out); return k; },
};
function layer(n: Layer, v: number) {
  let e = nodes.get(n); if (!e) {
    if (v < .012) return; const g = ctx!.createGain(); g.gain.value = 0; g.connect(master); e = { gain: g, at: 0 }; nodes.set(n, e); const me = e, live = () => nodes.get(n) === me;
    if (n in synth) { const k = synth[n as keyof typeof synth](g); e.stop = () => k.forEach(x => x.stop()); }
    else if (index?.[n]) clip(n).then(b => { if (b && live()) { const s = source(b); s.connect(g); me.stop = () => s.stop(); } });
  }
  if (Math.abs(e.at - v) > .004) { e.gain.gain.setTargetAtTime(v, ctx!.currentTime, v > e.at ? .9 : .6); e.at = v; }
  // 安静超过 6 秒的层拆掉，不白占解码后的处理时间
  const t = ctx!.currentTime; if (v < .004) { const q = due.get('off:' + n) ?? due.set('off:' + n, t + 6).get('off:' + n)!; if (t > q) { e.stop?.(); e.gain.disconnect(); nodes.delete(n); due.delete('off:' + n); } } else due.delete('off:' + n);
}
/** 播放一次。界面声和环境声各走各的音量。 */
export function play(n: string, gain = 1, ui = false) {
  if (!ctx || !audio.on || ui && !audio.ui || !index?.[n]) return; clip(n).then(b => { if (!b || !ctx) return; const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; g.gain.value = gain; if (!ui) { p.pan.value = Math.random() * 1.4 - .7; s.playbackRate.value = .94 + Math.random() * .12; } s.connect(g).connect(p).connect(ui ? fx : master); s.start(); });
}

const inside = (x: number, y: number, p: [number, number][]) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
function listen(w: Env) {
  const C = w.camera, ll = dirToLL(C.pos); hear.agl = Math.max(0, C.agl); hear.alt = C.alt; hear.under = cut || C.agl < 0; hear.weather = w.weatherNow ?? w.settings?.weather ?? 'clear';
  const h = w.hour ?? w.settings?.hour ?? new Date().getHours(); hear.hour = h;
  const near: Partial<Record<Zone, number>> = {}; for (const z of ZONES) { if (w.chapter >= (z.to ?? 1e9) || w.chapter < (z.from ?? -9)) continue; const s = spot(z.id, w.chapter); if (!s) continue; const p = spotWorld(s, 0), d = Math.max(0, Math.hypot(p[0] - C.pos[0], p[1] - C.pos[1], p[2] - C.pos[2])); const v = nearness(d, z.r); if (v > (near[z.zone] ?? 0)) near[z.zone] = v; } hear.near = near;
  // 海面比例：在镜头周围取 12 个点看是不是海。只在低空取，隔几次取一次。
  if (C.alt > 9000 || C.alt < -200) hear.sea = C.alt < 0 ? 0 : hear.sea * .5; else if (++probe % 3 === 0) { let n = 0; const r0 = Math.max(120, Math.min(1500, C.agl * .8)); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = r0 * (i % 3 + .4), k = 1 / (R * D2R); if (w.groundAt(`ll:${(ll.lon + Math.cos(a) * r * k / Math.cos(ll.lat * D2R)).toFixed(3)},${(ll.lat + Math.sin(a) * r * k).toFixed(3)}`, 0, 0) < -.5) n++; } hear.sea += (Math.min(1, n / 5) - hear.sea) * .6; hear.arid = !!polygons()?.some(p => (p.name === '大荒漠' || p.name === '落霞行省') && inside(ll.lon, ll.lat, p.p as [number, number][])); }
  return hear;
}

const wake = () => { if (!audio.on) return; if (!ctx) start(); ctx!.resume(); };
function start() {
  ctx = new AudioContext({ latencyHint: 'playback' }); const c = ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 3; c.connect(ctx.destination); master = ctx.createGain(); master.gain.value = 0; master.connect(c); fx = ctx.createGain(); fx.gain.value = .5; fx.connect(c); master.gain.setTargetAtTime(audio.volume, ctx.currentTime, 1.2);
}
/** 拨一根弦：高低 0–1、轻重 0–1。只在打开声音时响，跟界面声走同一档音量 */
let struck = 0; const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
export function pluck(f: number, k: number) {
  if (!ctx || !audio.on || !audio.ui || ctx.currentTime - struck < .035) return; const t = struck = ctx.currentTime, hz = 220 * 2 ** (NOTES[Math.round(Math.max(0, Math.min(1, f)) * 12)] / 12), v = .05 + .11 * Math.min(1, k);
  for (const [n, a, d] of [[1, 1, .9], [2.003, .42, .5], [3.01, .2, .28]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = hz * n; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .004); g.gain.exponentialRampToValueAtTime(1e-4, t + d); o.connect(g).connect(fx); o.start(t); o.stop(t + d + .02); }
}
export const audio = {
  on: store.get('sound', false), volume: store.get('volume', .7), ui: store.get('soundUi', true), /** 是否带有录音素材 */ clips: false,
  set(v: boolean) { audio.on = v; store.set('sound', v); if (v) { wake(); play('open', .8, true); } else if (ctx) { master.gain.setTargetAtTime(0, ctx.currentTime, .25); const c = ctx; setTimeout(() => { if (!audio.on) c.suspend(); }, 1200); return; } if (ctx) master.gain.setTargetAtTime(audio.volume, ctx.currentTime, .6); },
  setVolume(v: number) { audio.volume = v; store.set('volume', v); if (ctx && audio.on) master.gain.setTargetAtTime(v, ctx.currentTime, .1); },
  setUi(v: boolean) { audio.ui = v; store.set('soundUi', v); }, play,
  get output() { return ctx && { ctx, master, fx }; }, /** 当前各层音量，供调试和测试 */ levels: () => Object.fromEntries([...nodes].filter(([, n]) => n.at > .01).map(([k, n]) => [k, +n.at.toFixed(2)])), hear,
};
const mod: WorldModule & { audio: typeof audio } = {
  id: 'audio', audio,
  async init(w) {
    world = w as Env; addEventListener('pointerdown', wake, { passive: true }); addEventListener('keydown', wake); w.on('cut', c => { if (!!c !== cut) { cut = !!c; if (cut) play('door', .5); } });
    document.getElementById('ui')?.addEventListener('click', e => { if ((e.target as Element).closest('button,label,.set')) play('tick', .55, true); }, true); w.on('select', id => { if (id) play('ok', .5, true); });
    document.addEventListener('visibilitychange', () => { if (!ctx || !audio.on) return; document.hidden ? ctx.suspend() : ctx.resume(); });
    index = await w.assets.json('private/audio/index.json'); audio.clips = !!index;
  },
  update(w, dt) {
    if (!ctx || !audio.on || ctx.state !== 'running' || (wait -= dt) > 0) return; wait = .25; const s = listen(w as Env), m = mix(s), t = ctx.currentTime; for (const n of [...SYNTH, ...LOOPS]) layer(n, m[n]);
    for (const e of shots(s)) { const k = due.get(e.clip); if (k === undefined || k > t + e.every * 2) due.set(e.clip, t + e.every * (.3 + Math.random() * .7)); else if (t >= k) { play(e.clip, e.gain * (.7 + Math.random() * .3)); due.set(e.clip, t + e.every * (.6 + Math.random() * .8)); } }
  },
  stats: () => ({ 声音: !audio.on ? '关' : !ctx ? '等待点击' : `${[...nodes.values()].filter(n => n.at > .01).length} 层` }),
};
export default mod;
