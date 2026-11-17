# 短屏求签测试路线修复与候选完整回归

## 范围与当前状态

本轮继续 375×667 求签关闭按钮等待失败，区分测试路线、资源时序和正常玩家操作。正式站保持稳定部署 `dpl_BEi7K6BuLUYHc2qbLQQrS4G26ZS6`；北京时间 02:49 别名 API 回读仍为指定 v2 项目／团队、production / READY。候选产品仍是 `d6621a388de4dd50aa2989a4b6490e0d0561368f`，未因本轮改动重新构建或发布。

只改 P0 测试路线及其确定性测试和说明，不改游戏运行时、音乐或已修好的音频 README。四份原 dirty、真实存档、源音频、环境文件、main 和既有 18961 服务保持。上次 502 upstream_transport_failure 是执行通道中断，不是测试结论；恢复时先检查任务与落盘产物，没有重复运行已完成的局部验证。

## 失败路径与修复依据

原报告 `browser/request-timeout-final/final-delivery-verification-01/candidate/final-candidate-p0-1794935795893-report.json`：desktop 完整通过，375 的 Z3-slip 在 `#slipClose` 原 8000 ms 可见等待失败，1024 未执行。失败图仍显示地图覆盖层，纸签未打开。旧网络日志中 map_home／outer／east 从请求到完成约 1.34 秒，不能按固定 400 ms 假定地图已显示。

源码中的 `Game.openMap()` 在资源未齐时创建异步等待，快照包括地图隐藏状态；等待期间真实 pointerdown／keydown 会取消。旧脚本调用 openMap，400 ms 后取地图快照，随后直接给已经隐藏的地图再加 hidden 并设 `_mapOpen=false`。这既没有取消待完成的打开意图，也没有改变 valid 检查的隐藏状态。资源迟到仍可执行 show，地图阻挡求签点击；终态 assetWait=false 不表示之前从未等待。

本轮在真实 `main.js` 的 openMap／waitForAssets／cancelAssetWait／closeMap／暂停恢复逻辑上控制资源完成时机，并提取 P0 实际关闭回调，确定性复现旧路线的迟到弹图和暂停状态残留。旧现场没有完整输入时点，因此不将所有历史超时一并归因于此。

最小修复是在原来的一次 page.evaluate 中改为 `Game.cancelAssetWait();Game.closeMap()`，同时处理尚在等待和已经显示两种状态。版本更新为 `p0-map-fixtures-v3`；原 400／200／400／800 ms 间隔、点击 8 秒限制、全部活动时限、日期／种子／坐标／输入和 R.ok 表达式逐字保留。400 ms 的 mapActs 仍只是一帧快照，没有通过增加等待或预载来提高通过率。priorOriginalP0Ok=false 与历史失败引用保留。

## 已完成的验证

- 确定性红绿：旧回调 2 fail／2 pass，新回调 4 pass／0 fail。独立 reviewer 还在内存中恢复旧回调，无磁盘修改地复现同样两类失败。
- 主 agent 聚焦检查：`node --test v2/test/test_p0_map_cancel.js v2/test/test_asset_gate.js v2/test/test_act_race.js v2/test/test_map_loading.js`，35 pass／0 fail、无 skipped；不重复全部 Node／构建检查。
- 本地真实界面取消：原 `run_lazy_loading_safety.js` 未修改，只选择 panorama-cancel-loading 和 panorama-activity-cancel；mobile375、wide1024 严格串行各一次，共 4/4，通过 Esc 取消、迟到资源不重开地图、地图重新打开和钓鱼恢复运行检查。其余 41 项未选，不能称该脚本全套通过。
- 上述四次执行 console／pageerror、HTTP≥400、requestfailed、unsettled、未决媒体中止及清理错误均为 0。10 张图经目检及复制哈希核对，39 个运行时／server／runner 始末 SHA 不变；自建 18974 服务按身份清理，无残留监听。
- 候选 8 份 JS 的源／目标 SHA、实际 diff、语法及观察器接口均经独立审查放行。P0 只有上述两处变更；P1／印章／音乐／Zen 只将已审正式 runner 的严格目标替换为固定候选；被动观察器保持原字节。

