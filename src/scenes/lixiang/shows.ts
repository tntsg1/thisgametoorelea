// 理事会大厦的银幕在哪几章放什么。没列到的章节放平时的广告。
// 原文写到的：第 500 章放战争胜利的影像，第 514 章放炸鸡店的开业广告。画面的构图、别的几条和各条放到哪一章为止都是推测。
export interface Show { /** 从哪一章到哪一章（含） */ a: number; b: number; /** 贴图 lixiang_show_<img>.webp，由 tools/lixiang_show.mjs 生成 */ img: string; /** 贴图里并排几幅 */ n: number; /** 大字，要在 type.ts 的 TITLES 里 */ title: string; /** 店名；有店名的按广告排版 */ shop?: string }
export const SHOWS: Show[] = [
  { a: 500, b: 507, img: '500', n: 2, title: '前线大捷' },
  { a: 514, b: 517, img: '514', n: 1, title: '今日开业', shop: '肯打鸡' },
  // 第 863 章的听证会在这栋楼里开；会场的画面同时放到银幕上是推测
  { a: 863, b: 864, img: '863', n: 1, title: '公开听证' },
  // 第 1061 章第一批货物运往拉格朗日点，里面有理想城生产的材料；放到银幕上是推测
  { a: 1061, b: 1077, img: '1061', n: 1, title: '首批启运' },
];
export const showAt = (ch: number): Show | undefined => SHOWS.find(s => ch >= s.a && ch <= s.b);
/** 夜里放全息烟花的章节：第 500 章写到了；新纪元开始那几章（1059、1060）是推测 */
export const festive = (ch: number) => ch >= 500 && ch <= 501 || ch >= 1059 && ch <= 1060;
