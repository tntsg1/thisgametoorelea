# 交接（2026-12-22）

工作从本机转到云端。先读 README.md、plan.md、shared.md、style.md 和 contracts/world.ts，再读这里。

## 规则
- main 只由本地主会话合并。云端会话各用一个分支，推送后开 PR，不要自己合并。
- 仓库是公开的：不放小说原句、本机路径、邮箱、录音。依据写成自己的话，后面加章节号。
- 写“看过”只指真正打开过截图；没看过、没测过的要写明。60 帧只能在有 GTX 1080 的本机上测，云端不要下结论。
- 提交和 PR 不加署名行。

## 一、地球与引擎（src/engine、src/shared）
已有：地形、镜头、大气、剖面、水面、云和天气、植被、深度预绘、移动时动态降分辨率（scaler.ts）、网格分帧上传（uploader.ts，每帧约 6 MB）、着色器等待（gate.ts）、几何即传即释放（world.prime）。
待办：
1. 从 10 公里连续拉到太空再拉回，P99 不超过 20 毫秒（本机测）。
2. 太空里的月光反光只减弱了 85%，没有去掉，也没看过画面。
3. 室内测光接口 world.setInterior 已加（src/engine/meter.ts），404 已接上；画面还没看过，要在 21:00 看 B1、B2、B3 的剖面和漫游。
4. 照片档检查、夜面陆地亮度、地面反射光、贴图层夜间灯光、黄昏长影。

## 二、资料与图鉴（src/atlas、src/gallery、src/vaults）
图鉴 154 项，已有模型 26 项。
已有：heart pioneer orion gemini v_d97 v_alliance v_conqueror v_chimera v_viper v_allyjet v_air w_scythe w_gauss w_pipe w_lance d_missiles f_deathclaw f_mutant f_mutranks f_gnawer f_crawler f_crab f_cow f_north f_vermin m_silver
缺 128 项：
- 舰站 judge zhiyuan tianting tiangong dolphin；货币 m_chips m_dinar m_lizard m_xilan m_credit
- 装备 g_vm g_hammer g_c2 w_hummingbird f_qiqi d_seagull d_quads r_hellhound r_spiders r_kingcrab
- 装甲 a_kv1 a_light a_heavy a_p10a a_dragoon a_miner a_gold a_tiebi a_xiaguang a_sealion a_shield a_shiyue a_xianfeng a_lieshou a_xiniu a_type2
- 生物 f_hyena f_croc f_niko f_clawmother f_tyrant f_butcher f_giant f_rotknight f_queen f_batwing f_deathlizard f_sandworm f_seamonster f_hive f_bomber f_moth f_ghostbug f_lizardman f_fishman f_hoofed f_jungle f_ants f_water f_yaoguai f_longxi f_serpents f_bioweap f_greens f_wildlizard f_seacrab f_crocephant f_ox f_owl
- 武器 w_fist w_pu9 w_g9 w_bow w_magsling w_phase w_x2 w_ld50 w_python w_arbiter w_bolter w_cav11 w_type10 w_townguard w_maxim2 w_silversnake w_gascan w_spg9 w_heatray
- 载具 v_wanderer v_firebow v_train v_slimetank v_orca v_airships v_ships v_ray v_greyhound v_weasel v_beast v_gator v_mule v_legionair v_goblinprop v_yunting v_rivalair v_haojiao
- 12 月 22 日核对原文后新增 a_bieshi a_nightmare v_bison v_hellbike v_fk1 v_attacksub v_northfleet v_rescue w_storm w_eagle f_dogbat f_scorpion（外观依据已发给图鉴会话）
- 物品 i_blackbox i_pods i_paste i_fusion i_mind i_clone i_raydrone i_androids i_pangu i_memory

