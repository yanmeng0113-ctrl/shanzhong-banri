# 家园入口与佛堂背景音乐 · Preview 验收记录

北京时间 2026-11-15。本批接续产品 `97de789`，已生成新的 Preview，旧候选不提升生产；正式发布仍待新版试听与后续安排。

- 家园入口从云栖小院迁至山脚岔路口，保留独立 `home` 地图；返回出口、路标、小地图、全景连接和路线说明同步更新。小屋、田的存档结构与 3/7 天解锁规则不变。
- 佛堂默认播放既有《心经》背景录音，不显示经文字幕；保留木鱼、总静音和主动“无声节奏练习”。练习期间暂停背景，结束或重入恢复。道观继续《空山归》，竹林继续既有实录雨声，禅堂字幕未关闭。
- 代码审查发现录音失败回退程序配乐后，无声练习未暂停该背景；补充失败测试后修复。现在同时关闭合成声部和混响，结束后恢复；切图、停止和 BFCache 的暂停状态有回归保护。复审未发现新增 P1/P2。

## 验证

- 相关模型、路径和场景测试 100/100；雨声、古琴音频路由与木鱼反馈测试 15/15。新增故障路径测试修前 3 项如期失败，修后通过；另 1 项是原已通过的切图隔离保护。
- 1280×800 与 375×667 的独立旧家园位置测试档，通过方向键离开家园回到山脚，再真实点地图带路回家；390×844 从旧小院位置通过地图带路到新家园。三例预置的小屋、田和库存内容未变化。旧数据为兼容性前置，登录 7 天为测试参数，不代表真实玩家档或自然解锁。
- 佛堂 1280×800、375×667、1024×572：点击前未创建录音/解锁 AudioContext；入场媒体计时推进、字幕为空；真实鼠标或模拟触摸敲木鱼有反馈；总静音、主动无声练习和退出重入均完成。正常例 pageerror / console error 为零。
- 独立桌面故障注入主动阻断《心经》请求，观察程序兜底；浏览器音频总线峰值约 0.02138，主动无声练习期间为 0，受控调用练习结束后约 0.01993。该结束是场景方法测试调用，不是完整自然节奏游玩；注入的 ERR_FAILED 与 console 记录保留。
- 先前桌面路由专项观察到《空山归》媒体计时推进、雨声状态为 recorded，退出佛堂后禅堂正常显示字幕。该专项发生在随后故障路径补丁前；雨声、古琴相关模型测试已在补丁后再次通过。

## 证据与边界

截图、原始失败报告和测试脚本保存在 `shots/home-hall-20261115/`，不进 Git；原件在本机 `D:/CodexData/shanzhong-private-tests/home-hall-fix-20261115/`。

- `acceptance-long-route-timeout.json`：桌面和 375 家园往返成功；390 长路线超出旧的 30 秒测试等待。随后以已有路线测试使用的 90 秒上限完成。
- `acceptance-zen-wait-fixture-error.json`：390 旧小院到家园成功；音频流程最后等待未定义的测试全局变量 `__zen`，改为 `window.__zen` 后单独重测音频。
- `acceptance.json`：音频路由流程完成、页面和 console 错误为空；3 条原 URL 媒体请求 ERR_ABORTED 未逐请求归因，严格 `ok=false`。
- `audio-final-result-overlay-timeout.json`：正常三尺寸流程完成，故障采样通过；受控结束显示结果卡后，测试未先关卡就等待“结束活动”，故超时。保留原报告，修正测试退出步骤后只重测故障例。
- `audio-final.json`：最终各专项 `workflowComplete=true`；三个正常尺寸各有 1 条未归因媒体 ERR_ABORTED，故严格 `ok=false`。不能把流程完成写成音频整项通过，也不能追溯解释历史请求。

模拟视口、数字音频采样和自动化计时不能证明真人扬声器听感、真机后台或自然跨日；这些仍待验。原跨日持久档及其地址未使用。老板的素材授权确认记录在 `v2/data/sources.md`，该确认不等于本代理审阅了许可证原件。

## 部署与备份

- 产品提交：`8f3b0cae0f44bd8483158fa2c5e7f00b24c9bc72`，已推送 `wip-1112`。
- 干净导出构建：125 文件，26,275,072 字节；HTML SHA-256 `05ddb315ff9603d365fd0b413e1d0962ab92bd99f65717e35c8428d126bacc73`。原工作区未提交 manifest 的 SHA-256 保持 `c9a4ecc9a8292bc658aef776d66d4bbb164032daf8acf884d7b3f89bfcc3a37e`。
- 新 Preview：北京时间 2026-11-15 13:34:54 创建，`dpl_Bmb6wBEtsxhmAv3V6f2frqzSzyKd`，READY；[试玩地址](https://yunqi-shanzhong-v2-43m9t5pa7-yanmeng0113-1576.vercel.app/)。项目与团队 ID 已核对，保留 Vercel Authentication。匿名请求返回 302；没有关闭保护或对外提供绕过凭据。
- 已授权 CLI 回读的 Preview 页面包含完整候选 HTML，额外 163 字节为 Vercel feedback 注入；《心经》《空山归》及雨声的 SHA-256 与构建均一致。证据 `shots/home-hall-20261115/deployment-check.json`。这是部署内容核对，不等于在该受保护地址完成浏览器玩法或真人验听。
- 正式别名复查仍为 `dpl_8wTex9TshwrqeKiP1JtB4K5Bdyxp`、READY；本批未提升生产、未合并 main。
- Notion 原交接页已追加新版 Preview、验证边界及待办。截图、脚本、原始失败和部署核对分成以下 3 包，回读大小、父目录 `1wfEvxOfZY-OeFbYXyN-CihzNG6rWw3sq` 和仅所有者权限通过。没有设置公开分享。

| 备份包 | 字节数 | Drive 文件 |
| --- | ---: | --- |
| `2026-11-15-home-hall-preview-part-01.zip` | 672722 | [01](https://drive.google.com/file/d/1VVRiujDjeODlmiWp7kQmn8Hu570erkVC/view) |
| `2026-11-15-home-hall-preview-part-02.zip` | 635255 | [02](https://drive.google.com/file/d/10DCKu3N-tROyhyWldSuPBDRHBjOsPCAP/view) |
| `2026-11-15-home-hall-preview-part-03.zip` | 635424 | [03](https://drive.google.com/file/d/19_Vdw1wbbpBMMG1LbwH_bWZDqTmHjrkZ/view) |
