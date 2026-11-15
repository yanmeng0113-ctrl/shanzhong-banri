# 2026-11-15 静室额外音频分量：因果对照、最小修复与 Preview 验收

静室持续合成底声已在产品 `0f8561bf9e9c0d4580fc059350bb9c0942ffea6f` 中移除。先在固定旧产品 `60b68a23a07c33efcc79e376c02d5fa2b0699594` 上完成同上下文消融与恢复对照，再修改静室入口的一处环境声调用。本地和新 Preview 各三尺寸的实际带路、输出采样、静音退出重入均通过；此结论限于所测浏览器数字音频图，不等同于真实 iOS 或物理扬声器听感通过。

本轮仅续办静室额外分量及旧报告计数口径，不重跑已完成的大悲咒 268 秒自然循环，不修改该曲或既有接缝观察。新部署为 Preview，未提升生产、未合 main、未改安全设置或增加费用。老板已确认 Vercel Authentication 为本人关闭，保持该选择，不恢复、不再询问。

## 因果对照

证据：`shots/jingshi-components-control-1794739085305/`。

在旧产品的全新、非持久 Chromium 上下文，经实际登录、选角和地图带路进入静室。同时采集总音量节点后的输出 `M`、实际《空山归》媒体来源 `S`、`ambient('zen')` 后增益输出 `G`，48 kHz Float32、三个测量通道，均为节点左右声道平均。保留同一媒体实例、环境 buffer、增益和持续播放时钟；仅在该隔离测试上下文局部断开、恢复特定 master 输入，不 seek、不改速、不修改产品源码。

| 条件 | 实际输出关系 | 音乐系数 | 环境系数 | 模型相对残差 RMS |
| --- | --- | ---: | ---: | ---: |
| baseline-A | `M ≈ .159*S + G` | .1589999944 | 1.0000000003 | 5.913e-8 |
| music-only，断开环境输入 | `M ≈ .159*S` | .1589999944 | 3.243e-10 | 5.667e-8 |
| ambient-only，断开音乐总线 | `M = G` | 约 0 | 1.0000000000 | 0 |
| baseline-restored | `M ≈ .159*S + G` | .1589999944 | 1.0000000002 | 5.795e-8 |

另按“只应有 .159 倍音乐”的期望门控：baseline-A 与恢复混合的相对残差分别为 **.2348147173、.3274554851，均失败**；断开环境后为 **5.66676e-8，通过**。这组失败证据保留在 `purity-comparison.json`，没有用混合模型通过替代原纯音乐目标。额外持续分量由消融与恢复直接归因于该环境输出，不再只是源码线索。四条件的 console、pageerror、关闭上下文前后请求失败均为零。

## 最小产品修复与测试

- `v2/js/jingshi.js`：入口 `Sfx.ambient('zen')` 改为 `Sfx.stopAmbient()`，清理来路环境，保留 `Sfx.music('jingshi')`。不改《空山归》文件、背景音量、静坐规则或其他场景环境声。
- 新增 `v2/test/test_jingshi_audio_scene.js`：实际加载 audio.js、music.js 与 `JingshiScene.create`，外围使用 Fake Web Audio / Phaser 图形，检查来路环境清理、无持续合成 loop、媒体与进度复用、主动静音保持。修前 2/2 按预期失败，修后相关测试共 **93/93，通过**；红绿日志分别为对照目录的 `unit-red.txt`、`unit-green.txt`。
- 产品修改已只读复审，无高置信度 P1/P2；独立复跑新场景测试 2/2 通过。产品提交已推送 `wip-1112`。

呼吸、坐下、起身等主动交互提示音保留。“只含原音乐”的数字结论指没有触发这些提示音的稳态背景采样窗口，不声称所有交互时刻都不产生其他声音。

## 独立构建与版本

从准确产品提交 Git archive 导出 `v2` 和 `v2-deploy/build.py`，在独立临时目录构建：126 个文件、29,430,497 字节，HTML SHA-256 为 `a91afda456a3b91844383fc48c61ee1c03d873b8e680eb036ef67220d2c3cbe5`。部署采用静态 manifest 白名单目录，不包含 `.env`、`.env.local` 或 `.vercel` 内容。

