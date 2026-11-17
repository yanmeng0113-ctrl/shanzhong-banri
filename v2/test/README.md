# 回归测试

先在仓库根目录运行 `python v2/test/serve.py --port 18940`，再顺序运行以下脚本。这个本地服务器限制在回环地址、增大请求队列并关闭访问日志，以免无人读取的日志阻塞测试；它不是生产服务器。Playwright 按仓库的 `test/node_modules` 查找；也可以通过 `NODE_PATH` 指向已有的 Playwright 安装目录。

```text
node v2/test/run_fix1112.js http://127.0.0.1:18940/
node v2/test/run_fix1112_p1.js http://127.0.0.1:18940/
node v2/test/run_slip_stamp.js http://127.0.0.1:18940/
```

截图和本次运行的 JSON 报告写入仓库根目录 `shots/`。可用 `PREFIX` 环境变量区分批次；每次运行自动附加时间戳，并在开始时打印 `REPORT` 路径。浏览器流程中异常退出会写失败报告；依赖加载等启动错误以终端输出和退出码为准。`v2/test/` 中已有的 JSON 是历史报告，不随运行覆盖；请以本次打印的报告路径和退出码为准。

排查 P0 某个尺寸时可设置 `VIEWPORT=desktop`、`VIEWPORT=short375x667` 或 `VIEWPORT=mobile`。完整验收应不设置该变量，依次覆盖三个尺寸。

P1 默认同样依次覆盖 1280×800、375×667、390×844；只有显式设置 `VIEWPORT=landscape1024x572` 才单独运行 1024×572 模拟触摸横屏。汇总按本次实际选择的全部视口检查，单视口结果不能代表默认三视口验收。

P1 的直接 World 重启是测试场景前置：先通过现有 `Game.waitForAssets(mapAssets(map))` 准备目标地图，再使用原测试出生点。`ready` 事件可能早于新 hero，仅记录其时点；最终仍须同时确认新 hero、场景 active 和背景绑定真实地图纹理。每次只准备该地图资源，不预载活动或鱼纹理。报告的 `mapFixtures` 单列地图资源等待（25 秒预算）与原场景准备等待（15 秒或 12 秒），不混入活动时间；Fishing 的原 10 秒预算从首次 `Game.startMinigame('fishing')` 调用前立即起算，包含活动按需资源等待。

`contractVersion=p1-lazy-assets-v2` 明确迁移了 reg 的活动入口就绪契约。原 `sleep(800)` 保留，`legacy800ms` 记录实际 elapsed、mg、title、info，另列 `legacy800msReady` 与原 reg 断言结果；这些仅是**本次迁移序列**中的旧时点 probe。新增等待会改变后续缓存/时序，不能把 probe 当作重新执行历史旧 P1，也不能覆盖前版已冻结的失败报告。

reg 新功能契约从首次 `Game.startMinigame(id)` 调用起计 10 秒，包含原 800ms probe、按需资源和采样开销，递归调用不重置。一次性包装该 scene 的 `create`，原函数调用完成后记录标记并恢复原函数；还须确认 scene active、Game.mg、当前实例、可见活动面板和正确标题/信息。此就绪仅验证活动入口，不代表异步唱诵/文本内容已完成加载。Z8 zen 使用同样的本次 create/当前面板条件，保留首次调用起的原 10 秒预算及无“占位”断言，移除恒真标题条件与吞错；未真进入或超时即停止，随后不退出或启动其他活动。其他原 10/12 秒等待、种子与操作不变。

报告和终端同时显著输出新功能 `ok`、本次 `legacyTimingOk`、`legacyOriginalAssertionOk` 和 `priorOriginalP1Ok=false`；JSON 报告另保留历史失败引用。新功能通过不能称为“原 P1 全通过”。`activityAttempts` 和按文档分组的 `activityTimeline` 保存 create/就绪、wait/cancel/filecomplete 时序，供区分本次加载和后续操作，不为历史失败补造原因。

P1 保留原 Chromium autoplay 放宽参数，只用于功能回归，不验证首次点击限制、真实手机音频或听感。失败时立即停止后续视口，报告保留已有结果、当前阶段/视口、console、`requestfailed`、当刻场景/纹理/加载状态和截图，并在 `finally` 关闭浏览器。功能通过不代表没有网络失败，应另读 `requestfailed` 与 `strictNetworkClear`。这项地图 fixture 修复不能证明历史 10 秒超时的具体原因。
