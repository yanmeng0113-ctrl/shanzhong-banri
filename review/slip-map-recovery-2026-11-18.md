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
