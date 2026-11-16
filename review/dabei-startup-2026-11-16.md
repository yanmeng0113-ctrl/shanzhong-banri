# 大悲咒初载调查、Blob 候选与生产兼容性门槛

北京时间 2026-11-16。本轮结论：候选 `5323ac85a86947fe882ec6dcf621a42d7a07322e` 已提交并推送 `wip-1112`，本地实现及下述检查完成；**未再次发布生产，也未创建新预览**。真实 iOS Safari、微信内置浏览器的关键音频链路尚未排除兼容风险，按老板新增门槛保留稳定生产。

2026-11-16 21:16 从原正式域名解析部署，仍为 `dpl_Ai89RMvwgYj5snLKEvwyvSXynAaQ`、产品 `548b4a78ac7bfed46e1d7ec0a67a96ac0dd70679`、production / READY，项目 `prj_KEIjU18KtfYlpQdnOdnGh2jctrbv`、团队 `team_hpWoSvs7Thk3khk7L8MGaVK8` 及正式别名一致。新候选没有覆盖它；线上大悲咒首次加载等待问题仍不能写为已修复。

本轮私有 QA：`D:/CodexData/shanzhong-private-tests/dabei-startup-20261116/`；截图：`shots/dabei-startup-20261116/`。未访问真实存档、用户既有自然跨日测试或 18961 服务；未生成音乐、购买、充值、改域名、改公开权限或发送外部消息。

## 原因证据与已回滚的第一候选

- 稳定生产完整路线在 1280 / 375 / 1024 三尺寸的 `play()` 到 `playing` 为 6468.1 / 244.5 / 7863.9 ms；对应响应头开始时间为 6238.377 / 185.900 / 7622.306 ms，均 HTTP 206、CDN HIT。慢样本主要等待发生在响应头之前；证据不能继续区分 CDN 内部、链路或调度的具体原因。见 `full-route-baseline-1794828298031/`。
- 冷暖对照各 9 次，冷启动 331.9–986.0 ms、暖缓存 45.1–232.4 ms。独立 context 清 HTTP 缓存不等于 DNS、CDN 或操作系统全冷；最后一个全缓冲后置检查超时，所以 `baseline-v2-1794827890698/report.json` 的整体 `ok=false` 保留。早期探针断开分析支路、FFmpeg 解码与一次基线短时重叠的限制亦保留，不混作浏览器解码测量。
- 第一候选 `8239776` 使用原生 `preload=auto`，曾上线 `dpl_6vxpSNgZFHybsmBwxy1mmBV5FUSU`。三尺寸短时启动 54.0 / 24.9 / 40.1 ms，但随后 12 秒补测在媒体时间 2.613311 秒出现 waiting/stalled，12.1477 秒仅推进 1.881882 秒。完整预载 GET 后，实际播放仍追加 `Range: bytes=32768-` 并等待，原 2 秒观察不足。
- 已回滚，20:17 API 确认恢复 Ai / 548 稳定生产。`candidate-live-dwell-1794831284157/`、`rollback-verified.json` 保留；旧 `production-receipt.json`、`online-resource-check.json` 属于已回滚候选，不能用作当前生产证明。

## 第二候选的实际改动

只调整 `v2/js/music.js` 的准备和资源所有权。首个可信输入中的零值 primer 完成后，低优先级 Fetch 完整取回既有大悲咒，校验响应、非空音频 MIME 及可用的 Content-Length；完整 body 才创建 Blob URL，不提前播放录音、不接总线、不写存档。进入小院/佛堂时，完成的 URL 交给同一个已解锁的 Audio / MediaElementSource。

未准备完成就进入时取消预取、使迟到结果失效，沿用原生地址按需播放；取消不能保证服务端传输瞬间停止。预取超时 20 秒，Blob 播放失败只回原地址一次，NotAllowedError 保留 URL 等待可信点击重试。停止先清媒体源，再撤销 URL；缓存页恢复按所有权转交，显式退出取消恢复并清理。