证据根：`D:/CodexData/shanzhong-private-tests/muse-remediation-20261117/browser/slip-map-recovery-20261118/`。红绿日志位于 fixture-unit；真实 UI 报告与哈希清单位于 ui-cancel-local；完整候选包及准备清单位于 candidate-full。局部 4/4 不代表完整 P0／P1 或线上验收。

## 完整候选矩阵

| 项目 | 尺寸 | 本轮状态 |
| --- | --- | --- |
| P0 地图前置 v3 | 1280×800／375×667／1024×572 | desktop、375 原功能断言通过；1024 药圃失败，exit 2 |
| P1 新入口契约 | 同上三尺寸 | 按停止规则未运行，三次 runner |
| 求签印章 | 同上三尺寸 | 按停止规则未运行 |
| 音乐专项 | 同上三尺寸 | 按停止规则未运行 |
| 独立禅堂入口 | 同上三尺寸 | 按停止规则未运行 |

唯一 browser owner 严格串行执行，不延长阈值、削弱断言或循环重试。关键功能失败立即保留现场并停止后续项目；媒体中止与功能结论分列，历史 priorOriginal 标记不改写。完整候选通过前保持 BEi7，不以局部验证代替生产发布依据。真实 iOS／微信、人耳听感、后台恢复与三秒启动目标仍待验证。

## v3 完整运行及横屏坐标前置缺陷

唯一完整运行报告为 `candidate-full/slip-recovery-candidate-p0-1794941542250-report.json`，机器汇总为 `MATRIX-RESULT.json`，SHA-256 `c2bf3c5eddaff14d5f199ecfc0e45955b81fc9e154a6091f57b266e6ecdb8c5a`。375 求签本次完整通过，确认 v3 修正后的该路线有效；原失败继续保留。横屏的 herbPlant／herbNoSel／herbHarvest 为 false，herbWater 为 null：种子 UI 已选 mint，但真实地块仍空，未选种／种植后的 toast 均保留赠草提示，浇水提示没有需浇水的地。原 herbDan 布尔条件虽 true，实际 goods 仍为空、信息为材料不足，不能据此称横屏已完成制茶。

本次三个视口 console 为 0，各两条《空山归》media ERR_ABORTED，共六条仍未闭环；原 sidecar 另有三条 failed，分开保留不去重，HTTP≥400 为 0。采证／清理错误为空，8 份输入、37 个运行时文件、原 dirty 与 HEAD 始末一致、相关进程清空。原报告、图及 68 项清单均在 candidate-full，后续六次 runner 没有运行。再次发生的执行通道中断和容量错误均没有被记成新测试或自动循环重试。

源码追踪及既有 `run_herb_layout.js` 对照发现，P0 `tapWorld` 漏掉相机 viewport 的 x／y 及 canvas CSS／游戏 scale 比例。药圃宽屏故意为左侧栏偏移相机；以 1024×572、stage 1024×542 推算，camera.x 为 156.8，第二地块中心 (73.5,470.5) 的旧点击 x 为 132.8，正确应为 289.6。旧报告缺实际触点与 lastClick，不能把静态推算当作已实测唯一原因。

仅修测试公式为 `rect.left+(camera.x+(x-camera.worldView.x)*camera.zoom)*rect.width/Game.game.scale.width`，y 同理；保留 v3 取消／关闭修复，契约更新为 v4。新确定性测试提取实际 P0 回调：旧公式 1/3，新公式 3/3，覆盖宽屏偏移、CSS 比例和无偏移普通布局等价；独审在内存中恢复旧回调重现同样两项红，不改磁盘。所有原活动断言、点击／睡眠序列和时限均相同，没有修改产品运行时。

下一步只做有界真实 1024 旧／新触点诊断并采集相机、画布、命中元素、lastClick 与实际地块；同一会话旋转至 desktop／375 只验证几何等价，不重跑有效玩法。若等价成立，保留两尺寸前序完整通过，只补跑受影响的 1024 P0，再继续原来未运行的 P1／印章／音乐／Zen；若不等价则扩大到实际受影响尺寸。该合并覆盖会明示来自不同轮次，不称单轮三尺寸全通过。

## 六条媒体中止的本轮只读定位

每视口第一条 PW abort 与第二次 frame-navigated 同毫秒，距第二 Document request 分别 285／221／202 ms；首文档对应媒体没有 CDP failed／finished。每视口第二条 PW abort 与第二文档唯一 CDP failed 同路径，时间差 3／0／0 ms，canceled=true。由于 PW 未保存可与 CDP 共用的请求 ID，前者缺对应终结记录，后者只能称路径／错误／时间唯一吻合，不能写成已证明的跨接口同一性。

