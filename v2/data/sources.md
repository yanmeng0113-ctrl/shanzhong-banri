# 山中半日 v2 · 素材来源与授权（里程碑 1，2026-11-11）

## 2026-11-17 当前背景配乐与来源补记

- 山门外使用 `audio/bgm/outer-loop-v1.mp3`；家园及小屋、田使用 `home-loop-v1.mp3`；东院与抄经活动共用 `copy-loop-v1.mp3` 及同一播放器进度。云栖小院／佛堂仍共享指定《大悲咒》片段，道观／静室仍共享《空山归》。当前这些场景均不再使用《心经》背景录音。
- 三首新曲于 2026-11-16 按项目定稿提示词，使用老板已有豆包创作版资源包的 `seed-audio-1.0` 接口生成。老板明确确认音频授权已解决，并授权生成、用于本游戏及发布；此处记录老板的确认和来源，不把 AI 生成等同于 CC0 或许可证证明。未使用预检草案中的 GenBGM 接口。
- 三份成功原件保留，当前循环派生各 119 秒、1,905,213 字节。原件文件名、源与派生 SHA-256、处理和授权依据统一记录在 [背景音频 README](../audio/bgm/README.md)；生成与发布记录见 [2026-11-16 三曲报告](../../review/new-bgm-2026-11-16.md)，东院共享变更见 [2026-11-17 发布报告](../../review/east-copy-shared-2026-11-17.md)。
- 当前构建排除三份已退役的《心经》背景文件，原件和派生仍保留在源码。禅堂经文按字幕静读。共享播放器、资源失败缓存、程序回退及明确重试的语义见背景音频 README；本轮源码与生产验收的对应关系见 [Muse 审核处置记录](../../review/muse-fixes-2026-11-17.md)。
- 下列按日期记录的旧场景安排及“本地开发／尚未部署”标题保留为历史快照，不作为当前配乐或部署状态。真实 iOS、人工听辨与后台恢复的待验状态不因本次文档同步而关闭。

## 2026-11-15 授权确认与当时场景安排（历史）

- 老板于北京时间 2026-11-15 明确确认本轮讨论的游戏素材（包括 Agnes 美术）“这些均已获得授权”。此处记录老板的确认；未取得或逐项审阅许可证原件，不将生成、换色或编码转换视作授权证明。下文待核条目保留为历史记录。
- 2026-11-15 当时安排：云栖小院与佛堂共享既有《大悲咒》262 秒片段及播放进度；佛堂仅保留自由木鱼交互，不显示经文字幕。山门外、家园、东院、抄经堂当时使用剪去开头 40 秒的《心经》派生文件。当前配乐以文首 2026-11-17 记录为准。全局静音始终控制全部音量；派生命令、哈希和技术检查见 [背景音频 README](../audio/bgm/README.md)。
- 媒体预解锁使用内联的原创 20ms 零值 PCM（8 kHz、单声道、16-bit WAV），仅在玩家进入的点击内解锁媒体实例，无可听内容；不替代或改编三段现有录音。原音轨保留，iOS 实际验听仍待复测。

## 独立家园地图（本地开发，尚未部署）

- `assets/map_home.png` 与 `assets/map_home.webp`：由 `v2-art/generate_home_map.py` 程序绘制，复用项目已有的 `assets/spr/d_*` 植被及岩石小景；WebP 为对应 PNG 的无损版本。没有调用生图服务或修改原素材。实际游戏画风仍待统一试玩评估。

## 场景背景录音（本地开发，尚未部署）

- `audio/bgm/kongshan-gui.mp3`：老板确认私有 Drive 文件 `1CSQsLtmOggWMfXDlauhIWxXlTJJ5Xa7k` 为《空山归》，原创或 CC0、可用于游戏；用于青崖小观。该文件按原字节保存，来源、授权陈述与哈希见 `audio/bgm/README.md`；不据此推断特定 CC0 条款或生成账户套餐。实际游戏内听感尚未验。
- 历史场景安排以文首 2026-11-17 记录为准；当前音轨和剪辑记录见 [背景音频 README](../audio/bgm/README.md)。

