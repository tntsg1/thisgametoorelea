// 图鉴展台的接口。模型写在 models/ 下，一件一个函数；灯光、镜头、剖切、引线和版面由展台负责。
import type * as THREE from 'three';
import type { Jobs } from '../../contracts/world.ts';
export type Finish = 'steel' | 'alloy' | 'paint' | 'ceramic' | 'gold' | 'silver' | 'copper' | 'rubber' | 'plastic' | 'glass' | 'cloth' | 'leather' | 'skin' | 'bone' | 'chitin' | 'wood' | 'paper' | 'lamp';
export interface MatOpt { /** sRGB 颜色，优先取 shared/style.ts 的 MAT、LOOK */ color?: string; rough?: number; metal?: number; /** 0–1，边角掉漆、刮痕和积灰的程度 */ wear?: number; /** 表面细纹的尺寸（米），默认按材质取 */ grain?: number; /** 细纹起伏强度 */ bump?: number; /** 使用顶点颜色 */ vertex?: boolean; double?: boolean; /** lamp 的亮度 */ glow?: number }
export interface Kit { mat(f: Finish, o?: MatOpt): THREE.MeshPhysicalMaterial; /** 当前章号，同一件东西在不同时期外形不同时用 */ chapter: number; /** 后台任务，几何体放到 Worker 里算 */ jobs: Jobs }
/** 数据行：名称、数值、章号、是否推测 */
export type Row = [label: string, value: string, ch?: number, guess?: boolean];
export interface Part { name: string; /** 引线落点（米，模型坐标），要在部件表面 */ at: [number, number, number]; ch?: number; guess?: boolean; /** 部件朝向；给了以后，背对镜头时引线隐藏 */ dir?: [number, number, number]; /** 只在剖开后显示 */ inner?: boolean }
export interface Exhibit {
  /** 单位米；落地物体以 y=0 为地面，正面朝 +z */ build(k: Kit): THREE.Object3D | Promise<THREE.Object3D>;
  rows?: Row[]; parts?: Part[];
  /** 剖切平面 [nx, ny, nz, d]：n·p + d < 0 的一侧被切掉 */ cut?: [number, number, number, number];
  /** 缓慢动作，t 为秒 */ tick?(t: number): void;
  /** 悬空展示，不画地面 */ float?: boolean;
  /** 初始视角：水平角、俯角（度），镜头距离相对默认值的倍数 */ view?: [yaw: number, pitch: number, zoom?: number];
}
