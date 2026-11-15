# v2 美术打样 · 来源与授权（2026-11-11，北京时间 11:31–11:43）

## 产物
| 文件 | 说明 |
|---|---|
| hero_sheet.png | 主角精灵表，透明底，288×192，48×48 帧，6 列×4 行；行序 下/左/右/上；每行第 0–3 列行走，第 4–5 列待机（呼吸） |
| hero_sheet.json | 帧尺寸、原点（x=24, 脚底 y=45）、Phaser 动画定义（walk-*/idle-*） |
| hero_preview.gif | 四向行走 + 待机预览，×4 最近邻放大 |
| gate_sample.png | 山门场景样图，480×270 原生像素，32 色 |
| gate_sample_x4.png | 同上 ×4 最近邻（1920×1080） |
| preview_combo.png | 主角放进山门 ×3 + 精灵表 ×3 的合成预览 |
| source/ | 模型原图、每次调用的提示词、调用日志 agnes_calls.jsonl |
| qa/ | sheet_qc 报告、调色板、plate.json |

## 生成方式
- 模型：Agnes `agnes-image-2.5-flash`，`POST https://apihub.agnes-ai.com/v1/images/generations`，用 box 上的 AGNES_API_KEY。**共 6 次调用**（主角 4 次、山门 2 次），没有用 OpenRouter、agy/Gemini、Codex CLI，没有充值。Agnes 返回里没有计费字段，单次费用未知。
- 采用的原图：
  - 正/背面行走：`source/hero_frontback_raw.png`（task_PExm9EgKQkbX6cHezikwp4sFi9pbnWox，提示词 hero_fb_p2.txt）
  - 侧面行走：`source/hero_side_raw.png`（task_I0JxmLIqbmZerudCRqz934tKiabymjTY，hero_side_p2.txt）；左向 = 右向水平镜像
  - 山门：`source/gate_raw.png`（task_MiectWmUtgNtutMI25oyc5krFCRY4tBl，gate_p2.txt）
  - 弃用：hero_p1（左右两行画成了正面）、hero_side_p1（四帧腿一样）、gate_p1（镜头太远，门只有主角一半高）
- 后处理（sprite-forge skill，MIT，`/home/box/agent-data/workflows/`，art_source=existing）：
  1. 自写 `work/key.py` 抠掉洋红底（模型给的不是纯 #FF00FF，skill 的键控阈值对不上）
  2. `sheet_qc.py spill` 原图检查 → `scale_frames.py`（同一缩放、脚底对齐到 48×48 画布，身高 42px，lanczos）
  3. 自写 `work/eyes.py`：把原图眼睛位置映射回 48px 帧，补 2px 深色眼睛（缩小后眼睛会糊没）
  4. `palette_tool.py build/apply`：28 色共享调色板、二值透明、去孤立像素
  5. 自写 `work/outline.py`：加 1px 深棕外描边；`work/assemble.py` 拼表、生成待机帧（腰线以上下沉 1px 的呼吸帧）和 GIF
  6. 山门：`generate2dmap/scripts/hibit_plate.py plate --size 480x270 --colors 32 --smooth 0`（多数投票降采样，不混色）
- 角色、寺院均为原创虚构「云栖小院」：牌匾留空，无文字、无 logo、无佛像或宗教偶像、无真实寺庙。

## 授权
- 美术：AI 生成（Agnes），无第三方素材。**Agnes 生成图的商用条款我没有找到原文核实**，正式上线前需要确认。
- Phaser 3.90.0（v2-proto/lib/phaser.min.js）：MIT，许可证附在 lib/PHASER-LICENSE.md。
- sprite-forge（generate2dsprite / generate2dmap / generate2dmedia）：MIT，0x0funky/agent-sprite-forge@6b3da5c。

## 袍色系统（里程碑 1 追加）
- `hero_robe_mask.png`：袍子像素掩码，与 hero_sheet.png 同尺寸，由 `work/robemask.py` 按袍色色阶生成，并去掉头部和腿部区域。
- `robe_variants.png`：五档袍色对照图，即 米白/灰蓝/茶褐/竹青/赭红 的正面与侧面待机帧，放大 3 倍；`work/hero_sheet_<色>.png` 是各档整张表，仅供预览。
- 换色在运行时完成（`v2-proto/robe.js`），没有额外调用图像模型；解锁铃声为 Web Audio 合成。

## 里程碑 1 美术修正（2026-11-11 北京时间 11:53–11:59）
- 新增 Agnes 调用 9 次（模型均为 agnes-image-2.5-flash，记录在 work/calls.jsonl）：
  - 1 次以图生图探测（reftest.png，确认 generations 接口的 `image` 参考图可用）；另试 1 次 `/v1/images/edits`，返回 503「no available server」，未出图。
  - 6 次以图生图：walkL（左向走路，采用）、walkR（朝向错，弃）、walkFB（前后走路，弃）、walkR2（朝向错，弃）、walkFB2（正面大步采用，背面弱弃）、walkR3（以镜像左向图为参考、去掉远侧挎包，采用）。
  - 2 次文生图：outer_t1（山门外：中式飞檐翘角、石狮一对、香炉、幢幡两面）、court_t1（小院：大殿、香炉、钟亭、池塘、银杏、竹）。