原录音、选曲、262 秒时长和 .45 增益未改。`audio/bgm/dabei-loop.mp3` 为 3,144,825 字节，SHA-256 `11687348bb5d97d417d455ea0f96072a1848e36452863dea352bdd46c107de90`。最终工作树 `music.js` SHA-256 为 `1198a8dc4a81e3cedfc2a5f1780757c6b398f9c89ab88861e251b72441f344af`。

## 本地验证及边界

| 检查 | 实际结果 | 能证明的范围 |
| --- | --- | --- |
| 录音单元测试 | 先红后绿，最终 59/59；完整 Node 526/526，构建测试 12/12 | 取消、迟到、异常、超时、URL 所有权、一次回退、手势、静音和模拟页面事件；不等于实机浏览器策略 |
| 四尺寸实际游戏路线 | 1280×800 / 390×844 / 375×667 / 1024×572，Blob 大悲咒各持续 12 秒、媒体时间推进、无该观察段 waiting/stalled/error；首 play→playing 为 285.7 / 112.9 / 70.6 / 184.0 ms | 本机 Chromium；登录、地图、抄字、静音和退出使用真实点击/触摸，切图使用隔离前置；非完整自然行走到达 |
| 受控慢响应 18 样本 | 同样预留 7 秒，6400 ms 慢响应头时，旧版三尺寸 6424.6 / 6431.4 / 6441.4 ms，Blob 候选 19.0 / 24.0 / 18.4 ms | 相同音频和实际音频运行代码的受控单次对照，不是生产或 iOS 测量；候选目标远程请求为一次完整 Fetch |
| 无准备时间的三样本 | 6432.3 / 6429.4 / 6429.8 ms；各一次 Fetch 中止，再一次 `bytes=0-` Media 请求，仍有初载 stalled | 证明未准备好时仍等待及回原生路径；不能称立即进入也消除等待或只有一个请求 |
| 家园弱网对照 | 4 Mbps / 150 ms，旧版 250.8 / 266.3 / 244.2 ms，候选 309.1 / 318.0 / 316.0 ms；播放后 12 秒无 waiting/stalled/error | 各尺寸各一次，候选比旧样本多 51.7–71.8 ms；不能推导统计显著性或具体成因 |
| 自然完整首周期 | 桌面 270 秒、262 秒自然回绕一次，媒体时间展开推进约 269.95 秒；无曲中异常 | 全部 observe:court 原始样本 2701 点，原报告 naturalHall 选取范围为 2700 点；最大间隔 169.4 ms。回绕处有 waiting，41.7 ms 后 playing，不称完全无缝或连续 PCM |
| 九活动代表闭环 | qin/copy/zen/dan/herb/muyu/bell/taiji/sweep 操作、保存、返回、重入及统一刷新通过，console/pageerror/所记录请求失败 0 | 桌面隔离 dev 前置；药圃次日为模拟日期，短时静坐不等于完整一分钟 |
| 正式测试脚本适配 | `run_new_bgm.js` 三尺寸通过，能从逻辑文件名找到实际 Blob 媒体 | `okMeaning` 明确仅功能，原始中止、`unresolvedMediaAborts` 与 `strictNetworkClear=false` 保留；不能据 ok 称网络无异常 |
| 真实点击重试与退出清理 | Chromium 注入一次 NotAllowedError 后，真实点击恢复同一 Blob；静音/恢复、退出停源通过，记录到一个 3,144,825 字节 audio/mpeg URL 创建和一次撤销 | 故障注入验证处理路径，不证明真实 Safari/微信拒绝策略；撤销映射不等于观测到物理内存立即释放 |

自然周期首 play→playing 为 283.3 ms，源与总线首次配对非零采样为 324.4 ms。脚本未调整播放速度，独立的 `dabei-blob-natural-1794833689344-natural-progress.json` 每 15 秒刷新；最后保留的进度快照记录 playbackRate=1，逐点分析本身没有记录速率字段，不将该快照升级为全程逐点速率证明。四尺寸路线的对应配对采样为 330.8 / 127.7 / 94.9 / 181.8 ms。离散信号起点与 `playing` 是不同观察，均不等同物理可听起点。