- Preview：[静室修复版](https://yunqi-shanzhong-v2-btx33sl1z-yanmeng0113-1576.vercel.app/)
- 部署：`dpl_CqzTXeZDbeigiKqXj7rzcyGPmnpY`，READY，target 为 null，无生产别名。
- 项目：`yunqi-shanzhong-v2` / `prj_KEIjU18KtfYlpQdnOdnGh2jctrbv`，team `team_hpWoSvs7Thk3khk7L8MGaVK8`。
- 北京时间 19:19 再次 API 回读，产品 metadata 精确为 `0f8561bf...`，生产仍为 `dpl_8wTex9TshwrqeKiP1JtB4K5Bdyxp`。
- 19:19:47 完成无 Cookie/Authorization 匿名请求，`index.html` 返回游戏 200，378,800 字节，SHA-256 与构建完全一致；《空山归》200 / audio-mpeg，6,834,512 字节，SHA-256 `89affc6800f8f028e4804d1f59352582b1650ba7622bddf7ae4694cf5634e3fc`，与构建逐字节一致。不是只凭 READY 推定可用。

## 本地与线上三尺寸隔离回归

每例均新建非持久上下文、`?dev` / `yq2t_` 隔离命名空间，经真实鼠标或模拟触摸输入选角，从山脚由地图实际带路进入静室；没有存档、位置、场景、媒体时间或速度前置。分别保存稳态、静音、静音退出再进入、取消静音四段总输出/实际媒体来源的 Float32 PCM。并联探针保留产品输出连接，不作对照实验中的消融。

| 环境 | 尺寸 | 输出与原曲参考相关性，稳态窗口 | 输出减 .159 倍实际来源的相对残差 | console / pageerror / 请求失败 |
| --- | --- | ---: | ---: | --- |
| 本地独立构建 | 1280×800 | .9999996245 | 5.670e-8 | 0 / 0 / 0 |
| 本地独立构建 | 375×667 | .9999997114 | 5.665e-8 | 0 / 0 / 0 |
| 本地独立构建 | 1024×572 | .9999997947 | 5.667e-8 | 0 / 0 / 0 |
| 新 Preview | 1280×800 | .9999997592 | 5.678e-8 | 0 / 0 / 0 |
| 新 Preview | 375×667 | .9999997454 | 5.680e-8 | 0 / 0 / 0 |
| 新 Preview | 1024×572 | .9999998027 | 5.669e-8 | 0 / 0 / 0 |

六例实测背景增益均约 `.1589999944`，输出与实际媒体来源相关性约 1；静室无 active ambient、无 active looping buffer。静音及静音重入时来源仍非零，总输出峰值和 RMS 严格为零；取消静音后恢复。媒体实例及进度复用，主动静音存档保持，正式 `yq2_` 键前后为空。退出到道观时 forest 环境及其 4 秒循环恢复，未全局禁掉其他场景环境声。所有 PCM 帧连续；每份报告在 context/browser 关闭后最终写盘，分别保留 before/after teardown 计数，六例均为 0/0。桌面、模拟手机和横屏截图均已查看。

汇总与指针：`shots/jingshi-fix-20261115-0f8561b/` 下的 `local-cases.json`、`live-cases.json`、`validation-summary.json`、`anonymous-version-check.json`、`deployment-final.json`。各原始目录保存 `report.json`、`analysis.json`、四段 `.f32` 与截图；固定回归脚本为 `D:\CodexData\shanzhong-private-tests\run-jingshi-fixed-output.js`、`analyse-jingshi-fixed.py`。本地 18964 验证服务已停止，原 18961 持久档未触碰。

## 旧“5 条 / 3 条”媒体中止口径

核查对象为 `shots/audio-natural-20261115-1794736768909/report.json`，SHA-256 `950f5e0adca9f1dd7a622ffbf66407be05deb8787d8d11204a745d5c3cf77fa8`。它与原私有备份 `2026-11-15-natural-audio-proof-04.zip` 中的 report.json 逐字节一致，两份原数组均为 **3 条**：

| path | error | wall |
| --- | --- | ---: |
| `/audio/bgm/xinjing.mp3` | `net::ERR_ABORTED` | 1794736822587 |
| `/audio/bgm/xinjing.mp3` | `net::ERR_ABORTED` | 1794737136835 |
| `/audio/bgm/kongshan-gui.mp3` | `net::ERR_ABORTED` | 1794737207976 |

原事件数为 3；按 `(path,error,wall)` 去重仍为 3；按 `(path,error)` 归类为 2 类；没有删除重复条目。**不能写成“5 条去重得到 3 条”。** 此前“5 条”的读数尚无对应原始五条快照可核，来源差异保持未解决。旧脚本在 context.close 之前最终写盘，这是采集方法边界；没有证据可断言“5”必然包括两个 teardown 事件。新脚本显式保存关闭前后事件，不将新例的零失败反推为旧事件已归因或旧音频整体通过。审计见对照目录 `legacy-abort-count-audit.json`。

## 验证边界与现场保留

本轮证明静室稳态数字输出的额外持续分量已清除、原曲与静音生命周期按所测路径工作；没有新增真实 iOS、系统后端、物理输出、人耳、完整立体声声像或真机后台通过证据，不要求老板代测。此前自然循环 18.729 ms 近零区、旧媒体中止及其他历史失败按原报告保留。

原未提交 `v2-deploy/manifest.json` SHA-256 仍为 `C9A4ECC9A8292BC658AEF776D66D4BBB164032DAF8ACF884D7B3F89BFCC3A37E`，三份原未跟踪音频探针保留，不暂存、不覆盖。不使用真实旧档或原自然跨日档；不改生产、安全、套餐、域名或仓库可见性。


## 私有轻量备份回执

[Notion 交接页](https://www.notion.so/41605e0e0c4681f9a746ef1e13cb01e1) 已追加新 Preview、因果对照、三尺寸隔离回归、3/5 条计数边界及私有备份；插入操作成功，无警告，既有历史保留。

69 份证据分 13 包已上传原私有交接目录，另存[备份索引](https://drive.google.com/file/d/1WrLgQE2Rug9QoKcsx-x5xAylqoXVH6Hr/view?usp=drivesdk)（16,377 字节）。每包本地 ZIP CRC、包内原字节和 SHA-256 校验通过；远端逐包回读大小、父目录、shared=false 与仅 owner 权限匹配，未公开分享，远端未返回 SHA-256。回执为汇总目录的 `backup-receipts.json`、`backup-index-receipt.json`。

包含四条件和本地/线上六例的截图、报告、脚本、红绿日志、旧计数审计，以及 **28 份每条件/阶段 1 秒的原样 Float32 测量短片**。所有短片从各采集段第 1 秒开始截取，未归一化；WAV 浮点往返、通道数、静音输出和四条件模型核对通过。控制短片的三个测量通道为 M/S/G，修后短片的两个测量通道为 M/S；它们不是立体声试听成品。完整 `.f32` 与原曲参考继续本地保留，不把轻量备份写成全量 PCM 已上传。包内报告是上传回执加入前的快照，准确后续以本文件和 Git 文档提交为准。

| 文件 | 字节数 | Drive |
| --- | ---: | --- |
| `2026-11-15-jingshi-fix-proof-01.zip` | 829,823 | [私有备份](https://drive.google.com/file/d/1bMzmXiAycsCVqHTjK5Oajn0IWgs_ZpZA/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-02.zip` | 539,458 | [私有备份](https://drive.google.com/file/d/1HEGB3dtANFIqvSG1UdjMofmtpcCS1M8v/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-03.zip` | 542,917 | [私有备份](https://drive.google.com/file/d/1W-vPVj1rg-0J2wH8gmIfGTRvmIRoyNJO/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-04.zip` | 745,307 | [私有备份](https://drive.google.com/file/d/1CNdimyvQhIB48yMJDdU_QfFFq1uaQfhe/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-05.zip` | 559,467 | [私有备份](https://drive.google.com/file/d/1hegdzoK0N-2SI46dgtoDAnY6fn6ZqDhb/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-06.zip` | 758,966 | [私有备份](https://drive.google.com/file/d/1xY2myQBZkMRdmsXPfbIIKgwJW1yRCzbh/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-07.zip` | 719,345 | [私有备份](https://drive.google.com/file/d/13YS-ZqgownF6L-9pAG7Qq9Sr2stDjhrz/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-08.zip` | 758,608 | [私有备份](https://drive.google.com/file/d/1Z8-e_F4vVkd7b1zRaSABetYlL8R3rtH4/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-09.zip` | 758,764 | [私有备份](https://drive.google.com/file/d/1vX58yBgwItmyPT6x5ghiRKuJTIqUyat6/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-10.zip` | 719,321 | [私有备份](https://drive.google.com/file/d/17JVGMuEVT0fszz4VpYG0Nj2Pd-L44o0L/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-11.zip` | 758,220 | [私有备份](https://drive.google.com/file/d/1hLfy70hScKwmsp6h2tHg6rneHvFU3ATm/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-12.zip` | 759,931 | [私有备份](https://drive.google.com/file/d/1awLxfYjUfhOCgN5vFFW2WdrwoPWQIXH5/view?usp=drivesdk) |
| `2026-11-15-jingshi-fix-proof-13.zip` | 719,672 | [私有备份](https://drive.google.com/file/d/1eCtcqtKDWkmN0IcLyDz0-vNjwrBn1tAm/view?usp=drivesdk) |