第二组三条发生在 day2 地图 fixture 与求签 fixture 之间，分别早于最终关闭边界约 39.509／25.186／28.629 秒，不能统称 runner 清理取消。静态代码确有 pause→removeAttribute('src')→load 的停止路径，以及 pagehide／切曲调用 musicOff，但旧报告没有 pagehide、媒体实例或该调用的实际时间，不能给六条补造因果。保留 strictNetworkClear=false，不以无 console／HTTP 错误代替媒体已解释；后续功能回归如有新中止仍逐条保留，历史六条继续单列。

## 真实横屏触点已验证，375 旋转诊断仍未完成

执行前独审指出原诊断要求 desktop 两点数值相等并不成立：宽屏相机存在偏移，但两点可能仍命中同床。未执行的 revision 1 完整保留；r2 在运行前改为有限几何同效判据：两点均为实际游戏 canvas，经相机逆映射均命中 bed1，正确点接近床中心、测量前后玩法状态不变；delta／pointsEqual 实值保留，不削弱完整 P0 断言。

唯一 r2 执行的 1024 真实触屏对照已成立：旧点未命中，正确点触发未选种提示，真实选择 mint 后正确点成功种植，bed1 为 mint、water=false。desktop 只测几何，所有同效检查 true，deltaX=48、pointsEqual=false。该记录支持修正测试坐标，不是再次完成 desktop P0 或 Dan 玩法。

随后同一 mobile context 从 desktop 旋转至 375，在原 **8000 ms** readiness 检查超时，整体 exit 2，按计划停止其余七项。375 几何未形成记录，不合并其旧结果。原失败图与六张截图、报告、网络和 31 项 SHA 清单在 `coordinate-recovery-r2/`；失败图可见画布布局变化，但报告未采到该时点的完整 scale／camera／inner 尺寸，原因仍待区分产品与仿真路线，不能猜测或据此改产品。

本次 console／pageerror／requestfailed／capture／cleanup 均为 0，strictNetworkClear=true 仅指没有 requestfailed；一条 Kong 音频请求没有 finished 事件仍保留，不称完整媒体传输。测试命名空间清理、自有 context／browser／进程清理通过，9 输入／37 运行时／四原 dirty／HEAD 始末不变。直接 Git blob 与 CRLF checkout 比较为 false 的原记录也保留；另证换行归一后与冻结产品一致，未为此改源码。

因此扩大受影响静态 P0 覆盖：在新的 `coordinate-static-matrix/` 中补跑 fresh 375 和 fresh 1024，两项通过后接续原未运行的六次 runner；八份 JS 与 r2 已审字节相同，不再执行已有效的 1024 诊断或 desktop 玩法。375 旋转失败与历史六条媒体中止继续单列，不以静态测试成功覆盖。该执行计划的 SHA-256 为 `62fc95ed4028d66e3e4ad92dccc4acd4a5950c5c9210f608ba80487edea218b4`。

## 静态补测：两尺寸 P0 和两尺寸 P1 通过，1024 撞钟仍阻断

| 本轮独立执行 | 实际结果 | 原始 requestfailed |
| --- | --- | ---: |
| fresh375 P0 v4 | exit 0，原功能断言全满足，真实 tea_mint=1 | 2 |
| fresh1024 P0 v4 | exit 0，原功能断言全满足，真实 tea_mint=1 | 2 |
| desktop P1 lazy-assets-v2 | exit 0，新契约通过 | 6 |
| 375 P1 lazy-assets-v2 | exit 0，新契约通过 | 5 |
| 1024 P1 lazy-assets-v2 | exit 2，regression-bell 超时 | 6 |
| stamp／music／Zen | 原矩阵按失败规则未启动 | — |

五次执行的原始 media／audio ERR_ABORTED 共 21 条全部保留，不标为预期；strictNetworkClear 均 false，capture／cleanup 错误均为空。8 输入／plan／37 运行时／四原 dirty／HEAD 始末一致，任务进程清空。root 更新报告引起的 statusMatch=false 原快照保留并单列文档基线，不回退或混入保护源码。原矩阵 142 项产物清单 SHA-256 为 `d3d581d956928ba71584ec48f7f2c76848cf5e9a55c6738d06606b8bed789488`，报告位于 coordinate-static-matrix。

