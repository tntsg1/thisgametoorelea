// 混音规则：输入镜头和环境状态，输出每一层的目标音量。纯函数，便于测试。
export interface Hear {
  /** 离地高度、海拔（米） */ agl: number; alt: number;
  /** 0–1，附近有多少海面 */ sea: number;
  /** 0–24 当地时间 */ hour: number; weather: string;
  /** 镜头在地下或正在看剖面 */ under: boolean;
  /** 荒漠里没有猫头鹰和雨林的声音 */ arid: boolean;
  /** 各类地点的影响 0–1，已按距离算好 */ near: Partial<Record<Zone, number>>;
}
export type Zone = 'hive' | 'vault' | 'bugs' | 'mill' | 'town' | 'tech' | 'deep' | 'lake' | 'rift' | 'radio' | 'farm' | 'tractor' | 'works' | 'rail' | 'front';
export const LOOPS = ['space', 'orbit', 'vault', 'reactor', 'terminal', 'hive', 'hive2', 'fly', 'press', 'steam', 'tech', 'abyss', 'lava', 'kiln'] as const;
export const SYNTH = ['wind', 'gale', 'sea', 'rain', 'air', 'insects', 'city'] as const;
export type Layer = typeof LOOPS[number] | typeof SYNTH[number];
/** 地点类型和有效半径（米）。母巢第 640 章被消灭。 */
export const ZONES: { id: string; zone: Zone; r: number; to?: number; from?: number }[] = [
  { id: 'qq_hive', zone: 'hive', r: 9000, to: 639 }, { id: 'v404', zone: 'vault', r: 320 }, { id: 'vault100', zone: 'bugs', r: 900 }, { id: 'vault100', zone: 'vault', r: 700 },
  { id: 'steel81', zone: 'mill', r: 900 }, { id: 'jushi', zone: 'mill', r: 3800 }, { id: 'jushi', zone: 'town', r: 4200 }, { id: 'shuguang', zone: 'town', r: 3200, from: 100 }, { id: 'shuguang', zone: 'radio', r: 4000, from: 100 },
  { id: 'limingcheng', zone: 'radio', r: 4000 }, { id: 'lixiangcheng', zone: 'tech', r: 16000 }, { id: 'shanhu', zone: 'deep', r: 2600 }, { id: 'linghu', zone: 'lake', r: 2600 }, { id: 'daliegu', zone: 'rift', r: 9000 }, { id: 'jinjialun', zone: 'town', r: 6000 }, { id: 'tiandu', zone: 'town', r: 6000 }, { id: 'xifan', zone: 'town', r: 5000 }, { id: 'limingcheng', zone: 'town', r: 3200 },
  // 农庄的拖拉机第 526 章以后才有；第 629–639 章联盟进攻母巢，市中心外能听到炮声；机车用蒸汽机车的录音，原文没写是哪种机车（推测）
  { id: 'brown', zone: 'farm', r: 1400 }, { id: 'changjiu', zone: 'farm', r: 1000 }, { id: 'songguo', zone: 'farm', r: 1000 }, { id: 'brown', zone: 'tractor', r: 1600, from: 526 }, { id: 'niuma_brick', zone: 'works', r: 420 },
  { id: 'lmc_station', zone: 'rail', r: 1600 }, { id: 'xifan', zone: 'rail', r: 5200 }, { id: 'qq_hive', zone: 'front', r: 17000, from: 629, to: 640 },
];
export const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v;
/** v 从 a 到 b 平滑地由 0 变 1；a>b 时反向 */
export const ramp = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const nearness = (d: number, r: number) => ramp(d, r * 2.2, r * .25);

/** 0 白天，1 夜里，晨昏渐变 */
export const dark = (h: number) => h > 12 ? ramp(h, 18.6, 20.2) : ramp(h, 6.4, 5);

