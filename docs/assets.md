# 素材

运行时文件在 `assets/`，由 `tools/assets.py` 从 `assets_src/raw/`（不进仓库）生成。全部可以公开使用。

| 文件 | 内容 | 来源 |
|---|---|---|
| `earth/height_lo.bin` | 全球高程，4 角分（约 7.4 公里） | NOAA ETOPO 2022，公有领域 |
| `earth/height_hi.bin` | 东经 66–136°、南纬 2° 到北纬 54°，1 角分（约 1.85 公里） | 同上 |
| `earth/color_lo.webp` | 全球地表颜色 8192×4096 | NASA Blue Marble Next Generation 2004-07，公有领域 |
| `earth/color_hi.webp` | 同高程高清区，4200×3360 | 同上 |
| `earth/province.bin` | 河谷行省高程，东经 103.2–114.7°、北纬 29.1–45.7°，每度 300 格（约 370 米） | NOAA ETOPO 2022 15 角秒，公有领域；经 `world/dem.py`、`world/province.ts` 加河流侵蚀；南部平原带由 `world/corridor.ts` 改成平原 |
| `earth/streams.bin` | 同一范围的河网，由 `world/province.ts` 算出 | 同上 |
| `earth/tuofeng.bin`、`earth/tuofeng_rivers.bin` | 落霞行省南部（驼峰王国），东经 90.7–94.1°、北纬 20–24.6°，每度 240 格，和同一范围的河网 | NOAA ETOPO 2022 15 角秒，公有领域；海湾和下游河谷由 `world/yinyue.ts` 改过，经 `world/province.ts` 加河流侵蚀 |
| `earth/yinyue.bin` | 银月湾一带 32 米一格的地形：小岛、水道、航道 | 由 `world/bay.ts` 在上一份高程上生成 |
| `earth/zhuobaer.bin`、`earth/zhuoxia.bin` 和各自的 `_rivers.bin` | 卓巴尔山脉和佩特拉（东经 97.2–102.3°、北纬 27–32.4°），出山以后的河谷（东经 92.2–97.95°、北纬 24.15–28°），每度 240 格，和同一范围的河网 | NOAA ETOPO 2022 15 角秒，公有领域；山口、戈壁、河谷由 `world/petra.ts` 改过，经 `world/province.ts` 加河流侵蚀 |
| `earth/poluo.bin`、`earth/poluo_rivers.bin` | 婆罗行省中部和永流河三角洲，东经 72.3–83.4°、北纬 15.6–21.2°，每度 240 格，和同一范围的河网 | NOAA ETOPO 2022 15 角秒，公有领域；三角洲岔流、金加仑港和蕉头湾的岸线由 `world/poluo.ts` 改 |
| `src/shared/oases.data.ts` | 落霞几片绿洲的范围，东经 83.5–105.5°、北纬 37.5–43.5°，每度 16 格 | 由 `world/oases.py` 从 NOAA ETOPO 2022（公有领域）的地形铺出来 |
| `src/shared/sands.data.ts` | 沙海的厚薄、彷徨沼泽的干湿，东经 73–105°、北纬 20–54°，每度 16 格，60 KB | 由 `world/sands.py` 从 `height_hi.bin`（同样来自 ETOPO 2022）的平坦程度算出来 |
| `earth/color_pv.webp` | 同一范围的地表颜色，15 角秒（约 500 米），2760×3984 | NASA Blue Marble Next Generation 2004-07，公有领域；南部平原带由 `world/corridor_color.py` 换成真实平原的纹理 |
| `tex/<名>_c / _n / _o / _h.webp` | 颜色、法线（OpenGL 方向）、ORM（R=遮蔽 G=粗糙 B=金属）、高度 | ambientCG，CC0 |
| `tex/tex.json` | 每套材质的来源、周期米数、线性平均色 | |

高程文件是自定义的 HGT1 格式，用 `src/shared/terrain.ts` 的 `decodeHeights` 解开。

材质名：`grass` `grass_dry` `forest` `litter` `dirt` `sand` `mud` `rubble` `gravel` `rock` `cliff` `rock_mossy` `snow` `asphalt` `road_worn` `concrete` `concrete_worn` `concrete_panel` `brick` `rust` `corrugated` `roof_tile` `paving` `bark` `plaster`。带透明通道的：`leaf_a` `leaf_b` `foliage`。

用法：`world.tex('concrete')` 返回 `{ map, normalMap, ormMap, metres }`。`avg` 用来让远处的纯色和近处的贴图亮度一致。

## 新增下载

用户已统一同意：只限 ambientCG、Poly Haven、NASA、NOAA 的免费公开素材，累计不超过 3GB（已用约 0.7GB），放 `assets_src/`。下完把文件名、来源、大小写进本文件。其他来源要先问用户。

用户点名使用的模型：

| 文件 | 用在哪里 | 来源 |
| --- | --- | --- |
| `src/shared/goddess.data.ts` | 银月湾、猛犸城码头和银月大教堂的银月女神像 | “Golden Sun Priestess”，作者 Noor Souza（Sketchfab），CC BY 4.0。有修改：去掉法杖上的太阳，减面，另加猫耳和月牙。署名不能删 |

## 地球底图会更换

`earth/` 下的四个文件现在是真实地球，之后会换成按小说重画的版本，格式和文件名不变，经纬度范围以文件头为准。引擎不要依赖真实地球的任何具体地形。

## 改动过的地球数据

`assets/earth` 由两步生成：`tools/assets.py earth` 从 NOAA、NASA 原始数据打包，再由 `world/edit.py height|color|rivers` 做少量改动（东海岸、海涯南海岸、漩涡海西口、大裂谷）并给河流寻路。未改动的底稿放在本机 `assets_src/earth_base`。`world/peek.py` 可以并排查看改动前后。