1024 的 bell 首次调用原预算 10000 ms，deadline 观测 10012.7 ms；未 create、mg=null、没有活动面板。唯一 `bg_bell` 位于 Loader inflight、state11；原 CDP requestId 为 `17516.530`，wall `1794944988989`，只有 request／request-connect-timing，没有 response／data／finished。截图仍在山门外并显示正在准备。该请求到失败边界约 10.286 秒，证据只能定位响应前的未完成请求阶段，无法区分浏览器排队、连接传输或服务侧等待，不据此修改游戏或音频。

随后只做一次独立 Node 完整 GET：同一候选 `/assets/bg_bell.png` 在 762.1 ms 收到 200 响应头、922.1 ms 完整读取，38312 字节及 SHA-256 `d76bba18dca8b7d8de4fe46317247a5345caf865facd479fdf51e30a3388d551` 与源码相等。它是不同客户端与新时点，不是原 P1 重跑，也不能证明旧浏览器超时原因已解决。回执为 QA 根 `production-request-timeout-bell-node-control-20261118.json`。

root 在核对失败与上述只读控制后，将原来未运行的印章／音乐／Zen 分离为 `independent-remaining/` 的新补充批次，仍使用已审同字节脚本、原时限及断言、原三尺寸，各一次；有新关键失败仍停止。该补充覆盖无论结果如何均不把原 P1 改为通过，完整候选和生产发布仍受 1024 撞钟失败阻断。新的计划 SHA-256 为 `b51d29c0d85e1cc42ad3f332e427acdacf5386efbac52e369a17448cd566b835`。

## 独立剩余三项均完成，整体仍未通过

印章、音乐和独立禅堂入口各按原默认三尺寸各执行一次，均 exit 0、report.ok=true，原始 JSON／图／网络与 78 项清单位于 `independent-remaining/`，manifest SHA-256 为 `c1d689540af7aa7d71ebf5d76090a704e156d8ae14b5ec6146fb04f740a543cc`。6 输入／plan／37 运行时／四原 dirty／HEAD 前后相同、任务进程清空，9 份 sidecar 均完成、采证及清理错误为空。

| 范围 | 1280×800 | 375×667 | 1024×572 |
| --- | --- | --- | --- |
| P0 新前置契约 | 前序 v3 完整功能通过；本轮仅 Herb 有限几何同效，未重跑玩法 | 本轮 fresh v4 完整通过，tea_mint=1 | 本轮 fresh v4 完整通过，tea_mint=1 |
| P1 新入口契约 | 本轮通过 | 本轮通过 | 本轮撞钟 10 秒失败，后续子项未运行 |
| 独立求签印章 | 本轮通过 | 本轮通过 | 本轮通过 |
| 独立音乐功能 | 本轮通过 | 本轮通过 | 本轮通过 |
| 独立禅堂入口 | 566.1 ms | 496.7 ms | 495.1 ms |

音乐只有 controlled seek loop，未设置 NATURAL_LOOP；新媒体 ERR_ABORTED 为 1／3／1，共 5 条仍未解释，三尺寸 strictNetworkClear=false。印章和禅堂的侧录没有 failed；禅堂截图三个房间／坐垫可见，但 375 和横屏仍显示唱诵加载中。本契约只证明本次 create／active／当前面板在原 10 秒内就绪，不证明异步唱诵已完成或实际可听。真机／听感、后台恢复与三秒启动目标不因上述结果关闭。

## 新旋转观察被自动审批阻断，未执行

为定位原 375 旋转超时，另准备了仅增加白名单事件、尺度和原谓词失败项的观察包。初审指出采集错误可能假通过、提前采集改变短路语义和缺实际侧栏 CSS 三项问题；新 `resize-observation-r2` 经 Node VM 反例和独立复审修正，最终脚本 SHA-256 为 `46d51c4cf2156957b840305fae6687b9d887c606eaf02645295771082f6681f8`。原谓词、输入和 8000 ms 不变，观测完整性与功能结果分开；静态放行不等于运行通过。

