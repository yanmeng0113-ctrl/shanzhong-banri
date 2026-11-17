# 东院与抄经堂共享配乐：2026-11-17 发布记录

东院室外与抄经活动已统一使用现有 `audio/bgm/copy-loop-v1.mp3`，进出活动沿用同一媒体实例及播放进度。原正式网址仍为 https://yunqi-shanzhong-v2.vercel.app/ 。本轮不生成或替换音源。

## 产品与发布边界

- 产品提交：`d5e2582dbc02fca066d73870732955e0c9c72247`，已推送 `wip-1112`，不合并 main。
- 新部署：`dpl_4B35Qf3ZhEgV8cqpLymts49q6CkQ`，指定 v2 项目、团队、production / READY。
- 项目：`prj_KEIjU18KtfYlpQdnOdnGh2jctrbv`；团队：`team_hpWoSvs7Thk3khk7L8MGaVK8`。
- 北京时间 09:49 完成正式别名核对，10:31 再读仍指向该部署。Vercel 初次 deploy 返回 READY，但正式别名仍是旧部署；核对新部署和 HTML 后执行 promote。别名 API 返回新部署和项目，部署详情的 `alias` 数组仍为空，未将空数组误当成切换失败或擅自重发。
- 以实际稳定生产 `548b4a7` 为运行时基线，`music.js` 仅提取共享 COPY_RECORDING、映射 east/copy，并清空东院原心经场景集合。其它播放器逻辑逐字保留稳定版。Blob 大悲咒候选仍保留在历史提交 `5323ac8` 及既有私有备份，本批运行时未包含该候选。
- 新增共享媒体和共同失败回退测试；旧 P0 测试仅将画布坐标换算改为相机矩阵，校验阈值不放宽。

## 验证证据

所有 Playwright 浏览器均串行，新建非持久 context，使用 `yq2t_` 测试命名空间。未读取或改写老板真实浏览器档、存档及端口 18961 的跨日测试。

| 检查 | 实际结果 | 证据 |
| --- | --- | --- |
| TDD | 两项新增测试先按预期失败，再通过 | QA `red.txt` / `green.txt` |
| 全 Node / 配乐专项 | 514/514；父代理复跑录音专项 47/47 | `green.txt` / `unit-parent.txt` |
| 构建测试 | 12/12 | `build-tests.txt` |
| 本地新配乐 | 1280×800、390×844、375×667、1024×572 均通过 | `shots/new-bgm-local-1794878788751-report.json` |
| 真实步行路线 | 山脚登录、地图带路到东院、键盘走入门口、上方按钮入堂、点字、返回、离开通过 | QA `browser-1794879047553-report.json` |
| 本地旧 P1 | 1280、375、390 三尺寸通过；包括钟亭、禅堂、晨练、丹房、琴亭、今日一句、米白袍原检查 | `shots/east-copy-local-1794879173745-p1-report.json` |
| 本地旧 P0 | 首报告桌面通过；375 坐标修正后整例通过，属于分段结果 | `shots/east-copy-local-p0-1794879401988-report.json` 及 `east-copy-local-p0-retry-1794879635355-report.json` |
| 线上新配乐 | 1280×800、375×667、1024×572 均通过，静音和离开正常 | `shots/new-bgm-live-1794880189532-report.json` |
| 线上旧 P0 | 三尺寸 ALL_OK；种药、收获、制茶、扫叶、求签、日期及 console 检查通过 | `shots/east-copy-live-p0-1794882609803-report.json` |
| 线上玩法 | 三尺寸通过：实际撞钟、至少两秒静坐、八段锦八拍、制茶六次和琴亭整句 | `shots/live-gameplay-complete-1794882842701-report.json` |
| 线上签等印章 | 三尺寸通过；两处同日一致，只含吉/小吉/大吉，保留纸签底栏 | `shots/east-copy-live-stamp-1794882985137-slip-stamp-report.json` |

共享播放专项对进入和返回分别检查媒体 ID 不变、播放时间推进，且同一媒体没有新的 play/pause/load 调用。单测另检查 src 赋值次数、load/play 次数及 currentTime 不重置。步行路线在东院约 3.75 秒、入堂约 17.70 秒、返回约 38.35 秒均为同一媒体 ID 5，整段共享调用列表为空。快捷入口用真实鼠标或模拟触摸；地图重启属于显式测试前置，不称所有路线自然步行。

本地及线上桌面分别自然观察约 121 秒，119 秒曲目均回绕一次，各 1210 个采样点，最大采样间隔 173.5 ms；采样时未暂停、无媒体错误。另有明确标记的近尾 seek 检查。离散媒体状态及源/总线分析器不证明物理听感无缝、连续 PCM 或实际扬声器声音。

新配乐本地四例各一条空山归媒体 ERR_ABORTED，线上三例各五条媒体 ERR_ABORTED，共 15 条线上记录，全部原样保留、未逐项归因，strictNetworkClear=false。功能通过不表示网络零失败。所列成功用例 console/pageerror 为 0。旧 P1 沿用 force 点击及场景前置，不升级成无障碍或完整自然试玩证明。