主要报告：

- `shots/dabei-startup-20261116/dabei-blob-local-1794832998819-report.json`
- `shots/dabei-startup-20261116/dabei-blob-natural-1794833689344-report.json`
- QA `controlled-blob-1794833426746/`、`controlled-blob-1794834309841/`、`controlled-blob-1794834498690/`
- `shots/dabei-startup-20261116/activities-dabei-startup-1794834613274.json`
- `shots/new-bgm-local-1794834887234-report.json`
- `shots/dabei-startup-20261116/dabei-blob-lifecycle-1794835533053-report.json`（仅 gesture-and-exit-only，明确不含 BFCache）
- QA `blob-independent-audit-20261116T131249315421Z.json`：独立复算、源文件及脚本哈希、全部原始失败和事件分阶段；文件 SHA-256 `95f79ee6202c90cc74dd8efe1c83701a9fd98cd0f2a9e9201170c7ffc776359a`。

独立复核说明：受控报告内的候选 SHA 与最终运行代码一致；早期本地路线没有保存执行时脚本哈希，当前文件的哈希不能反向证明历史执行版本。自然报告顶层 fixture 从旧脚本复制，关于“非自然周期”的文字不准确：大悲咒实际自然观察 270 秒，另一个 copy 轨才做受控近尾 seek；上述结论依据事件、样本、进度文件与实际脚本，不改写原始报告。

本地四尺寸及正式 runner 每例各三条媒体中止保留；它们未被本轮逐项归因为正常取消，strict=false。原上批 21 条媒体中止仍不可追溯，不能用新对照倒推原因。

## iOS Safari / 微信兼容性门槛仍未通过

已查的官方资料及具体影响：

