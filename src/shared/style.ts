// 统一画风的唯一来源：颜色、灯光信号、势力外观、调色。所有模块从这里取值，不要自己写颜色。规则见 docs/style.md。
export type RGB = [number, number, number];
/** 十六进制 sRGB → 线性 0–1，建模和着色器用 */
export const lin = (hex: string): RGB => [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }) as RGB;

/** 界面颜色 */
export const UI = { ink: '#07101a', panel: 'rgba(8,18,30,.86)', raise: '#12283c', line: '#24465f', edge: '#4d9cc9', holo: '#86d6ff', amber: '#ffb84d', alert: '#ff5a45', ok: '#7fe0b0', text: '#e2f0f8', dim: '#90adbf' } as const;

/**
 * 三色信号。整个世界的自发光只用这三类，夜里从高空就能看出那里是什么：
 * tech 淡蓝 = 战前科技、避难所、仍在供电的设备；life 琥珀 = 幸存者的灯火、炉火、车灯；bio 猩红 = 母巢、菌毯、变种、危险。
 * alarm 只用于航空障碍灯和警示灯，闪烁，面积要小。
 */
export const SIGNAL = { tech: '#7fd0ff', life: '#ffae52', bio: '#ff2f2a', alarm: '#ff4a30' } as const;

/** 发光面用的线性颜色。比 SIGNAL 更饱和，因为色调映射会把亮处洗白；强度取 1–4，光晕交给引擎的泛光 */
export const EMIT: Record<keyof typeof SIGNAL, RGB> = { tech: [.05, .42, 1], life: [1, .36, .045], bio: [1, .025, .02], alarm: [1, .07, .015] };

/** 基础材质色（sRGB）。战前结构用 alloy、graphite、ceramic；幸存者加建用 rust、concrete、canvas。 */
export const MAT = { alloy: '#8d989f', graphite: '#2b333a', ceramic: '#cfd6d8', concrete: '#8b8982', rust: '#7a4a30', canvas: '#8d7c5b', vaultBlue: '#1f5fa8', hazard: '#d9a02b', glass: '#0d2230', flesh: '#7c1a1c', fleshDark: '#2c1114', /* 地面与植被 */ asphalt: '#3b3c3d', soil: '#5c4a38', sand: '#a08f74', olive: '#4a5230', straw: '#8d8455' } as const;