唯一一次启动尝试在 exec_command CreateProcess 阶段被自动审批拒绝。被拒动作是隐藏 Start-Process 启动已审 Node 脚本、重定向日志并写 launch／exit 元数据，理由仅为 **blocked by policy**，没有更细说明。成功启动 runner=0、browser execution=0；没有重试或更换执行方式绕过。没有 report／network／新截图，functionalOk=null、observationIntegrityOk=null、observationValid=false，状态为 **NOT_RUN_BLOCKED**，不是一次新功能失败。

回执 `resize-observation-r2/EXECUTION-BLOCKED.json`、始末保护与进程清理证据均保留；该目录全文件清单 SHA-256 为 `b9f047084c5193798b4b87af18a7cd44d6a150bb2c416e3f3c3c35d399ea1e82`。输入、37 运行时、四原 dirty、manifest、HEAD 均未变，任务进程为 0。原旋转超时仍 unknown，没有把静态 375 通过或准备好的采样脚本写成旋转通过。

## 交接结论

两处确定的测试前置问题已实施并验证，代码检查点 `8360434f655556f65aeadd2305ceaa9bb0872ab1` 已推 wip-1112；没有猜改游戏或音乐。独立补充检查已实际执行完毕，整体 completeMatrix=false／deploymentReady=false。当前仍有：1024 P1 撞钟响应前请求未完成且根因未知；375 旋转观察未完成、进一步采样启动被自动审批阻断；各轮原始媒体中止未闭环，以及上述真机／听感等旧缺口。

正式站继续 BEi7，没有再次 promote FXK、重新部署或合并 main。新差量将仅归档本轮私有证据和必要快照，旧 609 份不重复上传。自动审批拒绝和未运行状态必须随交接保留，不能用新入口通过、文件 GET 成功或本地红绿替代完整交付。

## 私有归档回执

北京时间 04:15，本轮白名单内 **405 份证据，含 181 张 PNG** 已完成独立本地核验并上传原私有交接目录；不代表全部工作区。选定证据原字节共 48,420,421，三 ZIP 共 39,004,713 字节。ZIP CRC、唯一安全完整条目集、分卷／总索引、逐项大小／SHA-256、暂存与核验时实际源字节均一致；与旧 609 条没有同路径＋SHA 的重复项。181 图已逐字节及 SHA 复制至 `shots/slip-map-recovery-20261118/`，Git 忽略。

| 文件 | 字节 | 私有 Drive |
| --- | ---: | --- |
| 分卷 1 | 20,003,845 | [ZIP 1](https://drive.google.com/file/d/1_EeAQs5mNZDaYUWlix7A2Yv4fqDNKJNT/view?usp=drivesdk) |
| 分卷 2 | 18,489,222 | [ZIP 2](https://drive.google.com/file/d/17r_nSTMLoY740js-8-_h1V9-2XU1-XNG/view?usp=drivesdk) |
| 分卷 3 | 511,646 | [ZIP 3](https://drive.google.com/file/d/1l9L1MZupLRbh2owYGJU5b0-TjSQL7RGm/view?usp=drivesdk) |
| 总索引 | 111,410 | [MASTER-INDEX](https://drive.google.com/file/d/1CTI3rF7seL0ZPNpTgNbMLmZ1jZE1I7Bw/view?usp=drivesdk) |
| 本地核验回执 | 2,022 | [LOCAL-VERIFICATION](https://drive.google.com/file/d/1xr6VZhP5huEwv6_YtatSQKHgVaZwkkBX/view?usp=drivesdk) |

五远端均回读大小、原父目录、shared=false、仅 user／owner，总共 39,118,145 字节；远端未核 SHA。本地 MASTER SHA-256 为 `17f123cc8214897e0cf7aa7fa7b495484c14204278d129a84f52316a89b23b8b`。上传回执为 QA 根 `production-request-timeout-slip-upload-receipt-20261118.json`。包内六份仓库快照为本回执加入前版本；少数不在扩展白名单内的 .sha256 文本未打包，允许清单内的 JSON 哈希清单已包含。源音、环境文件、release／浏览器档、真实存档及四原 dirty 不在本包。

04:09 正式别名 API 再核仍为 BEi7、指定 v2 项目／团队、production / READY，GitHub isPrivate=true。归档与文档交接不改变 completeMatrix=false／deploymentReady=false，不增加新的浏览器实验或上线动作。
