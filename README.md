# 废土地球 · 3D 地图重建交接

这是给下一轮开发者的交接仓库。当前是第 13 版：TypeScript + Three.js 的单镜头无缝地球。先读 [总方案](docs/plan.md)，它在冲突处优先于其他文档。

```
npm ci
npm run dev        # http://localhost:5180
npm run check      # 类型检查和测试
npm run offline    # 生成双击可开的单 HTML（公开版，不含小说正文）
```

## 给接手的 AI

读完本页和 [共享约定](docs/shared.md)，按分工打开一份任务书。三方从同一个初始提交建分支，先跑 `node tools/check.mjs`（Node 22+，无需安装依赖）。

| 子对话 | 任务书 | 最先交付 |
|---|---|---|
| 1 | [引擎、性能、集成](docs/01-engine.md) | 可测帧时间的地球到厂区路线 |
| 2 | [资料、坐标、搜索、标注](docs/02-atlas.md) | 同一地点同一时期只有一套位置 |
| 3 | [场景、建筑、分级细节](docs/03-scenes.md) | 清泉市与巨石城连续区域、两座钢厂 |

### 用户要看的世界

自由探索母星，滚轮连续拉近到城市再到厂房，拖动、平移、倾斜和复位。地球上的名字、选择和真实模型必须对应。底部不要城市快捷列表或强制按章节游览，时期控制保留，章节与原著按需展开。避难所从外部看分层剖面。保留世界观比例和建筑差异，理想城按明亮宜居的乌托邦处理。兼容单 HTML 断网双击运行。

### 已有资源

- [实测坐标表](reference/anchors.json) 包括 26 个场景坐标系和 198 个地点的时序锚点。[解析器](tools/anchor.mjs) 和 [接口草案](contracts/atlas.d.ts) 可以直接用于原型。
- [12 版参考代码](reference/) 中的 bridge.js 负责坐标与合并场景，pond.js 是嵌入桥接函数末尾的片段，steel.js 创建工业模型，build.py 记录如何合成旧版。它们依赖旧发行包内符号。points.json 是原始样本，含方向提示及重复地名，优先使用运行时导出的 anchors.json。
- 08–11 原始模块工程未获得。12 版沿用 11 发行文件整理出的 base.js，再用固定行号替换。新主干从模块化 Three.js + TypeScript 建立，按区域加载，离线构建时内联。旧版只作迁移基准。
- 公开仓库不含原著、引文库或完整 HTML。持有私有资料的开发者可将本地包解压至 `private/v12/`，直接使用其中的 data.json。若只有 12 版 HTML，运行 `python tools/extract.py "本地文件路径"`，仅提取资料至 private/data.json，已有文件不会被覆盖。不要把这些内容提交到公开仓库。
- 原版交付 SHA-256 为 `734a081ea073e527a7d893a23556653805c52e16f00a39c2c7f826b5f51095e8`。在私包 v12 目录运行 `python build.py` 可生成旧 index.html 和 check.js。新工程不要依赖这一步。
