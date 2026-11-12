# 山中半日 · 升级调研（2026-11-11，北京时间 09:28–09:45）

> 起因：老板评「很差劲」。①不能只是点页面，要有真正的游戏感；②诵经要哼唱，梵呗式的旋律吟唱，不要朗读。
> 范围：只做调研、装 skill 和音频 demo。**游戏代码没改，也没有部署**，线上仍是 dpl_8gysLDGAq3jUoL2dxH2wBs6wEcEC。
> 之前那份调研被中断时还没落盘（box 上没有这个文件），本文是从头重跑的。

---

## 0. 结论先行

1. **引擎**：换成 **Phaser 3**，做俯视角 2.5D 小世界，角色可以走动。山门是一张大地图，走到各殿门口进入场景。场景里有 NPC 对话、日常任务、收集图鉴，再加 3–4 个小游戏（钓鱼、敲木鱼节奏、扫落叶、抄经描红）。PixiJS 太底层，Three.js 和 Godot 对这个体量来说太重。
2. **美术**：用 sprite-forge 套件（`generate2dsprite` + `generate2dmap`）出角色帧动画、地块和道具。图片模型走 box 上已有的 Agnes 图像模型，生成后再交给 skill 的 `existing` 路线去切帧和质检。box 上没有 OpenAI/Gemini/xAI 的 key，这套 skill 默认的 API 路线跑不通。
3. **哼唱**：首选**合成哼唱**，用 Web Audio 做声门脉冲加共振峰，三声部男声，带滑音、颤音、殿堂混响，再配木鱼和引磬。旋律有两个来源：一是**公版**的印光大师《南无阿弥陀佛》圣号旋律，二是我们自己写的五声音阶梵呗风旋律。版权最干净，体积几乎为零，可以无限变奏。demo 已做好：`research-audio/hum-demo-amitabha.mp3`。
4. **AI 生成**：OpenRouter 上有 Google Lyria 3（$0.04 一段 30 秒），但账户余额是 0，音频输出要求余额至少 $0.50，**现在调不通**，要充值得老板拍板。Agnes 只有文本、图像、视频模型，没有音频。SiliconFlow 只有 TTS（CosyVoice2），是朗读，不是哼唱。
5. **真人录音**：Commons 和 Freesound 上能找到 CC0 的唱诵，但几乎都是**寺院现场录音**，按老板「不用任何寺院录音」的口径不用。可以考虑的只有两段 CC0 的居士《心经》，但那是诵读，不是哼唱，也不符合要求。所以真人录音只当参考，不进游戏。

---

## A. GitHub skill 清单（链接已逐一实测，均返回 200；★ 与「最近推送」取自 GitHub API，2026-11-11）

### A1 网页游戏开发