- 产物在 `v2m1/`：hero_sheet.png / .json / hero_preview.gif / hero_robe_mask.png。左向帧单独生成，不是镜像；挎包在角色左胯，所以朝左可见、朝右在远侧被身体挡住。
- 后处理：key.py 抠底 → scale_frames（身高 42、48×48、锚点 24,45）→ 30 色统一调色板 → outline.py 描边 → eyestamp.py 补眼 → assemble6.py 拼表。
- 地图：hibit_plate 量化到 480×856 / 32 色，复制到 v2/assets/。

## 里程碑 2 美术（2026-11-11 北京时间 12:44–12:45）
- 新增 Agnes 调用 7 次（agnes-image-2.5-flash，全部采用，0 次废弃；记录在 m2/gen/calls.jsonl）：
  - 6 次文生图：hall（木鱼殿内景）、bell（钟亭）、copy（抄经桌）、props（道具表）、fish（鱼表）、east（东院地图，请求 864×1536，实得 736×1312）。
  - 1 次以图生图：npc（知了 / 松云师父 / 阿墨，参考 work/gen/ref_front.png 保持画风）。
- 精灵：m2/sprites.py（抠底 key.py → 连通块切分 → 盒式缩小 → alpha≥110 二值化 → #2b1d16 1px 描边；鱼统一比例，最大 40px 宽，另出剪影）。
- 质检：sheet_qc spill（props warn / fish fail〔鱼表第 3 行压在格线上，改按连通块切分〕/ npc warn）；hibit_plate 四张底图状态均为 needs-visual-review，已人工目检。
- 主角修正：work/fix_m2.py（头部各帧非等比缩放 + 左向第 1 帧头部移植到 0/2/4/5 帧；右向补胸前背带；背面 1、3 帧抬腿 4px）→ v2m2/hero_sheet.png；work/robemask_m2.py → v2m2/hero_robe_mask.png（3086 px，颈部切线去掉下巴高光）。
- 累计 Agnes 调用：此前 15 次 + 里程碑 2 7 次 = 22 次。
## 里程碑 3 美术（2026-11-11 北京时间 13:35–13:36）
- 新增 Agnes 调用 6 次（agnes-image-2.5-flash，全部采用，0 次废弃；记录在 m3/gen/calls.jsonl）：
  - 4 次文生图：propsA（鱼形木鱼、木槌、单片落叶、蒲团等）、zen（禅堂内景）、rain（竹林雨亭）、propsB（东院小景道具表）。
  - 2 次以图生图：sit（主角盘坐，参考 work/gen/ref_front.png）、east2（东院重绘，参考 m2/gen/east_t1.png；请求 864×1536，实得 863×1538）。
- 精灵：m3/sprites3.py（按背景中位色距离抠底，容差 95，propsB 为 80 → 连通块 → 缩小 → 二值化 → 1px 描边；盘坐两帧量化到主角调色板）。
- 质检：sheet_qc spill（propsA warn〔boundary_band、safe_frame〕/ propsB warn〔safe_frame〕/ sit warn〔boundary_band、safe_frame〕，均无 failed，按连通块切分）；hibit_plate：pl_zen、pl_rain、pl_east2 状态均为 needs-visual-review，已人工目检。
- 字体：m3/font/（LXGW WenKai v1.530 原始 ttf、OFL.txt、subset_chars.txt、make_subset.sh）。
- 累计 Agnes 调用：此前 22 次 + 里程碑 3 6 次 = 28 次。
## 里程碑 4 美术（2026-11-11 北京时间 14:25–14:27）
- 新增 Agnes 调用 11 次成功（agnes-image-2.5-flash，记录在 m4/gen/calls.jsonl）；另有 1 次并发请求返回 HTTP 429（免费账号限速），未出图、不计入，20 秒后单独重试成功。
  - 6 次文生图：propsC（4×4 道具：圆木鱼、经幢、香炉、丹炉、药圃、种子 / 幼苗 / 四种草药、茶包 / 香囊 / 药包 / 种子包 / 竹篮）、foot（山脚岔路口，请求 864×1536，实得 736×1312）、dao（道观「青崖小观」，同上）、star（观星台）、qin（琴亭）、dan（丹房）。
  - 5 次以图生图：zen2（参考 m3/gen/zen_t1.png）、rain2（参考 m3/gen/rain_t1.png）、copy2（参考 m2/gen/copy_t1.png）、npc_dao（明溪道长动作表，参考 work/gen/ref_front.png）、poses（主角晨练动作表，同参考）。
  - 每条提示词都写明「中式建筑，不要日式：无鸟居、无石灯笼、无纸拉门，无文字，无神像」。
  - 两张动作表的第 3 格（拉弓式）都画出了真弓箭，弃用该格，只用 5 个动作；其余全部采用。