建模内核在 Worker 里纯计算，不引用 three；新模型写成 `Model`，在 list.ts 登记。
- 生物用 sdf.ts：`new Field()`，`c` 锥形胶囊、`e` 椭球、`t` 变径曲线条、`b` 圆角盒、`fn` 任意函数；`k` 是融合宽度，`cut` 挖除，`both` 镜像；`skin` 是表面起伏，必须同时给最大幅度 `amp`。`mesh(格距)` 或 `parts(b, 粗格距, [[lo, hi, 细格距]])` 出网格，再用 `b.raw` 写入；粗细两块要重叠约 2.5 个粗格。
- 类人用 body.ts，四足用 fauna.ts 的 `trunk`、`muzzle`，蜥蜴头用 beasts.ts 的 `drake()` 加 `drakeBits()`，硬表面用 geo.ts 的 `B`（参考 tanks.ts、ships.ts）。
- 上限：每项 25 万三角、12 次绘制调用。超过的有：heart 125.6 万、f_north 102.4、f_mutranks 约 99、v_d97 86.2、f_vermin 72、pioneer 69.6、orion 53.4、gemini 49、f_mutant 40.2、f_cow 36.4、f_crab 35.9、f_gnawer 35.4、f_deathclaw 32.3、f_crawler 27.3。武器、坦克、飞机没有重新核对。

第一批先做到能验收的 12 件：heart f_deathclaw f_crab w_gauss（减面）；tianting a_kv1 a_light a_heavy a_p10a f_tyrant g_vm g_hammer（新做）。外观依据：
- tianting：银色环形圆盘，靠近太空电梯末端旋转；坠海后被猩红触须缠满（657）。
- a_kv1：骨架式，铝合金加少量塑钢，不到 30 斤，12 组马达，额外负重 200 公斤（68）；胸前可拆弧面钢板厚 20 毫米，两根龙骨（109）。
- a_light：聚合物复合甲片，带目镜头盔，肩上有巴掌大的侦察无人机（139 起）。a_heavy：五式改进型，抗冲击波和破片（240），刚性甲从脚趾包到头（279），漆黑带蓝纹。
- a_p10a：克莱因蓝，棱角分明，净重 1100 公斤，胸甲是 70 毫米复合钢加陶瓷弧面，背部两台增压推进器（184）。f_tyrant：约三米，皮肤角质化，肌肉虬结发黑（160）。
- g_hammer：锤柄插入锤身处有微型冷聚变电池，柄末端有荧光电量标记，可在锤头前后喷压氮气，无储气罐（72）。g_vm：腕载带屏，后期有全息投影，各代外形写得少，标“推测”。
- f_lizardman：约两米，墨绿鳞、琥珀眼、有尾（28、31），怕冷，裹鹿皮大衣（67）。f_hive：暗红菌毯，大腿粗的菌丝连到邻楼，有红色卵体（264、279），不发光。
- 其余条目先看 data/ 里的资料；没写外观的按功能推测并标“推测”。
404 号避难所要复查：夜里 B1、B2 是否过亮；选地下楼层时地面建筑是否挡住；B4 有没有灰色实心块，终端室有没有白色闪线。

## 三、城市与场景（src/scenes）
外围矮楼：3.1 公里以外用实例方块（boxes.ts），一直画到离城区边缘 240 公里，矮于半个像素的不画；14 公里以外全城只用方块，高楼叠成两三段。布朗农庄在 farm.ts。
内存没有达标（1280×720）：太空 2626 MB，目标 1600；42 公里采样到 3641 MB 后显卡上下文丢失。三个城市线程的堆已用 357、285、97 MB，完整规划约 154 MB（建筑 95、街坊 46、其余 13）。
待办：
1. 建筑记录改成紧凑数组；第 0 级一块跨 16 公里，要逐格生成、用完就丢；查主线程数组为什么从 350 MB 涨到 622 MB。方块的实例矩阵要到第一次绘制才释放副本，也要提前释放。
2. 立面着色器占十几毫秒：先查各个 `K==…` 分支是否全部执行。
3. 画面：断楼黑斑、街道树木和地面、孢子云、瓦片先粉后灰、白色灯带；卫星城区边缘的直角街坊；郊外土路偏紫。
4. 巨石城、曙光城近景，再做菱湖和 81 号钢铁厂。

## 工具
- `tools/look.ts`：不开浏览器看城市建模，单线程光栅化成 PNG，云端可以直接用（用法在文件开头）。
- `tools/shot.mjs`：逐个机位截图。`tools/jobs.mjs`、`tools/stall.mjs`、`tools/workermem.mjs`：任务、卡顿、内存。
