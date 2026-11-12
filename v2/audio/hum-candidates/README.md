# 念经哼唱 · 候选（仅候选，未替换线上音频）2026-11-11

> 2026-11-11 22:37 老板试听 A/A2/B/C 四版合成哼唱后回复「都不行」，合成路线全部放弃；改用下面「真人录音候选」。

## 试听文件（全部原创合成，脚本 synth_hum.py 可复现）
| 文件 | 说明 | 时长 |
|---|---|---|
| hum_A_xinjing_style.mp3 | 「心经风」单人鼻音哼唱，D 宫五声，原创舒缓旋律，句尾换气 | 28 s |
| hum_A2_xinjing_style_trio.mp3 | 同一旋律，三人错落齐哼（含低八度），更像众人共修的氛围 | 28 s |
| hum_B_dabei_style.mp3 | 「大悲咒风」原创念诵调：以一个诵音为主，小幅环绕、循环往复 | 23 s |
| hum_C_single_tone.mp3 | 单音持诵：一口气一个长音＋低持续音，最中性，可垫在现有逐句字幕下 | 28 s |

做法：谐波声源＋鼻音共振峰（~260 Hz 主峰、760 Hz 反共振）模拟闭口「嗯」，加颤音、气声、滑音和合成混响；旋律由五声音级手写，不改编、不引用任何既有曲调。无 TTS、无录音、无采样。许可：项目原创。
缺点：合成人声仍有电子感，真机听感未验证；可在浏览器里用同一算法实时合成（Web Audio：OscillatorNode 锯齿波 + BiquadFilter 峰值/陷波），体积为 0。

## 版权提示
- 《大悲咒》经文（《千手千眼观世音菩萨广大圆满无碍大悲心陀罗尼经》，大正藏 T1060，唐 伽梵达摩 译）与《心经》（T0251，玄奘 译）文本属公版。
- **常听到的流行旋律版（各类唱片、寺院流通版、歌手演唱版）多有作曲/编曲/录音版权，不能直接用，也不要按其旋律仿写。** 上面 B 版只取「念诵调」这一通用形式，旋律为原创。

## 调研到的可商用录音（备选，均未下载入库）
| 来源 | 名称 | 许可 | 备注 |
|---|---|---|---|
| Freesound（felix.blume） https://freesound.org/people/felix.blume/sounds/234403/ 节选见 SoundSpool https://soundspool.com/sounds/meditation-hummmmmmmmm-at-the-rainbow-gathering | Meditation Hummmmmmmmm at the Rainbow Gathering，2:20 群体长音哼 | CC0 | 野外实录，有环境人声；非寺庙录音；可裁出纯哼段，需人工试听 |
| Freesound（mahakush） https://tosound.com/sound/sound-vdbJ8yxd/translate-false | male hum，4 s | CC0 | 手机录音，太短，只能做采样素材 |
| Freesound（bolkmar）https://soundspool.com/sounds/voice-male-humming-doubting | Voice Male humming - Doubting，1 s | CC0 | 是"疑问"语气，不合适 |
| Freesound（1Kaylin_Dickson） https://freesound.org/s/407513/ | Man humming.wav | 页面未见 CC0 标注 | 卡通风格，不合适 |
| Pixabay（搜 "humming" / "om chant"） | — | Pixabay Content License（可商用、免署名，但**不是 CC0**，禁止单独再分发） | 多为寺庙/唱诵风格成品，来源难核实，不建议用 |
| Wikimedia Commons | 未找到合适的人声哼唱；检索结果多为蜂鸟/动物声，许可为 CC BY / CC BY-SA | — | 不建议 |

## 建议
首选 C（单音持诵）或 A2（三人齐哼）垫在现有《心经》逐句字幕下，音量低于木鱼；B 作为可选第二首。等老板试听后再决定是否接入。


