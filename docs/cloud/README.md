# 云端会话

每个云端会话只做一份任务，用中文工作和汇报。先读仓库根目录的 README.md，再读 docs/handoff.md、docs/plan.md（重点是“当前范围”）、docs/shared.md、docs/style.md 和 contracts/world.ts，然后照自己的任务文件做。云端机器怎么用，见 环境.md。

| 会话 | 任务书 | 负责的文件 |
|---|---|---|
| 检查 | 检查.md | src/engine 里的天空、大气、云、天气、光照、后期、夜间灯光；全局巡检 |
| 地图 | 地图.md | src/engine 里的地形、地面材质、植被、树、水面；src/scenes/ground.ts；城际道路、铁路、河流、村落 |
| 城市 | 城市.md | src/scenes/city 引擎本身和清泉市 |
| 西洲 | 西洲.md | src/scenes/city/sites/xizhou；天水市和北坡工业区 |
| 裂谷 | 裂谷.md | src/scenes/rift、src/scenes/bugela；落叶城和钢铁之心号 src/scenes/city/sites/luoye |
| 避难所 | 避难所.md | src/vaults |
| 图鉴 | 图鉴.md | src/gallery 的展台、内核和舰站、载具、飞机、列车、装备、物品 |
| 图鉴二 | 图鉴二.md | src/gallery/models 里新建的生物、外骨骼与动力装甲、武器文件 |
| 图鉴三 | 图鉴三.md | src/gallery/models 里新建的工程机械、学院、义体、企业设备文件，以及 33 条还没有模型的旧条目 |
| 人形 | 人形.md | src/gallery/models 里的 body.ts、mutants.ts、greens.ts、fliers.ts、deep.ts、plague.ts、plague2.ts、tyrant.ts、nightmare.ts |
| 瑞谷市 | 瑞谷市.md | src/scenes/city/sites/ruigu |
| 红河镇 | 红河镇.md | src/scenes/city/sites/honghe |
| 垃圾城 | 垃圾城.md | src/scenes/city/sites/laji |
| 理想城-地标 | 理想城-地标.md | src/scenes/city/sites/lixiang/marks |
| 理想城-空中 | 理想城-空中.md | src/scenes/lixiang |
| 云上市 | 云上市.md | src/scenes/city/sites/yunshang |
| 永东市 | 永东市.md | src/scenes/city/sites/yongdong |
| 云下市 | 已做完，见 进度-云下市.md | src/scenes/city/sites/yunxia |
| 云间-地形 | 云间-地形.md | world/province.ts、src/shared/terrain.ts、water.ts 的多份支持；assets/earth 里云间的高程和河网 |
| 云间-城外 | 云间-城外.md | src/scenes/land 的多省支持；云间的公路、村镇和手工地点 |
| 云间-补漏 | 云间-补漏.md | src/scenes/city/sites/lixiang 里的五处；src/vaults 的 6 号避难所 |
| 云间-战前遗存 | 云间-战前遗存.md | src/scenes/city/sites/yjrelic |
| 理想城-内部 | 理想城-内部.md | src/vaults/lx；四个云端会话分工，见任务书 |
| 海涯-地形 | 海涯-地形.md | world 里海涯的高程和河网，src/scenes/land 里海涯的道路、铁路、村落、山口 |
| 海涯-海岸 | 海涯-海岸.md | src/scenes/city/sites/haiya1、haiya182、haiya10、yanshan |
| 海涯-地下 | 海涯-地下.md | src/vaults 里的 20 号、182 号避难所和海北市地下 |
| 主会话 | — | 合并、查原文、北郊新场地 src/scenes/city/north*.ts、音频、本机测速 |

**同时在跑的对话最多 4 个，主会话、本地和云端合计。** **2026-12-24 起全部转做海涯行省**：裂谷（great-faraday）做 海涯-地形，瑞谷市（tender-ride）做 海涯-海岸，避难所（happy-mayer）做 海涯-地下；图鉴二（ecstatic-knuth）停着。已经做完的地方不再打磨。

需要改别人负责的文件时，只做最小改动，并在进度里写明。

## 规则

- 项目是小说《这游戏也太真实了》的可自由探索 3D 地球地图，一个镜头从太空连续缩放到街道和避难所内部。用户要求极致真实，在 GTX 1080 上 60 帧，成品是双击 HTML 就能打开的离线文件夹。
- **不要给主会话发消息**，每条都要用户手动同意。进度、问题、需要查的原文都写进自己分支的 `docs/cloud/进度-<任务名>.md`，开头固定放“给主会话”一节，最新的在最上面：时间、提交号、做完什么、看过哪些图、没验证什么、需要主会话做什么。主会话的答复在 main 的 `docs/cloud/答复.md`。
- 遇到问题不要停下来等：写明判断，按最合理的做法继续，有答复再改。
- 只推自己的分支，不要直接推 main，不要自己合并。提交和 PR 不加署名行。每完成一小项就提交并推送。每做完一项先合并一次 main。
- 仓库是公开的：不能放小说原句、本机路径、邮箱、录音。依据写成自己的话加章节号；没写到的标“推测”。`data/atlas.json` 里每个地点的 facts 是已经转述好的依据，先查它。
- 素材只能来自 ambientCG、Poly Haven、NASA、NOAA。
- docs 里提到的 run_limited.py 只针对用户的 Windows 电脑，云端不需要。
- 没看过的画面、没测过的数字要写明，不要写“应该没问题”。只报测试通过不算完成。

## 画面标准（所有会话都一样）

1. 从太空、500、60、12、3 公里、400 米、90 米到室内，每一级都有内容，不闪、不跳、不突然出现。
2. 按真人尺寸做：门约 2.1 米，层高约 3 米，车道 3–3.5 米。
3. 每样东西看得出功能和做法：结构、接缝、管线、磨损、修补都是实体，不靠贴图冒充，不能是几个方块拼成的。
4. 白天的光和阴影要像照片；夜里灯从窗户、路灯、作业区和设备发出，没人的地方不亮。
5. 随时间轴变化：按章节出现、损毁、重建。界面默认停在第 630 章。
6. 每一处交付都附 90 米、400 米、3 公里三张图（小图放 `docs/cloud/预览/`，每张不超过 250 KB），自己先打开看，对照上面逐条写“通过”或“没通过”。

## 剖面在哪里看

有 `tower` 的剖面（楼、船、桥、体育场）只在图鉴“建筑内部”里打开，地图上点它只看外观和卡片。没有 `tower` 的（避难所、母巢、地铁、地下车库）两边都能看。检查新做的剖面时，用 `{panel:'gallery',arg:'in:<剖面编号>:all'}` 打开；交付前重跑 `node tools/outside.mjs`，给新楼算一个看外观的位置。