export function mix(s: Hear): Record<Layer, number> {
  const n = (z: Zone) => clamp(s.near[z] ?? 0), out = ramp(s.alt, 1.4e5, 4e4), low = ramp(s.agl, 4000, 150), open = s.under ? .06 : 1, rain = s.weather === 'rain' ? 1 : 0, storm = s.weather === 'snow' || rain ? .5 : 0, deep = n('deep') * (s.alt < 0 ? 1 : .25);
  return {
    // 贴地是微风，几公里高空风最大，出了大气层没有风声
    wind: open * out * (1 - deep) * (.28 + .3 * ramp(s.agl, 30, 900) + .3 * storm), gale: open * out * ramp(s.agl, 900, 9000) * .5, air: out * low * open * (.22 + .16 * n('farm')) * (1 - deep),
    // 虫只在夜里、离地不高的地方叫；荒漠、下雪天、海面上和母巢附近没有
    insects: open * dark(s.hour) * ramp(s.agl, 420, 12) * (s.arid || s.weather === 'snow' || s.under ? 0 : rain ? .12 : 1) * (1 - ramp(s.sea, .2, .8)) * (1 - ramp(n('hive'), .05, .5)) * (1 - deep) * .34,
    city: open * out * Math.max(n('town'), n('mill') * .7, n('tech') * .6) * ramp(s.agl, 9000, 150) * (.5 - .22 * dark(s.hour)), kiln: open * n('works') * .5,
    sea: open * s.sea * ramp(s.agl, 5000, 60) * .75 * (1 - deep) + open * n('lake') * low * .16, rain: rain * ramp(s.agl, 6000, 300) * (s.under ? .05 : .7) * (1 - deep),
    space: ramp(s.alt, 9e4, 4e5) * .8, orbit: ramp(s.alt, 2e5, 2e6) * .42,
    vault: s.under ? .3 + .6 * n('vault') : n('vault') * .12, reactor: s.under ? n('vault') * .3 : 0, terminal: s.under ? n('vault') * .35 : 0,
    hive: n('hive') * .9, hive2: n('hive') * .5, fly: n('bugs') * (s.under ? .9 : .4), press: n('mill') * .55, steam: n('mill') * .3 + n('town') * .08, lava: n('mill') * .18,
    tech: n('tech') * .5, abyss: deep * .9 + n('rift') * .35 + (s.under ? .12 : 0),
  };
}
export type Shot = { clip: string; gain: number; /** 平均间隔（秒） */ every: number };
/** 当前环境里可能随机响起的单次音效 */
export function shots(s: Hear): Shot[] {
  const o: Shot[] = [], n = (z: Zone) => s.near[z] ?? 0, night = dark(s.hour) > .5, low = s.agl < 1800 && !s.under;
  if (low && night && !s.arid && !(n('hive') > .2)) o.push({ clip: 'owl', gain: .5, every: 34 });
  if (s.weather === 'rain' && s.alt < 12000) o.push({ clip: 'thunder', gain: s.under ? .12 : .7, every: 26 });
  if (n('hive') > .15) o.push({ clip: 'heart', gain: .75 * n('hive'), every: 7 }, { clip: 'growl', gain: .5 * n('hive'), every: 17 });
  if (s.under) o.push({ clip: 'metal1', gain: .22, every: 21 }, { clip: 'metal3', gain: .16, every: 37 });
  if (n('mill') > .2) o.push({ clip: 'metal2', gain: .45 * n('mill'), every: 9 }, { clip: 'metal1', gain: .4 * n('mill'), every: 12 });
  if (n('radio') > .2 || s.under && n('vault') > .3) for (const clip of ['radio1', 'radio2', 'radio3']) o.push({ clip, gain: .22, every: 48 });
  if (low && !night && n('tractor') > .2) o.push({ clip: 'tractor', gain: .5 * n('tractor'), every: 44 });
  if (low && n('town') > .25) o.push({ clip: 'truck', gain: .32 * n('town'), every: night ? 60 : 24 });
  if (!s.under && s.agl < 4000 && n('rail') > .15) o.push({ clip: 'train', gain: .45 * n('rail'), every: 75 });
  if (n('front') > .1) o.push({ clip: 'howitzer', gain: (s.under ? .12 : .5) * n('front'), every: 12 });
  if (n('deep') > .2) o.push({ clip: 'sonar', gain: .5 * n('deep'), every: 11 });
  if (s.alt > 3e5) o.push({ clip: 'radio3', gain: .12, every: 60 });
  return o;
}