## 竹林听雨实录（本地开发，尚未部署）

- `audio/ambient/rain-loop.mp3`：老板选定的 [Ylmir「Rain (loopable)」](https://opengameart.org/content/rain-loopable) 原 MP3 第 3 段；发布页标注 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。2026-11-15 改为与 `audio-originals/ylmir-rain/rain-3-original.mp3` 完全相同的原字节，不混合成笛或替代雨声；失败显示重试。原文件、许可、哈希及旧处理记录见该目录 README。实际设备听感仍须另验。

## 地图无损格式转换（本地开发，尚未部署）

- `assets/map_{outer,court,east,foot,dao}.webp`：由项目中对应的 Agnes 生成 PNG 用 `v2-art/convert_maps_lossless.py` 转成无损 WebP，保留原 PNG；自动测试逐像素核对 RGBA 一致。仅改变编码，不改变素材来源；沿用原素材尚待核实的授权状态，不能据此认为已满足发布要求。
- `assets/east_ginkgo_front.png`：从项目已有 `map_east.png`（与运行时 `map_east.webp` 逐像素一致）提取银杏树冠和树干，制成透明遮挡层；未生成新美术素材，来源沿用原东院底图。
- `assets/court_south_gate_front.png`：从项目已有 `map_court.webp`（与 `map_court.png` 逐像素一致）提取南门屋檐和木柱，制成门洞及路面透明的遮挡层；未生成新美术素材，来源沿用原小院底图。

## 访客形象（本地开发，尚未部署）

- `assets/looks/*_{walk,sit,exercise}.png`：由项目现有 `hero_sheet.png`、`hero_sit.png`、`hero_lian.png` 用 `v2-art/build_looks.py` 程序化修改发型与发带生成，保留原有帧尺寸、位置和袍色掩码区域；未调用生图服务。继承原始角色素材的来源与授权情况，Agnes 商用条款仍待核实。
- 肤色由游戏内对未被袍色掩码覆盖的皮肤色阶进行本地变换；袍色仍按既有掩码独立叠加。

| 素材 | 来源 | 授权 / 说明 |
|---|---|---|
| assets/hero_sheet.png（主角 6×4 帧） | Agnes `agnes-image-2.5-flash` 生成（文生图 + 以参考图生图），sprite-forge `generate2dsprite` 管线后处理（抠底、缩放、统一调色板、描边、补眼） | 自制生成图；Agnes 商用条款未逐条核实 |
| assets/hero_robe_mask.png | 由 v2-art/work/robemask6.py 从精灵表计算 | 自制 |
| assets/map_outer.png、map_court.png | Agnes 文生图（736×1312）→ `generate2dmap` hibit_plate 量化到 480×856 / 32 色 | 自制生成图；无真实寺名、无文字标识、无造像特写 |
| 钓鱼的鱼、木鱼殿内场景 | 里程碑 2 起改为 Agnes 像素图（见下表）；里程碑 1 为代码绘制 | 自制 |
| 音效、环境声 | 本里程碑时为 Web Audio 实时合成（audio.js） | 自制；当前竹林雨声的实录例外见文首 |
| 禅堂《心经》静读字幕 | 《般若波罗蜜多心经》，唐 玄奘 译，CBETA T0251 | 古籍原文，公有领域 |
| lib/phaser.min.js | Phaser 3.90.0 | MIT（见 lib/PHASER-LICENSE.md） |
| 制作工具 | sprite-forge skills（generate2dsprite / generate2dmap / phaser-gamedev） | MIT，仅用于制作，不随包分发 |

## 里程碑 2 新增（2026-11-11）
| 素材 | 来源 | 说明 |
|---|---|---|
| assets/bg_hall.png（木鱼殿内景）、bg_bell.png（钟亭）、bg_copy.png（抄经桌） | Agnes 文生图 1024² → generate2dmap hibit_plate 320×320 / 32 色 | 无文字、无造像、无真实寺名 |
| assets/map_east.png（东院 · 抄经堂） | Agnes 文生图 736×1312 → hibit_plate 480×856 / 32 色 | 同上 |
| assets/spr/*.png（钟、撞木、木鱼、木槌、扫帚、银杏叶、枫叶、毛笔、砚台） | Agnes 文生图道具表 → 抠底、分连通块、缩放、alpha 二值化、1px 描边（v2-art/m2/sprites.py） | 透明底 |
| assets/fish/fish_*.png 与 *_sil.png（5 种鱼及剪影） | Agnes 文生图鱼表 → 同上；剪影为同轮廓单色 | 透明底；图鉴未解锁显示剪影 |
| assets/spr/monk.png、master.png、cat_sit.png、cat_lie.png（知了、松云师父、阿墨） | Agnes 以图生图（参考主角正面帧）→ 同上 | 角色、名字均为虚构 |
| data/copy_lines.json（抄经 16 句） | 《般若波罗蜜多心经》唐 玄奘 译，CBETA T0251；逐句核对为 sutras/T0251_1.simp.txt 第 8–11 行的子串 | 古籍原文，公有领域；CBETA 作「罣碍」 |
| 撞钟、扫叶、落笔、打字、猫叫等音效 | Web Audio 实时合成（audio.js） | 无外部录音 |
| audio/chant/ | 未改动，仍为占位 | 不是人声、不是寺院录音、不是 TTS |

## 里程碑 3 新增（2026-11-11）
| 素材 | 来源 | 说明 |
|---|---|---|
| assets/font/lxgw-wenkai-subset.woff2（抄经与唱诵字幕用楷体） | 霞鹜文楷 LXGW WenKai v1.530，官方 GitHub release：https://github.com/lxgw/LxgwWenKai/releases/download/v1.530/LXGWWenKai-Regular.ttf（sha256 2d73eea94ad808999d90c0000c239a84a33b09d4bc6ab6c5b8bbf1eda8a7fc8b，25,928,940 字节） | SIL Open Font License 1.1，可商用；许可证原文见 assets/font/OFL.txt（取自 v1.530 标签）。用 fontTools pyftsubset 只保留游戏里用到的 94 个字（copy_lines.json 与各经 manifest 的全部字符，加 0–9），转为 WOFF2，23,388 字节。OFL 允许为网页分发而做子集和格式转换；字体未改名、未单独出售。脚本：v2-art/m3/font/make_subset.sh |
| assets/spr/muyu.png（鱼形木鱼，暗红漆）、mallet.png（木槌）、leaf_ginkgo / leaf_maple / leaf_bamboo / leaf_brown（单片落叶）、cushion.png（蒲团）、fern_pot.png、d_*.png（东院小景：草丛、白花、紫花、石块、灌木、苔藓、石阶、蕨、竹笋） | Agnes 文生图道具表两张 → 按背景色距离抠底、分连通块、缩放、alpha 二值化、1px 描边（v2-art/m3/sprites3.py） | 透明底；无文字、无造像 |
| assets/bg_zen.png（禅堂内景）、bg_rain.png（竹林雨亭） | Agnes 文生图 1024² → hibit_plate 320×320 / 32 色 | 无文字、无造像、无真实寺名 |
| assets/map_east.png（东院，重绘） | Agnes 以图生图（参考里程碑 2 东院图，保留布局，加禅堂、石灯、通往竹林的小径），请求 864×1536，实得 863×1538 → hibit_plate 480×856 / 32 色 | 同上；另在地图上叠加 d_* 小景和阴影 |
| assets/hero_sit.png 与 hero_sit_mask.png（主角盘坐，正面 / 背面） | Agnes 以图生图（参考主角正面帧）→ 抠底、缩放、量化到主角调色板；袍色掩码 323 px | 换袍色与行走图一致 |
| audio/chant/wangsheng/manifest.json（往生咒字幕） | 《拔一切业障根本得生净土神呪》，刘宋 求那跋陀罗 译，CBETA T0368（sutras/T0368_1.simp.txt 第 3 行，59 字，分 9 段） | 古籍原文，公有领域；按本地计时静读 |
| 雨声、颂钵、呼吸提示音 | 本里程碑时为 Web Audio 实时合成（audio.js：两段带通 / 低通噪声 + LFO + 随机雨滴） | 当前竹林雨声的实录例外见文首；合成雨声仍作失败回退 |

## 里程碑 4 新增（2026-11-11）

### 经文与星宿文本（texts/）
| 文件 | 来源与版本 | 处理与核对 |
|---|---|---|
| texts/src/daodejing_wangbi.wikisource.txt | 维基文库《道德經 (王弼本)》，页面修订号 revid 2354026（2024-01-10），wikitext 原文 | 公有领域古籍。build_texts.py 按「==第N章==」切 81 章，跳过注释 / 模板行，第 81 章截到「為而不爭。」；用 OpenCC（opencc-python-reimplemented，t2s）转简体，去掉 `-{ }-` 标记 → texts/daodejing.simp.json |
| texts/src/qingjingjing.wikisource.txt | 维基文库《太上老君說常清靜經》，revid 12757155（2026-11-06），出自正统道藏 | 只取前 3 段正文（第 3 段之后有功德类说法，不收）→ texts/qingjing.simp.json；audio/chant/qingjing/manifest.json 的 9 段字幕取第 1 段 |
| texts/daily_lines.json（每日一句，50 句） | 上面的《道德经》王弼本 | 每句都是对应章节的连续原文（含原标点），只作寄语，按日期轮换，不分吉凶 |
| texts/qin_lines.json（琴亭抄写，16 句） | 同上 | 抄写时去掉标点；校验时把章节原文去标点后做子串比对 |
| texts/src/ershiba_xiu.wikipedia.txt | 中文维基百科「二十八宿」，revid 95216397（2026-10-22 22:40:57 UTC，即北京时间 10-23 06:40），表格引冯时《中国古代物质文化史·天文历法》（开明出版社 2013，ISBN 978-7-80205-935-1） | 二十八宿名称、顺序和四象分组以此表为准；表中东宫写作「苍龙」，即青龙 |
| texts/src/huainanzi_tianwen.wikisource.txt | 维基文库《淮南子·天文訓》，revid 7909148（第 129 行二十八宿距度一段） | 作为第二来源，比对 28 宿的顺序；异名按别名表对照：牵牛=牛、须女=女、营室=室、东壁=壁、觜巂/觜雟=觜、东井=井、舆鬼=鬼、七星=星 |
| texts/xiu28.json | 上面两份资料 | 东方青龙：角亢氐房心尾箕；北方玄武：斗牛女虚危室壁；西方白虎：奎娄胃昴毕觜参；南方朱雀：井鬼柳星张翼轸。**游戏里的星点位置、颗数和连线都是风格化的简化版，不是真实星位、星数或距度。** 只用来认星，不做占星，也没有任何吉凶解读 |

- 核对脚本：`python3 texts/verify.py`（重新解析 src 后与 json 逐字比对；每日一句是对应章原文的连续子串；抄写句是去标点后的子串；清静经段落与 manifest；28 宿名称、四象分组、淮南子顺序）。本轮输出：「校验 75 条经文句子、3 段清静经、28 宿（维基表 28 项、淮南子 28 项）」「全部通过」。改一个逗号做反向测试，脚本能报错。
- ctext（中国哲学书电子化计划）需要登录 API，网站也写明不要绕过，所以没有用它，改用维基文库 / 维基百科。

### 美术（Agnes 生成，agnes-image-2.5-flash）
| 素材 | 来源 | 说明 |
|---|---|---|
| assets/map_foot.png（山脚岔路口）、assets/map_dao.png（道观「青崖小观」，虚构） | Agnes 文生图，请求 864×1536，实得 736×1312 → hibit_plate 480×856 / 32 色 | 中式飞檐；无文字、无匾额字、无造像、无真实宫观。map_dao 的三块药圃里原画有草药，用像素改成翻好的土垄（v2-art/m4/map_dao_raw.png 为改前原图），方便动态画作物 |
| assets/bg_star.png（观星台夜景）、bg_qin.png（琴亭）、bg_dan.png（丹房） | Agnes 文生图 1024² → hibit_plate 320×320 / 32 色 | 同上 |
| assets/bg_zen.png、bg_copy.png、bg_rain.png（重绘） | Agnes 以图生图（参考里程碑 2 / 3 原图），去掉像纸拉门的发光格板、纸窗和人字顶小棚，改成中式雕花格扇、中式花窗、六角攒尖飞檐亭 | 日式元素排查后重绘 |
| assets/spr/muyu.png（圆形木鱼，替换鱼形）、jingchuang（经幢）、xianglu（香炉）、stove（丹炉）、plot、h_seed / h_young / h_mint / h_ju / h_ai / h_jyh（种子、幼苗、薄荷、菊、艾草、金银花）、p_tea / p_sachet / p_herb / p_seed / p_basket | Agnes 文生图道具表（4×4）→ 按背景色抠底、缩放、1px 描边、去紫边（v2-art/m4/sprites4.py、despill.py）。木鱼另用 PIL 在球面上压出 7 排简化鳞纹（无眼睛） | 透明底；无文字 |
| assets/spr/daozhang.png（明溪道长 5 帧，虚构人物）、daozhang_npc.png；assets/hero_lian.png + hero_lian_mask.png（主角 5 个晨练动作） | Agnes 以图生图（参考主角正面帧保持画风）→ 2×3 动作表取 5 格（「拉弓」那格画出了真弓箭，弃用）→ 脚底对齐 56×56；道长帧补胡须、去掉一条棕色带子（fix_dao.py）；主角帧量化到主角调色板，袍色掩码 756 px | 道长穿素色道袍，不画神像、不画法器特写 |
| assets/map_east.png（修补） | 原东院图上抹掉石灯笼（用右侧 19 px 宽的墙脚像素覆盖，改前图 v2-art/m4/map_east_m3.png），再在原位放经幢精灵 | 不再有石灯笼 |

### 声音（当时为 Web Audio 实时合成；当前竹林雨声实录例外见文首）
- 雨声：棕噪声分两路，一路低通 520 Hz 做雨的“身体”，一路低通 1300 Hz 做细密雨点，再总低通 1600 Hz，加慢速 LFO 起伏，去掉白噪声的嘶嘶感。
- 檐下滴水：每 0.3–1.8 秒随机一次，正弦 700–1200 Hz 在 45 ms 内上滑约 1.9 倍、130 ms 衰减，过 2200 Hz 低通；偶尔两滴连响，或一声低通噪声「嗒」。
- 古琴：Karplus-Strong 拨弦合成，可选向上滑音（推弦，2–3 个半音），低通 2600 Hz + 180 Hz 共鸣峰；音高取五声音阶。
- 《清静经》韵腔：只留接口（audio/chant/qingjing/manifest.json，pending:true，src 为空）。Zeno 提供 mp3 后填上 src、duration、charTimes，把 pending 改成 false 即可，不用改代码。

### 字体
- 楷体子集加入 texts/qin_lines.json、daily_lines.json、xiu28.json（名称与四象）、qingjing.simp.json 和清静经 manifest 用到的字，共 384 个字符，WOFF2 84,600 字节（make_subset.sh 已改为同时读取 v2/texts/*.json）。

## 里程碑 4b（2026-11-11）
- 落叶：东院落叶和扫落叶小游戏里不再用枫叶，只用银杏叶和普通枯叶。spr_leaf_maple 不再预载，文件保留但不引用。
- 美术修改都在现有图上本地完成，未调用生成服务。详见 v2-art/SOURCES.md「里程碑 4b」。

## 场景配乐（v2-M5，2026-11-11）
下表为原有浏览器内 Web Audio 合成配乐：旋律为五声音阶随机游走的原创生成，不引用任何既有曲目，许可为项目原创。2026-11-12 起，山门外、小院、东院及佛堂未练习时曾使用老板提供视频中提取的《心经》混合音轨；这批历史场景安排现已更新，见文首及 `audio/bgm/README.md`。
| 场景 | 主音色 | 环境层 |
|---|---|---|
| 山门外 | 远钟 | 风、远处钟声 |
| 云栖小院 | 拨弦 | 鸟鸣、流水 |
| 东院 | 笛 | 竹叶、鸟鸣 |
| 山脚岔路口 | 拨弦 | 溪流、风、鸟鸣 |
| 青崖小观 | 古琴（Karplus-Strong） | 松风 |
| 大殿（念经） | 只留低持续音 | 远钟 |
| 钟亭 | 钟 | 风 |
| 禅堂 | 颂钵长音 | — |
| 抄经堂 | 轻钟 | 滴漏 |
| 竹林雨亭 | 笛 | CC0 实录雨声，失败回退原有合成雨声 |
| 观星台 | 高音轻钟 | 夜虫 |
| 琴亭 | 只留低持续音（琴由玩家弹） | 松风 |
| 丹房 | 古琴 | 炉火 |
| 静室（第三批） | 埙 | 松风 |
钓鱼、扫叶、晨练、药圃沿用所在地图的配乐。所有声音接入总音量节点，静音一键全关；首次点击前不发声。

## 第三批（v2-M5）
- 静室背景 assets/bg_jingshi.png：程序绘制（v2-art/m5/jingshi_bg.py），项目原创。
- 静室跟读字幕：texts/qingjing.simp.json 前三段（维基文库《太上老君說常清靜經》正统道藏本，公版），只显示字幕，不配人声。
- 随手抚琴：Web Audio Karplus-Strong 合成拨弦（js/audio.js 的 qin），七弦 D E G A B d e 五声；松风为合成噪声。项目原创。

## 2026-11-16 三处原创背景配乐

- 家园、抄经堂、山门外：按本项目原创文字提示词，使用老板既有豆包音频生成模型 1.0 创作版（seed-audio-1.0）生成；没有上传既有歌曲作为参考，也没有指定模仿歌手或已有旋律。老板已确认相关授权可用于游戏。
- 三份成功原件均为 120 秒，保存在私有原始素材目录；家园 WAV 原件、另两首 MP3 原件均未覆盖。发布用 `audio/bgm/home-loop-v1.mp3`、`copy-loop-v1.mp3`、`outer-loop-v1.mp3` 为 1 秒首尾交叉衔接后旋转起点的 119 秒派生，44.1 kHz、双声道、128 kbps MP3；只使用固定增益匹配安静的背景响度，没有改曲速。
- 新录音仅映射 home/copy/outer。抄经堂停止此前 hall 合成环境层；东院《心经》、小院及佛堂《大悲咒》、道观及静室《空山归》、竹林雨亭原雨声沿用原配置。前面的历史合成配乐表保留作历史说明，以本节及当前代码为准。
- 生成、来源哈希、派生方式和验证范围详见 `review/new-bgm-2026-11-16.md`。数值测量与模拟浏览器测试不等于人耳试听或真实 iOS 验证。

## 2026-12-12 禅堂和静室经文

- 禅堂早课默认《心经》，使用 CBETA T0251 唐玄奘译本开头 52 字，分五段按本地计时逐字点亮。此前的真人诵读候选及程序合成长音占位已从发布版移除。
- 禅堂晚课《往生咒》使用 CBETA T0368 求那跋陀罗译本字幕，静读时本地计时。旧清单引用的程序合成长音已经退出两端发布包。
- 道观静室《清静经》使用正统道藏本前三段，共 42 句。经文逐句静读，静室背景音乐沿用道观《空山归》。韵腔音频仍待取得相符且获授权的录音。