- [WebKit 的 iOS 媒体策略说明](https://webkit.org/blog/6784/new-video-policies-for-ios/)说明可信手势与异步媒体事件的差别。本文发布于 2016 年，不是当前所有 iOS/宿主版本的保证。候选的 primer 在可信输入内，实际 Blob 播放可能发生在异步加载或自动切图后，仍需验证许可是否沿用。
- [WebKit 的 macOS 自动播放建议](https://webkit.org/blog/7734/auto-play-policy-changes-for-macos/)建议复用媒体元素并检查 play Promise。候选采用这两项；资料针对 macOS，不能直接当成 iOS 兼容证明。
- [Apple 的 WKWebView 播放手势配置](https://developer.apple.com/documentation/webkit/wkwebviewconfiguration/mediatypesrequiringuseractionforplayback)由宿主控制；不能据 Safari 或桌面测试推断微信当前配置。微信官方 JS-SDK 页面本轮读取失败，也没有在本机取得微信 iOS 实测；未添加未经验证的 JSBridge 自动播放绕行。
- [WebKit 历史 Blob MIME 问题 198015](https://bugs.webkit.org/show_bug.cgi?id=198015)讨论了显式音频类型的重要性。候选保留响应 Blob 的 audio MIME，未依赖无类型 ArrayBuffer；该历史问题不等于当前候选已在 iOS 复现故障，也不证明已经兼容。
- [File API 的 Blob URL 规范](https://w3c.github.io/FileAPI/#url)说明映射持有与撤销的生命周期。代码静态审查和单元测试覆盖所有权；不能据调用 revokeObjectURL 就声称 iOS 内存、解码缓存或后台恢复均已验证。
- [Playwright 官方浏览器说明](https://playwright.dev/docs/browsers#webkit)明确其 WebKit 不是品牌 Safari，媒体能力受操作系统影响。本机 WebKit 实测 `AudioContext`、`webkitAudioContext` 均 undefined，无法执行游戏音频总线；`controlled-blob-1794834408997/report.json` 是环境初始化失败，绝非兼容通过。

可行补测的真实失败也保留：`dabei-blob-lifecycle-1794835288371-report.json` 在实际离页并返回后得到新的 documentId、`pageshow.persisted=false`，没有恢复正在玩的页面，故 BFCache 验证未完成，不将超时判为已证实产品缺陷。更早一次把 Phaser 图片 URL 的撤销计入音频断言而失败（`1794835231538`），后按 audio MIME 限定，未改产品掩盖。

**阻断生产发布的具体缺口**是：尚无真实 iPhone 上 Safari 与微信各自的“首个可信输入 → 同一播放器 primer → 异步 Blob 播放”证据，也无两者后台/前台、BFCache、实际声音拒绝后重试及资源回收的验证。需要在可用实机环境记录 OS/浏览器版本、手势与媒体事件、实际源、完整自然首周期、静音/退出及 URL 生命周期。Chromium、模拟页面事件和 Windows WebKit 均不能替代。

## 构建、审查及收尾状态

从 `5323ac8` 的 git archive 独立导出后构建，129 文件、34,668,622 字节；manifest SHA-256 `0475fd16b3c27574317aab3bae3e96ae0748f4056d0ffe2391fc9ad115883271`。逐项核对 site/dist/base64、大小和 SHA-1，另存 SHA-256。相对已回滚 823 构建只有 index.html 变更，新 HTML 391,024 字节、SHA-256 `525639b424864a07204bcb23961a3c8e7cf77d38ca1f95fe1663c3c7548664fa`。这是构建证据，未上传到 Vercel，不作为线上修复证明。

代码只读复审未发现新的高置信度运行时阻断；测试的 Blob 中止过滤风险已改为明确的功能/未决网络口径。正式 runner 首次启动漏设现有 Playwright 的 NODE_PATH 而失败；配置已有依赖路径后重跑通过，失败日志保留。没有为补测购买设备云、修改浏览器权限或关闭产品的声音安全约束。

原 dirty `v2-deploy/manifest.json` 和三个未跟踪媒体探针的 SHA 均与本轮基线一致，未提交。main 未合并，仓库实时回读 private=true。截图及所选成功/失败证据随后作私有备份；本文件本段为备份回执前快照，最终回执另追加。Notion 待同步既有交接页，保留首次候选失败与回滚历史，完成后另记回执。

## 最终私有备份与交接回执

2026-11-16 21:39 已回读生产，仍为 Ai / 548 / production / READY，正式别名和指定项目/团队一致，见 QA `production-final-retained.json`。本轮候选未再次部署，没有新预览。产品提交 `5323ac8`、初版报告提交 `40d6318` 已推送 `wip-1112`，后续本段只补交接回执。

[274 份截图、报告与脚本的私有备份](https://drive.google.com/file/d/1RfiArcGgkj42cimpEFrF_xjLqf016UpQ/view?usp=drivesdk) 已上传，21,452,225 字节，含 INDEX 共 275 条目，ZIP SHA-256 `7584f042f8130b0c759ec6d151afa7e112c3b8531f5a7008c6c6ba5e03234388`。本地 CRC、完整索引、逐项大小/SHA-256/源字节核验通过；远端读回大小、原交接父目录、shared=false、仅 owner。远端没有返回 SHA，不称已做远端哈希核验。成功、失败及回滚数据保留；不含源音、release/源码 ZIP、浏览器档、真实存档、环境文件或 Vercel CLI 日志。文本正则只作有限辅助筛查，PNG 未作单独敏感图像审查；截图来自本轮独立虚构 dev 测试环境。

包内正文与 PROGRESS 是最终回执前快照，不包含本段后续追加及最后的线上只读回执。[原 Notion 交接页](https://www.notion.so/41605e0e0c4681f9a746ef1e13cb01e1) 已前插候选/验证缺口/稳定生产状态，并以实际备份链接替换待上传文字，工具写入成功且无警告，保留首次上线失败和回滚历史。只有页面交接更新，未向来源线程、Zeno 或邮件发送消息。

自建 loopback 服务的 PID 25856 与本轮 serve-game.js 命令行核对后已停止；原有 18961 跨日服务未触碰。候选保持可 review 的已提交代码与独立构建，待补真实 Safari/微信验证后再评估上线，不能将本轮收尾写成全部目标已完成。