| 仓库 | ★ | 最近推送 | 许可证 | SKILL.md 路径 | 用途 | 是否适合本项目 |
|---|---|---|---|---|---|---|
| [chongdashu/phaserjs-oakwoods](https://github.com/chongdashu/phaserjs-oakwoods/blob/main/.claude/skills/phaser-gamedev/SKILL.md) | 86 | 2026-01-23 | MIT | `.claude/skills/phaser-gamedev/SKILL.md`（另带 4 篇 references：精灵表/九宫格、tilemap、arcade 物理、性能） | Phaser 3 场景架构、精灵表、Tiled 地图、物理 | **很适合，已安装**。它的精灵表测量规程正好能避开 AI 出图切帧的坑 |
| [PlayableIntelligence/game-creator](https://github.com/PlayableIntelligence/game-creator/blob/main/skills/phaser/SKILL.md) | 362 | 2026-11-04 | **无许可证** | `skills/phaser/SKILL.md`、`skills/game-audio/SKILL.md`、`skills/design-game/SKILL.md` 等 30 个 | 2D Phaser / 3D Three.js 一条龙：做游戏、QA、加音频 | 内容最全，但**没有 LICENSE，不能复制安装**，只能在线参考 |
| [Yakoub-ai/phaser4-gamedev](https://github.com/Yakoub-ai/phaser4-gamedev/blob/main/skills/phaser-audio/SKILL.md) | 29 | 2026-08-27 | **无许可证** | `skills/phaser-*/SKILL.md`（26 个：tilemap、动画、存档、移动端、反馈手感……） | Phaser 4 全流程插件 | 适合，但**没有许可证，不装** |
| [pixijs/pixijs-skills](https://github.com/pixijs/pixijs-skills/blob/main/skills/pixijs/SKILL.md) | 366 | 2026-10-01 | MIT | `skills/pixijs*/SKILL.md`（官方出品，26 个） | PixiJS v8 渲染 | 一般。只是渲染层，游戏框架得自己搭 |
| [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-fundamentals/SKILL.md) | 4118 | 2026-10-19 | MIT | `skills/threejs-*/SKILL.md`（13 个） | Three.js 基础 | 不适合。3D 对这个项目太重 |
| [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills/blob/main/skills/threejs-gameplay-systems/SKILL.md) | 2785 | 2026-09-28 | MIT | `skills/threejs-*/SKILL.md`（含 `threejs-audio-generator`） | Three.js 游戏玩法和品质 | 不适合，原因同上。玩法系统那篇可以参考 |
| [haxqer/godot-skill](https://github.com/haxqer/godot-skill/blob/main/skill/godot/SKILL.md) | 255 | 2026-09-23 | MIT | `skill/godot/SKILL.md` | Godot 开发 | 不适合。Web 导出包大，微信内打开慢 |
| [Stanestane/game-design-skills-bundle](https://github.com/Stanestane/game-design-skills-bundle/blob/master/game-design-one-page-design-doc/SKILL.md) | 94 | 2026-09-19 | NOASSERTION | `game-design-*/SKILL.md`（13 个：一页设计、峰终审计、心流审计……） | 游戏设计方法 | 可以参考，但**许可证不明，不装** |
| [omer-metin/skills-for-antigravity](https://github.com/omer-metin/skills-for-antigravity/blob/main/skills/game-design/SKILL.md) | 205 | 2026-01-22 | Apache-2.0 | `skills/game-design/SKILL.md`、`skills/pixel-art-sprites/SKILL.md` 等 | 通用游戏设计 | 内容偏泛，备选 |
| [OpenDCAI/GameFactory-3A](https://github.com/OpenDCAI/GameFactory-3A) | 1025 | 2026-10-29 | Apache-2.0 | `agent_skills/game_design/SKILL.md` | 3A 生成框架 | 不适合，体量不对 |
| 合集：[ComposioHQ/awesome-claude-skills](https://github.com/ComposioHQ/awesome-claude-skills)（★79230）、[travisvn/awesome-claude-skills](https://github.com/travisvn/awesome-claude-skills)（★15770） | | | 无许可证 | 只是清单 | 索引 | 已翻过，游戏和音频类大多指向上面这些仓库 |
| [anthropics/skills](https://github.com/anthropics/skills/blob/main/skills/algorithmic-art/SKILL.md) | 192361 | 2026-11-06 | 无仓库级许可证 | `skills/algorithmic-art/SKILL.md` 等 | 官方示例，没有游戏或音频类 | 不适合 |

### A2 音频、音乐、程序化作曲

| 仓库 | ★ | 最近推送 | 许可证 | SKILL.md 路径 | 用途 | 是否适合本项目 |
|---|---|---|---|---|---|---|
| [kunitoki/sonic-skills](https://github.com/kunitoki/sonic-skills/blob/main/skills/webaudio-guide/SKILL.md) | 24 | 2026-05-21 | Unlicense | `skills/webaudio-guide/SKILL.md`、`skills/game-audio-guide/SKILL.md` | Web Audio / AudioWorklet、游戏音频检查清单 | 偏通用，每篇不到 80 行。没有装，demo 已经覆盖了需要的技术 |
| [plyght/tonejs-skill](https://github.com/plyght/tonejs-skill/blob/master/SKILL.md) | 4 | 2026-01-23 | 无许可证 | `SKILL.md` | Tone.js 用法 | 星少且没有许可证，不装 |
| [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills/blob/main/skills/threejs-audio-generator/SKILL.md) 的 audio-generator | 2785 | 2026-09-28 | MIT | `skills/threejs-audio-generator/SKILL.md` | 调外部 API 生成音效 | 依赖外部付费 API，不装 |
| [PlayableIntelligence/game-creator](https://github.com/PlayableIntelligence/game-creator) 的 `game-audio` / `add-audio` | 362 | 2026-11-04 | 无许可证 | `skills/game-audio/SKILL.md` | 游戏配乐和音效 | 没有许可证，不装 |

结论：GitHub 上**没有专门做人声哼唱或梵呗合成的 skill**。哼唱只能自己做，见 B 节的 demo。

### A3 像素或 2D 美术

| 仓库 | ★ | 最近推送 | 许可证 | SKILL.md 路径 | 用途 | 是否适合本项目 |
|---|---|---|---|---|---|---|
| [0x0funky/agent-sprite-forge](https://github.com/0x0funky/agent-sprite-forge/blob/main/skills/generate2dsprite/SKILL.md) | 5516 | 2026-11-06 | MIT | `skills/generate2dsprite/`、`skills/generate2dmap/`、`skills/generate2dmedia/`、`skills/codeart2d/`、`skills/video2dsprite/` | 角色、道具、FX 精灵表，俯视或横版地图，视差背景，导出 Tiled/LDtk，自带 QA 脚本 | **很适合，已安装三个** |
| [mankidev/codixel](https://github.com/mankidev/codixel/blob/main/SKILL.md) | 159 | 2026-11-02 | MIT | `SKILL.md` | 用代码画像素画 | 备选。要的是新中式手绘感，不是纯像素 |
| [JadeYui07/pikatang-pixel-art-skill](https://github.com/JadeYui07/pikatang-pixel-art-skill/blob/main/SKILL.md) | 95 | 2026-10-08 | MIT | `SKILL.md` | 治愈系 cozy 像素：角色、宠物、房间 | 风格接近「治愈」，可以当风格参考 |
| [willibrandon/pixel-plugin](https://github.com/willibrandon/pixel-plugin/blob/main/skills/pixel-art-creator/SKILL.md) | 418 | 2025-10-19 | MIT | `skills/pixel-art-*/SKILL.md` | 依赖 Aseprite | 不适合，box 上没有 Aseprite |

---

## C. 已安装（`/home/box/agent-data/workflows/`）

| 目录 | 来源 | 许可证 | 说明 |
|---|---|---|---|
| `phaser-gamedev/` | chongdashu/phaserjs-oakwoods@b3ccb0c，`.claude/skills/phaser-gamedev` | MIT（已附 LICENSE） | SKILL.md 和 4 篇 references 原样复制 |
| `generate2dsprite/` | 0x0funky/agent-sprite-forge@6b3da5c | MIT（已附 LICENSE 和 THIRD_PARTY_NOTICES） | 原样复制，含 scripts 和 references |
| `generate2dmap/` | 同上 | MIT | 原样复制 |
| `generate2dmedia/` | 同上 | MIT | 上面两个 skill 依赖它（`route_media.py`），一起装了 |

- 每个 SKILL.md 只在 frontmatter 后面插了一行 HTML 注释，写明来源仓库、commit 和许可证，正文没改。
- 没装 `codeart2d` 和 `video2dsprite`。两个 sprite skill 里指向它们的链接现在是断的，注释里已经标明。
- 没有动其他已有的 skill。
- 使用限制：sprite-forge 的 API 路线只认 OPENAI/GEMINI/XAI/ARK/FAL 这几个 key，box 上一个都没有。实际做法是用 Agnes 图像模型（`agnes-image-2.5-flash`）或别的工具出图，然后 `art_source=existing`，让 skill 做抠底、切帧、对齐、QA 和导出。

---

## B. 哼唱式诵经：音频来源与授权

### B1 公共录音（授权已在原页面逐条核对）

| 来源 | 授权 | 内容 | 能不能用 |
|---|---|---|---|
| [Commons: Amitabha_by_Yinguang.mid](https://commons.wikimedia.org/wiki/File:Amitabha_by_Yinguang.mid) | **Public domain** | 《南无阿弥陀佛》圣号旋律，印光大师作曲（1940 年圆寂），MIDI，18.6 秒，G 宫五声 | **首选旋律来源**，demo 用的就是它 |
| [Commons: 般若心经 居士诵 1](https://commons.wikimedia.org/wiki/File:Bore_Xinjing_%E8%88%AC%E8%8B%A5%E5%BF%83%E7%BB%8F_(Heart_Sutra)_in_Mandarin_recited_by_a_Chinese_Buddhist_layperson.ogg) / [2](https://commons.wikimedia.org/wiki/File:Bore_Xinjing_%E8%88%AC%E8%8B%A5%E5%BF%83%E7%BB%8F_(Heart_Sutra)_in_Mandarin_recited_by_a_Chinese_Buddhist_layperson_2.ogg) | CC0 | 普通话《心经》，约 130 秒，**诵读** | 授权干净，但这是诵读，不符合「哼唱」的要求 |
| [Commons: 楞严咒片段](https://commons.wikimedia.org/wiki/File:Buddhism_Shurangama_dharani_chant_120_150.ogg) | CC BY-SA 3.0（上传者声明来源为宣化上人 CC3.0 录音） | 30 秒，中文咒音唱诵 | 属于道场录音，按老板口径**不用**。BY-SA 还要求衍生作品同协议 |
| [Commons: 杭州灵隐寺诵经](https://commons.wikimedia.org/wiki/File:Chanting_at_Lingyin_Temple,_Hangzhou.ogg) | CC BY-SA 3.0 | 63 秒，寺院现场 | 寺院录音，**不用** |
| [Commons: 定觉寺 嗡嘛呢叭咪吽](https://commons.wikimedia.org/wiki/File:20260602_145937_Dingjue_Om_mani_padme_hum.ogg) | CC0 | 25 秒，台湾寺院现场 | 寺院录音，**不用** |
| [Commons: Heart Sutra（日本住持诵）](https://commons.wikimedia.org/wiki/File:Heart_Sutra.oga) | CC BY 3.0 | 日式诵读 | 寺院、诵读，不用 |
| [Freesound 383167 Buddhist Monk Chant, China](https://freesound.org/people/mycompasstv/sounds/383167/) | CC0 | 2:53，僧人唱诵 | 授权可以商用，但属寺院或僧人现场，**不用** |
| [Freesound 458983 志莲净苑 诵经](https://freesound.org/people/Oplurus/sounds/458983/) | CC0 | 1:30，香港 | 同上，**不用** |
| [Freesound 468041 Buddhist temple hum 02](https://freesound.org/people/rucisko/sounds/468041/) | CC0 | 2:27 | 同上，**不用** |
| [Freesound 445246 Om.wav](https://freesound.org/people/ApeironMedia/sounds/445246/) / [250264 OM 136Hz](https://freesound.org/people/alyceobvious/sounds/250264/) / [696440 Aum in pipe](https://freesound.org/people/itinerantmonk108/sounds/696440/) | CC0 | 个人录的「嗡」长音，9–31 秒 | 可以做**底层持续音（drone）素材**，不是梵呗旋律 |
| [Freesound 271370 颂钵](https://freesound.org/people/inoshirodesign/sounds/271370/) | CC0 | 颂钵敲击 | 可作音效；也可以继续合成 |
| Internet Archive | 检索结果大多是 **CC BY-NC-ND**（不可商用、不可改编）。[pureland](https://archive.org/details/pureland) 等标了 Public Domain Mark，但内容是黄念祖居士的讲经，不是唱诵 | | **不适合** |

授权结论：能找到的中文梵呗哼唱真人录音，要么是寺院现场，要么不可商用。**没有一段同时满足「非寺院、可商用、旋律哼唱」**。所以走「公版旋律 + 原创旋律 + 合成人声」最稳。

### B2 box 上的 key 实测

- **OPENROUTER_API_KEY**：key 有效，单 key 限额 $1000，但**账户余额 total_credits = 0**。模型目录里有 `google/lyria-3-clip-preview`（30 秒 $0.04）、`google/lyria-3-pro-preview`（整首 $0.08）、`openai/gpt-audio(-mini)`。
  - 按文档用流式加 `modalities:["text","audio"]` 调用，返回 402：「This request requires at least $0.50 in balance for audio output」。
  - **说明一笔花费**：我先用非流式调了 2 次 Lyria，每次都被扣了 $0.04，但没有返回音频，只有文本 `<instrumental>`。合计浪费 $0.08，账户用量从 $0.0086 涨到 $0.0886。之后没有再调。
  - 想用 Lyria 至少要充 $0.5，**要老板批准**。另外 Lyria 的商用条款和 SynthID 水印要求我**没有核实到原文**。
- **AGNES_API_KEY**：`apihub.agnes-ai.com/v1/models` 只有 10 个模型（agnes-2.5/3.0 文本、image-2.x、video-2.5），**没有音乐或人声模型**。
- **SILICONFLOW_API_KEY**（顺带查了）：音频类只有 CosyVoice2-0.5B、MOSS-TTSD（TTS）和 ASR，都是**朗读**，不能做旋律哼唱。
- **开源可本地跑的**：
  - [ACE-Step 1.5](https://github.com/ace-step/ACE-Step-1.5)：代码和[权重](https://huggingface.co/ACE-Step/Ace-Step1.5)都是 MIT，能生成带人声的音乐，可商用。
  - [YuE](https://github.com/multimodal-art-projection/YuE)：Apache-2.0。
  - [DiffSinger](https://github.com/openvpi/DiffSinger)：Apache-2.0，中文歌声合成，但声库要单独看授权。
  - **box 没有 GPU**（8 核，15GB 内存），跑这些很慢，或者跑不动。真要用，得找 GPU 机器或 HF Space，以后再说。
  - MusicGen 的权重是 CC-BY-NC，**不能商用**。

### B3 合成哼唱 demo（Web Audio）

- 文件：
  - `research-audio/hum-demo-amitabha.mp3`（19.6 秒，另有同名 `.wav`）
  - 合成源码 `research-audio/hum-synth.js`（纯 Web Audio，用 OfflineAudioContext 在 Chromium 里渲染，可以直接移植进游戏）
  - 渲染脚本 `render.js`，频谱图 `spectrum.png`
  - 参考素材在 `refs/`（只下载来分析，不会进游戏）
- 做法：
  - 旋律是公版印光《南无阿弥陀佛》，降一个八度，落在 A2–A3 的男声区，每拍 0.54 秒。
  - 声源是声门脉冲 PeriodicWave，谐波按 1/n^1.3 衰减。
  - F1/F2/F3 三组并联带通做共振峰。口型按「m 闭口起音 → 呜/喔/啊长元音」变化。
  - 音与音之间有指数滑音（拖腔）。颤音约 4.6–5.2Hz、±14 音分，音头之后才进入。
  - 三位「僧人」声部，各自微失谐 ±6–7 音分、起音错开 35–60ms、左右声像分开。另加一个低八度的轻声垫底。
  - 3.8 秒殿堂混响，用合成的冲激响应。每拍一记木鱼，每句句首一声引磬。
- 客观验证：基频追踪得到 196→220→196→165→147 … 131→110Hz，和 MIDI 旋律 G3 A3 G3 E3 D3 … C3 A2 一致，可以看到滑音过渡。频谱上 300–900Hz 是元音共振峰带，峰值 −1dBFS 以内。
- 听感说明：**我没法用耳朵听，下面是按参数和频谱推断的，以老板实际听感为准。**
  - 预期像几位男声在大殿里低声「嗡——喔——」地哼一条五声旋律，有拖腔和回响，木鱼打拍，明显不是朗读。
  - 短板也明显：合成人声会带一点「电子管风琴 / 声码器」味，元音不如真人圆润。
  - 改进方向：
    - 加 jitter/shimmer（基频和振幅的随机微抖），让人声更像真人；
    - 换成 AudioWorklet，用 LF 声门模型做更真实的声源；
    - 声部扩到 5–6 人；
    - 混入 CC0 的「Om」长音素材做底；
    - 每句末尾加长音渐弱的收腔。
- 可扩展性：
  - 只要换旋律数组就能出新曲：印光圣号是公版，其余我们按五声徵调、宫调自己写 10–20 条原创梵呗风旋律。
  - 经文继续作为**字幕**，随哼唱逐字高亮，「看经文、听哼唱」。不需要任何音频文件，包体是零。

---

## D. 推荐升级路线

**引擎**：Phaser 3（Arcade 物理 + Tiled tilemap），按 `phaser-gamedev` skill 的规范来写。不用 Three.js 或 Godot。

**玩法骨架（v2）**：
- **小世界**：俯视 2.5D 山寺大地图，从山门、石阶、放生池、禅堂、后院、竹林、钟楼一路到山顶。用虚拟摇杆或点地寻路走动，走到门口按「进入」。
- **NPC**：老和尚、小沙弥知了、扫地僧、香客、小猫阿墨。有对话树，内容每日轮换。
- **日常任务**：每天 3 个，比如「帮知了扫完前院落叶」「钓到一条锦鲤放生」「晚课听满一段」。奖励是香火值或图鉴。
- **收集**：鱼类图鉴、山中草木、经文书签、天气与节气印章。
- **小游戏**：
  - 后院钓鱼（抛竿、等待、拉力条）
  - 敲木鱼节奏（跟哼唱拍子打，判定加反馈）
  - 扫落叶（拖动扫帚，粒子飞散）
  - 抄经描红（笔迹描摹）
  - 撞钟（蓄力时机）
- **反馈手感**：角色走路扬尘、脚步声跟随地面材质（石板、木地板、草地），交互时有光圈、震动和音效，拿到奖励有飘字。

**美术**：
- 新中式手绘 2D，用 HD 风格（不走纯像素），俯视 3/4 视角。
- 流程：先出一张角色母版图，老板拍板后再出走路、待机、坐禅几个动作的帧，最后出地块和道具包。
- 用 `generate2dsprite` / `generate2dmap` 的规程加 QA 脚本，图像模型用 Agnes image（`existing` 路线）。

**哼唱**：沿用 demo 的 Web Audio 合成哼唱引擎。
- 旋律：公版印光圣号，加 10–20 条原创五声旋律。
- 早课和晚课用不同调式，经文作为字幕同步显示。
- 以后要更真实，再评估充值 OpenRouter 用 Lyria 生成配乐垫底（需批准，条款待核实），或者找 GPU 跑 ACE-Step 1.5（MIT）。

**预计工作量（按一个 bot 连续做）**：

| 阶段 | 内容 | 工作量 |
|---|---|---|
| 1 | Phaser 底座：大地图、角色移动、镜头、进门切场景、存档 | 1–1.5 天 |
| 2 | 美术：角色母版和帧动画、地块道具，需老板确认母版 | 1.5–2 天（含返工） |
| 3 | NPC 对话、日常任务、收集图鉴 | 1 天 |
| 4 | 4–5 个小游戏和反馈手感 | 2 天 |
| 5 | 哼唱引擎打磨和旋律库（含原创旋律） | 0.5–1 天 |
| 6 | 双端 QA、微信与 iOS Safari 实测、部署 | 0.5–1 天 |

合计约 **6.5–8.5 天**。

**需要老板拍板的事**：
1. 是否同意走「合成哼唱 + 公版或原创旋律」，先听 demo。
2. 美术风格选新中式手绘还是治愈像素。
3. 要不要给 OpenRouter 充 ≥$0.5 试 Lyria。

## 查不到或不能确认的

- Lyria 生成内容的商用条款和水印要求：没有核实到原文。
- 没找到「非寺院、可商用、中文梵呗旋律哼唱」的真人录音。
- Freesound 的授权是从页面上的 CC0 链接读出来的，下载要登录，我没有下载试听。
- 合成 demo 的听感是推断的，不是我亲耳听的。
- ACE-Step 1.5 在 box 的 CPU 上能不能跑、要跑多久，没有实测。

---

# 追加 · 第二轮：更像真人的男声唱诵（2026-11-11 北京时间 11:30–12:15）

> 起因：老板听完 hum-demo 说「合成哼唱不行，要更像真人」；不充值 OpenRouter，不用 Lyria。美术定为治愈系像素，由游戏 bot 负责。
> 约束：只用 box CPU，零花费；只用公版旋律（印光《南无阿弥陀佛》）；不用任何寺院录音或版权录音。本轮没有任何付费调用，也没有给任何账户充值。

## 结论

- **最佳版是 `research-audio/chant-demo-best.mp3`**（30.7 秒，128kbps，−15.2 LUFS）。做法：ACE-Step 1.5（MIT）在 CPU 上跑 cover 任务，以公版印光旋律的合成引导音为底，生成中文男声唱「南 无 阿 弥 陀 佛」，带大殿混响、木鱼和引磬。
- 我听不到声音。下面全部是客观测量，听感请老板自己判断。

## 三个方案的结果

### 方案 1：开源歌声合成（DiffSinger / OpenUtau / NNSVS）——没有可用的声库，未采用（约 15 分钟）

逐条核对了原文授权，**没有找到「中文男声、允许商用或游戏发布、能下载」的声库**：

| 声库 | 性别 / 语言 | 授权原文要点 | 结论 |
|---|---|---|---|
| 绮萱 Qixuan v2.7.0（[GitHub](https://github.com/yqzhishen/qixuan-diffsinger)，[条款](https://github.com/yqzhishen/qixuan-diffsinger/blob/main/terms_of_use/Terms_of_Use.zh-CN.md)） | **童声女声**，中日英 | 产出作品**可商用**，须署名「绮萱」「DiffSinger」并标注 AI 合成；**禁止**「具有争议或误导性成分的政治宣传、**宗教迷信**等表现形式的作品」 | 不是男声；念佛内容碰到宗教条款，属灰色地带。**不用** |
| 南宫颜·羽（[官网](https://cylnanangong.wixsite.com/ngyy)） | 含男声「羽」，中文 | 第三方 wiki 写「可商用无需许可」，但**官网上没有条款原文**，下载只有百度网盘（box 上没有登录，下不了） | 无法核实原文。**不用** |
| Ria / 狸安（[GitHub](https://github.com/RibosomeK/RiaDiffSinger)） | 中之人 RibosomeK，A2–G#4，粤普日 | 白名单制，只允许「以媒体方式传播展示」并署名，**没有写商用或游戏发布**，禁止变声器加工 | 商用和游戏发布不在白名单里。**不用** |
| TIGER、Canary、KYANN（[DiffSinger Wiki](https://diffsinger.miraheze.org/wiki/TIGER)） | 男声，支持普通话 | 商用需购买许可或取得许可；KYANN 还明确**禁止宗教用途** | 不免费。**不用** |
| 浅律 Asaritsu（[GitHub](https://github.com/KakaruHayate/Asaritsu4Diffsinger)） | 中日 | CC BY-NC-SA 4.0（不可商用），且**禁止宗教布教相关作品** | **不用** |
| NNSVS | — | 公开的可用声库基本是日语 | 没有合适的 |

顺带一个发现：不少歌声合成声库的条款**明确排除宗教内容**。以后如果要用歌声合成，得逐个问作者。

### 方案 2：ACE-Step 1.5 CPU 推理——成功，采用

- **授权**：
  - 代码 MIT（[GitHub](https://github.com/ace-step/ACE-Step-1.5)，commit ca1e85f）。
  - 权重 MIT（[HF ACE-Step/Ace-Step1.5](https://huggingface.co/ACE-Step/Ace-Step1.5)）。模型卡原文：「You can strictly use the generated music for commercial purposes」，训练数据是授权音乐、公版或免版税音乐，以及合成数据。
  - 文本编码器 Qwen3-Embedding-0.6B 是 Apache-2.0。
  - README 的免责声明「encourage」使用者披露 AI 参与，这是建议，不是许可条件。
- **环境**：
  - CPU-only torch 2.10.0，bf16 推理。CPU 默认的 fp32 在 15GB 内存下会被系统 OOM 杀掉，所以本地加了一个环境变量开关 `ACE_CPU_BF16`。
  - 只下了 DiT-turbo、VAE 和文本编码器，约 6GB，没下 LM。
  - 30 秒一段的生成耗时 37–90 秒。
- **text2music（只给文字提示）**：3 个 seed 都出了低沉男声（基频中位数约 98Hz），但旋律和印光谱的吻合度只有 0.27，等于没跟谱。
- **cover（以合成引导音 `guide-amitabha-slow.wav` 为底）**：
  - 共出 14 版，原始 wav 在 `research-audio/ace-raw/`。
  - cover strength 取 0.8–0.9 效果最好，1.0 反而略差，0.5 跑调。
  - 歌词写成逐字空格的「南 无 阿 弥 陀 佛」，ASR 识别率更高。

### 方案 3：CC0 非寺院男声素材 + Praat PSOLA 变调——做出来了，但没有字

- 素材授权（均在 Freesound 原页面核实为 CC0，且都不是寺院录音）：
  - [368728](https://freesound.org/people/antoinevg/sounds/368728/)：男声唱元音「A」，110Hz，4 秒。
  - [368817](https://freesound.org/people/mahakush/sounds/368817/)：男声哼鸣。
  - [445246](https://freesound.org/people/ApeironMedia/sounds/445246/)：「Om」长音，作底层持续音。
  - 用的是 Freesound 免登录的 hq 预览 mp3（128kbps）。
- 产出 `chant-cc0-psola.mp3`（27.4 秒），脚本 `cc0_chant.py`。
- 旋律吻合度 1.00，因为是按谱逐音变调的。但它只有「啊 / 嗯」两种口型，**唱不出「南无阿弥陀佛」的字**，ASR 一个字都识别不出来。
- 变调幅度到 +12 半音，PSOLA 处理后可能带金属感。这一点是推断，没有测量。

## 客观测量（脚本：`melody_match.py`、`analyze.py`；ASR 用本地 faster-whisper small，CPU int8）

| 文件 | 和印光谱逐帧吻合<br>（音级，±1 半音） | 基频中位数 / 音域 | 有声帧占比 | ASR（两种设置各跑一次） |
|---|---|---|---|---|
| **chant-demo-best.mp3**（ACE cover，seed 99，0.9，空格歌词） | **0.79 / 0.83** | 132Hz / D2–A3（男声区） | 0.35 | 「蠻無阿彌陀佛」；原始 wav：「南無阿彌陀佛」 |
| chant-demo-alt-lyrics.mp3（seed 7，空格歌词） | 0.62 / 0.67 | 147Hz / E2–D4 | 0.49 | 「南無阿彌陀佛南無阿彌陀佛南無阿彌陀佛…」，两次都识别到 |
| chant-demo-alt-melody2.mp3（seed 7，连写歌词） | 0.72 / 0.79 | 147Hz / E2–B3 | 0.49 | 「南無阿伯里托夫」「南无阿弥托付」 |
| chant-cc0-psola.mp3（方案 3） | 1.00 / 1.00 | 147Hz / C3–G3 | 0.30 | 没有识别出字（只有 ASR 幻觉） |
| hum-demo-amitabha（上一版合成，对照组） | 1.00 | 147Hz / C3–A3 | 0.53 | 没有识别出字（只有 ASR 幻觉） |

- 对照组（上一版合成哼唱、PSOLA 版、引导音）从来没被识别出「阿弥陀佛」，只出 ASR 幻觉（例如「字幕by索兰娅」）。ACE 版则多次识别出「南無阿彌陀佛」或「阿彌陀佛」。说明 ACE 版**唱出了可辨认的字**。
- 但 ASR 结果不稳定：同一个文件，换设置或做过母带处理，识别结果就会变。只能当旁证，不能证明咬字清晰。
- 「旋律吻合」是用 pyin 测出的主旋律音级和乐谱逐帧比，跳过每个音开头 120ms 的滑音。混音里有混响、木鱼和多声部，会拉低分数，所以 0.79 已经是明显在跟谱了（随机五声大约 0.2–0.3）。
- Praat 的 jitter、shimmer、HNR 是在整段混音上测的，混响和打击乐会污染结果，**不能作为「像真人」的依据**，我没有采信。
- 「像不像真人」没法客观测量，**只能老板来听**。

## 授权结论

- **最佳版可用于游戏发布（商用）**：
  - 旋律：印光大师《南无阿弥陀佛》圣号调，Wikimedia Commons 标为公版（File:Amitabha_by_Yinguang.mid）。
  - 引导音：我们自己用 Web Audio 合成，无第三方素材。
  - 生成模型：ACE-Step 1.5，代码和权重均为 MIT，模型卡写明产出可商用。
  - 木鱼和引磬由模型按提示词生成，引导音里也有我们合成的。
  - 没有用到任何录音素材。
- **方案 3 版也可以商用**，素材都是 CC0。CC0 不要求署名，建议在致谢里列出 Freesound 作者。
- **合规提醒（未逐条核实原文）**：国内上线时，按《人工智能生成合成内容标识办法》的思路，在致谢或设置页标注「唱诵音频由 AI 合成（ACE-Step）」，比较稳妥。
- **不能用**：上表里所有 DiffSinger 声库；所有寺院现场录音。

## 在游戏里怎么用

- **预渲染**成音频文件，不在玩家端实时推理，因为模型约 6GB。
- 规格：
  - 每段 30.7 秒，mp3 128kbps 立体声约 **480KB**。改 96kbps 约 370KB。
  - 建议首版 **8 段**：早课 4 段、晚课 4 段。用不同 seed，或把引导音的速度和调高稍作变化（例如每拍 0.85 / 0.9 / 1.0 秒，G 调或 F 调），总计约 **3–4MB**。
  - 按场景懒加载，只在禅堂场景加载。
- 播放：
  - Web Audio 的 AudioBufferSourceNode 播放，段与段之间 2 秒交叉淡入淡出，随机顺序轮播，避免听出循环。
  - 首次播放前要有用户点击，以满足 iOS 和微信的自动播放限制。
- 字幕同步：引导音的节拍是固定的（起点 0.6 秒，每拍 0.9 秒，35 个音），模型 cover 后大体保持这个节奏。所以可以直接按乐谱时值算出每个字的高亮时间，「南无阿弥陀佛」逐字高亮，不需要再做对齐。
- 生产流程：
  - `bash research-audio/ace_setup.sh` 一次性装好环境。
  - 然后 `bash research-audio/make_chant.sh <seed> <名字>`，每段约 1.5–2 分钟。
  - 脚本会自动跑旋律吻合度，**≥0.7 才收**。
  - 再由老板试听挑选。
  - 预计出 8 段成品要先跑 20–30 段做筛选，约 1 小时机器时间，零花费。

## 未确认或没做到的

- 「更像真人」只有老板能判断。我不能听，上面只有频谱、音高和 ASR 的客观数据。
- ACE-Step 产出咬字是否标准没有可靠指标：ASR 不稳定，每段的识别结果也不一样。
- 南宫羽声库的授权原文没有看到。
- PSOLA 版的金属感是推断，没有测量。
- 模型输出里有没有隐性水印，没有查到相关说明。