export type Shape = 'gear' | 'spear' | 'hex' | 'orbit' | 'canyon' | 'wall' | 'flame' | 'sun' | 'tusk' | 'drop' | 'wing' | 'wave' | 'dome' | 'open';
export interface Look { /** 主色、辅色（sRGB），用在旗帜、涂装、招牌，面积不超过一成半 */ main: string; trim: string; /** 徽记 */ mark: Shape; /** 主要结构材质 */ body: keyof typeof MAT; /** 建筑和载具的轮廓规则 */ form: string; /** 自发光信号 */ light: keyof typeof SIGNAL }
/** 势力外观。徽记和配色大多是推测，原文有依据的在 docs/style.md 注明章号。键与 data/meta.json 的 factions 一致。 */
export const LOOK: Record<string, Look> = {
  union: { main: '#2f7fe0', trim: '#e8eef2', mark: 'gear', body: 'alloy', form: '齿轮、圆角矩形模块、外露管线；战前合金与手工加建并存', light: 'life' },
  legion: { main: '#a3271f', trim: '#c9a24a', mark: 'spear', body: 'graphite', form: '竖向尖锐、对称、厚重装甲板、铆接肋；黑色为底', light: 'alarm' },
  corp: { main: '#dfe7ea', trim: '#48c0ff', mark: 'hex', body: 'ceramic', form: '六边形与流线曲面、无外露管线、整面全息墙', light: 'tech' },
  academy: { main: '#3fae8a', trim: '#dfe9e4', mark: 'orbit', body: 'ceramic', form: '圆环、球形罩、细长天线阵；洁净，少装饰', light: 'tech' },
  rift: { main: '#d6a33a', trim: '#3a3f44', mark: 'canyon', body: 'alloy', form: '嵌进岩壁的巨型分层结构、竖井、重型闸门', light: 'tech' },
  jushi: { main: '#8f97b8', trim: '#d9a02b', mark: 'wall', body: 'concrete', form: '同心圆、巨大混凝土块、浇筑分格、烟囱', light: 'life' },
  bugela: { main: '#9aa4ab', trim: '#c96bff', mark: 'open', body: 'graphite', form: '不对称的拼接高楼、裸露机械、仿生人流水线', light: 'tech' },
  jiaogu: { main: '#94643f', trim: '#d8cbb0', mark: 'tusk', body: 'rust', form: '尖刺、骨架、废车壳堆叠', light: 'life' },
  torch: { main: '#a457b8', trim: '#ff8a3c', mark: 'flame', body: 'concrete', form: '高耸尖塔与垂直线、集会广场、火盆', light: 'life' },
  xilan: { main: '#d08a35', trim: '#7b1f2b', mark: 'sun', body: 'concrete', form: '层层台基、拱门、高墙与密集平顶屋', light: 'life' },
  boluo: { main: '#d08a35', trim: '#2f8f6a', mark: 'sun', body: 'concrete', form: '同西岚旧城，加新建厂房', light: 'life' },
  mammoth: { main: '#a6ad3a', trim: '#e6dfc4', mark: 'tusk', body: 'canvas', form: '营帐、木寨墙、火炮阵地', light: 'life' },
  oasis: { main: '#d8bb5a', trim: '#2f8f9f', mark: 'drop', body: 'concrete', form: '厚土墙、小窗、遮阳布、水渠环绕', light: 'life' },
  falcon: { main: '#b8705a', trim: '#e9d9a8', mark: 'wing', body: 'concrete', form: '同绿洲，加防空塔和机场', light: 'life' },
  lizard: { main: '#6fae8a', trim: '#d8bb5a', mark: 'drop', body: 'concrete', form: '同绿洲，加学院援建的白色设备', light: 'life' },
  southfed: { main: '#2fa79c', trim: '#f0e2b8', mark: 'wave', body: 'canvas', form: '栈桥、木屋、船坞、棕榈叶顶', light: 'life' },
  southsea: { main: '#2fa79c', trim: '#f0e2b8', mark: 'wave', body: 'canvas', form: '栈桥、木屋、船坞、棕榈叶顶', light: 'life' },
  v70: { main: '#3e9fc6', trim: '#ffd9a0', mark: 'dome', body: 'alloy', form: '耐压球壳、环形连廊、潜艇泊位、舷窗', light: 'tech' },
  wunion: { main: '#a3271f', trim: '#e8eef2', mark: 'spear', body: 'graphite', form: '同军团', light: 'alarm' },
  eastemp: { main: '#b5713a', trim: '#c9a24a', mark: 'spear', body: 'graphite', form: '同军团', light: 'alarm' },
  northemp: { main: '#7289b5', trim: '#c9a24a', mark: 'spear', body: 'graphite', form: '同军团', light: 'alarm' },
  newfed: { main: '#cf7d5d', trim: '#e8eef2', mark: 'spear', body: 'graphite', form: '同军团', light: 'alarm' },
};

/**
 * 默认调色，放在色调映射和 sRGB 编码之后：暗部偏冷、亮部偏暖、植被向枯草色偏。k = 0 时完全是自然档。
 * 着色器：c = grade(c, uLook)。引擎的“观感”设置只改 uLook，不要另写第二套调色。
 */
export const GRADE_GLSL = /* glsl */`
vec3 grade(vec3 c,float k){vec3 W=vec3(.2126,.7152,.0722),s=c;float l=dot(c,W),g=clamp((c.g-max(c.r,c.b))*5.,0.,1.);
 c+=g*(l*vec3(1.17,1.02,.68)-c)*.72;l=dot(c,W);float lo=1.-smoothstep(0.,.42,l),hi=smoothstep(.35,.95,l);
 c*=1.+lo*vec3(-.15,-.01,.2)+hi*vec3(.07,.015,-.09);c+=lo*vec3(.004,.010,.020);c=clamp(c,0.,1.);c+=(c*c*(3.-2.*c)-c)*.24;l=dot(c,W);return mix(s,clamp(l+(c-l)*1.05,0.,1.),k);}
`;