- 后处理：m4/sprites4.py（抠底容差 95 → 连通块 → 缩小 → 描边；动作帧脚底对齐 56×56）→ fix_dao.py（补胡须、换掉带子颜色）→ despill.py（去紫边 95 px）；木鱼鳞纹用 PIL 压暗像素。
- 质检：sheet_qc spill —— propsC fail（cross_cell 4 格：木鱼、经幢、香炉、药圃框贴着格线，切图时边缘可能少几像素；游戏里只用到木鱼和经幢，目检完整）；daozhang / hero_lian fail（只有第 3 格拉弓式越界，该格已弃用；用到的 5 格无越界）。hibit_plate 八张均为 needs-visual-review，已人工目检；foot / dao / star / qin / dan 有「透明像素按 RGB 读取」提示，foot / dao 提示 reduction 1.533 低于 2.0。
- 累计 Agnes 调用：此前 28 次 + 里程碑 4 11 次 = 39 次。
## 里程碑 4b 美术修改（2026-11-11 北京时间）
- 本轮 Agnes 调用 0 次。全部改动都是本地脚本在现有图上局部改，脚本放在 m4b/；改前的原图也在 m4b/（*_before.png）。
- 红枫换树（demaple.py）：东院中间的红枫改成秋黄银杏；山门外左下两棵橙红枫，上面一棵改成银杏，下面一棵改成桂花（深绿叶，点上细碎的米黄小花）。
  - 做法：只改树冠范围内偏红和偏橙的像素，按亮度分位映射到目标色阶，所以原来的明暗和叶簇形状都保留。
  - 银杏色阶取自小院现有银杏。树干区域只改明显的红叶像素。
- 木鱼（muyu_fix.py）：从 m4/muyu_noscale.png 出发。
  - 口缝：原来约 30×8 px 的黑缝，用上下漆面竖向插值填平，重画成 24×3 px 的暗缝，两端收尖。
  - 漆色：整体降亮度，改成深枣红。
  - 木纹：漆面横向平滑，竖纹减淡约 60%。
  - 鳞纹：压暗系数从 0.62 改为 0.86。
- 道长（dao_head.py）：取「马步冲拳」帧的头部（发髻、露脸、八字胡加短须），按发髻顶端对齐，换到其余 4 帧。举起的手臂重新盖回头部两侧。
  - daozhang_npc.png 按原裁剪框（x18、y8、19×46）从新的第 0 帧重新裁出。
  - sheet_qc spill：warn safe_frame（举手帧的手接近格子上沿），没有 failed。
- 累计 Agnes 调用：39 次（M4b 新增 0 次）。
## 里程碑 4c（2026-11-11 北京时间）
- 木鱼（m4b/muyu_fix_c.py）：缝右端 x42–45、y20–31 有一条 1 px 的淡竖线，是原缝右沿留下的。逐行在 x41 和 x46 两个正常漆面像素之间横向插值重铺，缝本身不动。改前的图是 m4b/muyu_m4b.png。
- 本轮 Agnes 调用 0 次，累计 39 次。

## 里程碑 5（2026-11-11 北京时间）
- 静室背景 assets/bg_jingshi.png：m5/jingshi_bg.py 程序绘制（PIL，固定随机种子），项目原创，没有调用 Agnes。蒲团复用 spr_cushion，打坐人物复用 hero_sit。
- 场景配乐 js/music.js、哼唱候选 v2/audio/hum-candidates/*.mp3（synth_hum.py）：全部合成，无录音、无 TTS、无采样，项目原创。
- 本轮 Agnes 调用 0 次，累计 39 次。

## 家园建筑与抄经堂标识（2026-11-15）
- 家园建筑由 `generate_home_map.py` 用 Pillow、固定随机种子原创程序绘制；无生图模型或付费 API 调用。原运行时家园图保留为 `home-original-master.png`，生成器只把重新绘制的屋体及接地范围 `(110, 370, 370, 645)` 合成到母版（右下边界不含），其余像素保留。
- 小屋是虚构的世俗居所，使用统一的灰绿瓦屋面、木构、暖墙与低石基；门阶与原小屋入口对齐。东院现有大殿的“抄经堂”牌匾、门框和门槛光圈由运行时绘制，底图沿用既有素材；不改变碰撞、交互或路线。
- PNG 与 lossless WebP 解码像素一致。相对母版的差异范围为 `(110, 374, 370, 645)`（右下边界不含），范围外无像素差异；浏览器模拟视口的视觉和路线另作运行时验收，不能替代真机结论。
- 原用户截图补取后确认：家园投诉画面实际在山脚，抄经入口投诉实际在小院钟亭旁。本批同时重绘山脚家园瓦檐门楼、石脚与短路（门楣保留唯一名称），移除钟亭旁硬金色 U 框，在原东院触发邻域绘独立石槛/光圈与“东院入口 · 抄经堂在院内”说明。均为 `world.js` 的原创程序图形，未改旧底图、热点、物理或相机；home 内新小屋与 east 大殿标识一并保留。