## 构建与线上字节

从固定产品提交 `git -c core.autocrlf=false archive` 导出到 QA 的 `release-d5e2582-lf`，在导出目录运行原构建脚本，未在原工作树构建或覆盖 dirty manifest。

- 129 文件，34,663,704 字节。
- manifest SHA-256：`12083b80a534ff6f3994274c7485e6ac8fc494584a12fe9d6dd7650eeb94fc3a`。
- HTML：387,491 字节，SHA-256 `e97668978ef3e60cd660db225f00157c3ee01070956c3c86090a04a96c6a157e`。
- copy MP3：1,905,213 字节，SHA-256 `3f00e578d58f7f9ce480b14ff99314500afe54dbd635dea5df30751537840506`。
- Git 发布输入、manifest、site、dist 的完整文件集合及唯一性一致；逐项大小/SHA-1、base64 和另存 SHA-256 通过。HTML 由候选 Git 的 CSS/脚本装配后逐字节比较，非 HTML 文件与 Git 原件比较，所有发布音频与稳定基线 Git 字节相同。
- 缺失 copy 清单条目、一致篡改 site/dist/base64/manifest 中 HTML 的负例均被拒；finally 恢复后完整正例通过。
- 正式站匿名完整 GET 的 HTML 与 copy MP3 均 HTTP 200，大小及 SHA-256 与构建一致。详见 QA `online-bytes.json`、`build-readback.json`、`build-negative-readback.json`。
- 每次构建后重新 link，projectId/orgId 精确检查；自动下载的环境文件单文件删除，未读取其内容，不进入发布或备份。

## 保留的失败与限制

1. 步行驱动首次探针文件名写错，创建页面前 ENOENT，原失败报告 `browser-1794879030612-report.json` 保留；修正文件引用后实际重跑通过。补充审查末尾曾遇模型满载，实际返回的意见已处理，另一次有明确模型参数的工具审查完成复核。
2. P0 的 375 丹房检查因脚本使用取整后的 worldView 换算，反算误差 1.05358 像素大于 0.75，实际命中元素仍是 canvas。独立复现 `dan-geometry.json` 显示实际相机矩阵换算误差 0.00000513；仅修脚本，保留阈值、失败截图与报告，未修改产品玩法。
3. 首次 archive 受本机 core.autocrlf=true 影响，`assets/font/OFL.txt` 从 Git 的 5171 字节转为 5265 字节，新增字节校验按预期拦截；保留该导出，使用明确 LF 配置重新导出验证，没有放宽字节检查。
4. 第一次域名 GET 仍取得旧 HTML，检查拒绝；promote 后别名 API 与匿名字节检查确认新版本。部署详情 alias 数组为空与别名 API 有效解析并存，记录在 `promotion-observation.json`，两者没有混写。
5. 未进行新曲人工听辨，不声称已确认无人声；复用音源已由老板接受，无新生成、转写或增费。真实 iOS Safari/微信、物理输出、后台恢复仍无本批实机证据。
6. 大悲咒原生初载延迟及三秒冷启动旧目标仍是独立待办；没有把 Blob 未上线候选写成已修复。

私有 QA：`D:/CodexData/shanzhong-private-tests/east-copy-shared-20261117/`。原 dirty manifest 与三个未跟踪探针的 SHA-256 保持，main 仍为 `44e4e76`，GitHub 实时核对 private=true。未动旧项目、域名绑定、费用或向外发送消息。

## 收尾

上述自动验证已完成。静坐只验证自然至少两秒，不声称完整一分钟；晨练读取内部方向并使用可信指针，不改节拍。签等专项沿用受控取签调用，面板真实点击，不声称自然行走到两处入口。截图已在 `shots/`，QA 步行截图另镜像到 `shots/east-copy-shared-20261117/`。

私有证据包已上传：[2026-11-17 东院抄经证据](https://drive.google.com/file/d/136H5ao_omBdxEOzv4nPUYIGLHuu9hwjn/view?usp=drivesdk)。包含 216 张截图，259 份证据加 INDEX 共 260 条目，ZIP 32,695,247 字节，SHA-256 `e6961c19e0b71fe7acad422f99100e76ee5a57cfbcfaf374cfacc6b5b68f210f`。本地 CRC、精确索引、逐项大小/SHA-256 与源字节通过；远端回读大小、原交接父目录、shared=false、仅 owner，远端未提供 SHA，不称远端哈希已核。包内报告为上传回执前快照，排除源音、源码 archive、release/site、模型、环境文件、浏览器档、真实存档和 CLI 日志。

Notion 原交接页已按上述范围追加本批部署、验证与待办，工具返回成功无警告，保留历史。北京时间 10:42 正式别名再次回读仍为新部署。自建服务 PID 3780 在核对命令行后停止，18961 未动；所有本批 Playwright 浏览器均已关闭。