---
# 真人录音候选（real/，2026-11-11 晚）
处理：截取 60–120 s 平稳段 → 60 Hz 高通（野外录音另加轻度 FFT 降噪）→ 响度统一到约 -20 LUFS（实测 -20.1 ～ -20.8）→ 首 3 s 淡入、尾 4 s 淡出 → 44.1 kHz 128 kbps mp3。均未接入游戏。
每条许可都已逐一打开来源页核对（Internet Archive metadata 的 licenseurl / Wikimedia Commons 文件页的许可栏）。

| 文件 | 内容 | 时长 | 来源页 | 作者 | 许可 | 备注 |
|---|---|---|---|---|---|---|
| real/real1_pali_evening_chant_group.mp3 | 巴利语晚课齐诵，节奏平稳，有换气停顿 | 100 s（原曲 12:23，截 5:00–6:40） | https://archive.org/details/eve-chant （01SundayEveChant.mp3） | TMC（由该禅修中心自己上传，Sayadaw U Thuzana 领诵） | Public Domain Mark 1.0 | 原文件 22 kHz 单声道，音质一般；README 里记下中心名，游戏内不显示 |
| real/real2_xinjing_recitation_cc0.mp3 | 普通话《心经》诵读（单人、低沉、木鱼式匀速节奏，非流行旋律版） | 100 s（原 2:13，截 0:08–1:48） | https://commons.wikimedia.org/wiki/File:Bore_Xinjing_般若心经_(Heart_Sutra)_in_Mandarin_recited_by_a_Chinese_Buddhist_layperson.ogg | Nyarlathotep1001（居士自录） | CC0 1.0 | 同一作者另有第 2 版（2:09，CC0）可备用 |
| real/real3_monks_chant_field_a.mp3 | 寺内僧众齐诵野外录音，有持续长音，背景略有环境声 | 74 s（全长） | https://archive.org/details/aporee_24291_28199 | johnnyshaw（radio aporee 录音者） | Public Domain Mark 1.0 | 描述只写「Xiangzhou, Zhuhai 的一座寺」，无寺名 |
| real/real4_group_ritual_chant_field_b.mp3 | 多人法会诵唱野外录音（MixPre-6），较密，夹有法器声和城市底噪 | 100 s（原 9:28，截 3:50–5:30） | https://archive.org/details/aporee_51824_59190 | samueltam622 / matleumas（radio aporee 录音者） | Public Domain Mark 1.0 | 描述含澳门街道地址，无寺名 |

## 看过但没收的
- Freesound：felix.blume「Meditation Hummmmmmmmm」(234403，CC0)、Kronek9「Healing chant 1/2」(702683/702684，CC0) 都合适，但原文件下载要登录（未登录访问下载链接返回 403），按要求没有绕过，等有账号再取。
- Wikimedia Commons：Chanting at Lingyin Temple（CC BY-SA 3.0，且带真实寺名）、Hsuan Hua 楞严咒/尊胜咒片段（CC BY-SA 3.0）、Buddhist prayer in Nepal（CC BY-SA 4.0，寺内录音）——都是 SA，不收；Heart Sutra.oga（日语，CC BY 3.0，署名 kennymiyoshi / 住持 Yodo Sasaki）、Bhikkhu Pāṭimokkha Pali（CC BY 3.0，描述带泰国寺名）——可作 CC-BY 备选；Buddham Saranam Gacchami（CC0，但有女声合唱和印度伴奏）不合适；The Prayer of the Words of Truth（标 CC0 但作者署名为达赖喇嘛，许可存疑且敏感）不收。
- Internet Archive：chinese-monks-chants（上传者非录音者，Public Domain 标注存疑）不收；Maha Piritha（CC0，但 7.6 小时、572 MB）没下；aporee 蒙古「Erdene Zuu」僧人诵经（PD，带真实寺院名、有突发噪声）、OM chanting（PD，42 s 三声 Om，偏印度教）作为备选未处理。
- OpenGameArt：CC0 里有「Chant」（https://opengameart.org/content/chant ，格里高利圣咏，基督教拉丁文）、「The Fade」「Cathedral」（合成合唱音乐）、「Evil temple Ambiance loop」（作者自唱加混响、偏阴森，CC0/OGA-BY），风格或来源不合适，没收。
