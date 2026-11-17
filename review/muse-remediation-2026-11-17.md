# 线上超时、媒体切换与启动性能：实修记录

## 本轮结果

已找到并修复可稳定复现的产品缺陷：取消慢场景准备后，快场景被资源门的串行批次／整批完成屏障阻塞。固定产品 `0a567ca24c93d5b31201e6e170f2b24f2ac2f003` 已推送 wip-1112，运行时仅改 `asset-gate.js`。它曾于北京时间 17:55 发布，但正式 P1 手机钓鱼等待失败后已于 **18:20 回滚至 BEi7／a1d**。后续 QA 地图前置与禅堂假通过检查修正后，新契约首跑又于 **19:21 在 desktop 禅堂原 10 秒内未就绪而失败**；七项素材尚在 Loader inflight，具体未完成原因未知。候选未恢复生产、不能称完整验收通过。三秒启动目标没有达到；原两次 P0／一次 home 音乐失败因缺少当刻数据，未被回溯解释或抹去。本轮按下文新证据区分修复、未复现和不能确认的部分。

## 目标、基线与边界

继续执行老板已授权的实际修复；不是以交接记录替代解决问题。开发基线为 `53e5dae8b409d9bed77c220d376ea446b7b7cbce`，分支 `wip-1112`；生产产品为 `a1d2ce6`，部署 `dpl_BEi7K6BuLUYHc2qbLQQrS4G26ZS6`，北京时间 17:00 正式别名、指定 v2 项目／团队及 production / READY 回读一致。main 仍为 `44e4e76`。

四份既有 dirty 文件逐字节保护，基线登记于私有 QA `D:/CodexData/shanzhong-private-tests/muse-remediation-20261117/baseline-integrity.json`。不读凭据，不重试被拒的环境文件清理，不引入 Blob 候选，不改变素材字节、真实存档、安全权限或费用。唯一浏览器 owner 串行使用隔离测试档；原失败保留。

## 执行计划与当前证据

本轮使用 writing-plans／executing-plans 的检查点组织实现；已获执行授权，不再为常规可逆操作重复请求确认。实现遵循先复现、再红测、最小修复和独立审查。

| 项目 | 已知证据与假设 | 计划与验证门槛 |
| --- | --- | --- |
| 木鱼准备 10 秒超时 | 原单次失败缺少资源门逐阶段快照，真实入口图像仅约 36 KB，曾数秒才收到响应头；不能归因图片过大 | 捕获主文档、资源请求、Loader 事件、取消／valid、活动实际创建；不靠延长超时通过 |
| 次日导航 25 秒超时 | 失败在等待 DOMContentLoaded，未进入 boot；生产内联应用脚本，只外链 Phaser，不能把源码 34 script 标签当生产 34 HTTP | 精确记录导航 request／headers／body／DCL／boot，区分网络与应用阶段，旧错误原样保留 |
| 资源门跨意图阻塞 | 已有稳定内存红测：A 运行时 B 不进 Loader；B 已缓存仍等整批 complete。取消只清意图而后台批次仍占用 | 真实 Phaser、慢 A 请求已发起后实际取消并请求快 B；B 必须在 A 未释放时进入。成立才最小修 gate 的活跃追加和逐 key 完成 |
| 音乐返回家园超时及媒体中止 | 原 45 秒失败无失败当刻 audioState；旧 5＋2 条中止未逐条归因。新受控切换又成功，不能解释旧失败 | 新样本捕获音频操作顺序、Promise、20 秒计时与失败瞬间状态，将取消逐条关联；有真实故障红测才改音乐，不改既有契约来制造修复 |
| 冷／热启动慢 | 已完成同条件三组冷／热：默认 autoplay、1280×800、4 Mbps／150 ms；6 次均 116 请求完成。需要拆网络、解析执行、Boot、输入、World 和位移 | 保留原指标与波动，分析真实 trace；单独测自动化点击／按键等待，不能换统计口径声称提速；任何候选需同服务／缓存／仪表多次对照 |

## 资源门修复文件责任与步骤

生产变更限于 `v2/js/asset-gate.js`，单测以 `v2/test/test_asset_gate.js` 为主；不改变 main 的资源意图取消和最终有效性判断。

- [x] 读取真实 Phaser 3.90 Loader 契约，确认活跃 Loader 支持追加、filecomplete 发生在纹理缓存之后；识别同步 fallback 与解码失败兜底边界。
- [x] 用真实事件顺序的可控 fake 写失败用例；原 gate 已稳定产生 7 个预期失败，其余 12 项通过，相关既有 intent／map 32 项通过。红测在私有 `gate/unit-red.log` 与 `red-evidence.json`。
- [x] 真实浏览器慢 A → 取消 → 快 B 的红测，保留 A 未释放时 B 是否发请求／缓存／进入的时点。
- [x] 通过后最小实现：活跃追加、按 key filecomplete 成功结算；loaderror 内同步 PNG fallback；complete 兜底无 loaderror 的解码失败；同 key 合并、签名冲突、缓存、重试及 shutdown 迟到隔离不退化。
- [x] 运行 `node --test v2/test/test_asset_gate.js v2/test/test_loading_intent.js v2/test/test_map_loading.js`，独立审查后同条件真实浏览器绿测与三尺寸回归。

## 性能与发布检查点

- [x] 固定当前代码和生产部署，先测三组冷／热基线，保存 CDP／主线程 trace／longtasks；不把发布包体视作实际下载量。
- [ ] 分析实际瓶颈；没有测量依据不改变启动资源、缓存、引擎配置或交互。
- [ ] 候选与基线同条件重复测量，分别报告网络等待、首交互、自动化操作、可移动和波动，三秒未达则明确保留。
- [ ] 相关单元、构建、三尺寸实际操作、旧 P0／P1／印章及音乐切换／静音恢复均通过后，固定提交导出并校验完整发布字节。
- [ ] 仅向原 v2 项目发布，核正式别名、匿名内容与线上回归；关键门槛未通过则不覆盖现有生产。
- [ ] 更新本报告、PROGRESS、原 Notion 与私有证据；不合 main、不改分享权限、不发外部邮件。

所有状态在实际结果产生后更新。真实 iOS／微信、人工听感和后台行为不以桌面自动化替代。

## 已复现的产品缺陷与修复

真实 Phaser 旧 gate 红测：慢 A 为 `bg_hall`，拦截本测试 context 响应 5 秒；真实界面触发 A 后取消，明确披露 scene.restart 到钟亭邻近位置，再真实地图选择 B。B 在 wall `1794906946130` 已进入资源门，但 HTTP 请求直到 A 的 filecomplete `1794906947786` 才发出，B 到 `1794906948135` 可用；目标“B 不等未完成的 A”失败。首轮自然步行导致 A/B 未重叠的实验独立标为 inconclusive，没有当作红测。

候选仅修改 `asset-gate.js` 及测试。相同 5 秒 A 延迟／取消／邻近前置／B 实际点击的绿测中，B gate 为 `1794907132203`，HTTP `1794907132266`、可用 `1794907132690`，均早于 A 释放 `1794907132773` 与 filecomplete `1794907132996`。A 最终仍缓存，当前仍在 bell 且无等待，取消的旧 A 不复活。红／绿是各一次受控功能样本，不比较启动性能或回溯归因原木鱼 10 秒超时。

Node 红测 19 项中 7 项按预期失败，最小补丁后 gate／intent／map 相关 51/51 通过；独立 reviewer 另跑 gate 19/19 并审实现通过。fake 已校准为真实 `list → UPDATE/tick → inflight`，没有假设 active add 同步发出网络请求。浏览器红／绿与代码审查均已留档。

## 原失败的新采证

一次原旧 P0 桌面带 CDP 边界重测：相同 10 秒木鱼等待在约 1209 ms 通过；次日相同 25 秒导航在约 10286 ms 完成。本次无 console/pageerror，但记录一条《空山归》媒体中止。这次成功不能说明原失败的原因已查明，也不等于本轮旧 P0 三尺寸已完成。

一次新音乐采样 court／dao／home 分别约 1.68／7.75／15.25 秒进入 playing，未复现旧 45 秒失败；大悲咒／空山归各一条媒体中止。新采样按 URL、播放器、序号和 CDP 时钟转换，分别在 pause→清 src→load 后约 156／99 ms 出现唯一对应失败，形成本次主动清理的强时序关联；不把它升级为历史 7 条的回溯因果或网络全清。旧 home 失败没有当刻 audioState，无法从缺失记录恢复精确原因；现有稳定证据不足以支持更改音乐失败缓存、20 秒契约或播放器清理，因此不作猜测性音乐补丁。

## 启动拆分与受控假设

正式站同条件三组冷／热（6 次）原始观察：冷 boot／实际位移为 5692／9764、3632／6869、5549／8656 ms；热为 1140／3347、2098／4330、1592／3885 ms。每次均 116 请求完成，无未完成；trace／longtask 仪表有观测扰动，保持原数值及方法，不与旧无 trace 单次结果作净提升归因。

Navigation Timing 显示三次冷连接约 566–2337 ms，HTML 首响应到完整接收约 782–1031 ms，Phaser 响应体约 826–2860 ms；外部库在 HTML 接收中已发出请求，未等所有 HTML 收齐。生产应用脚本已内联，外部 script 实际只有 Phaser，不能用源码标签数量解释生产请求数。完整原始值在 `browser/critical-path-summary.json`，不同阶段有重叠，不能直接相加成总耗时。

独立一次输入诊断中，World 已建立但引导 trip 阻挡，约 1932 ms 后通过真实关闭操作解除；首次 ArrowUp 约 320 ms 内产生位移，没有发生一次一秒的换键等待。六次原基线缺逐次按键日志，不能由这一次推断全部运行；也不能删掉引导、换统计口径便声称产品启动提速。

当前只准备同本地 Brotli／ETag 服务、相同候选 gate 的两臂：唯一差异为 head 的 Phaser preload 提示。128 项文件集合相同，127 非 HTML 文件含 16 音频逐字节相同；提前发现是否有收益需要同仪表交错三组冷／热验证。该服务不是 CDN 条件，绝对耗时不与正式站比较；若没有稳定收益，不将提示写入生产。

两臂 12 样本已完成，均为每臂 3 冷／3 热，顺序 C→P／P→C／C→P；CDP 与 longtask 观察一致，未启用前述生产采样的 CPU trace。每轮 Phaser 恰一请求、116 请求均完成，无失败／未完成。冷库响应为 200、252978 encoded 字节，热为 304、354 字节；P 的 initiator 为 link，C 为 script，符合提示被消费且未造成重复请求。

配对 P−C：冷 boot 差为 −80／−17／+20 ms，中位约 −17，实际位移差 +19／−423／−14 ms；热 boot 差 −39／+20／+6 ms，中位 +6，位移差 −334／+37／+30 ms。方向不一致、效益不足，因此**不采纳 head hint**，生产 index 未改；不推断统计显著性，也不将本地 2.9 秒 boot 叫作正式站三秒达标。全部原始数据与首键／缓存／网络事件在 `browser/ab/performance.json`。

独立一次带透明 Proxy／方法及 complete 监听的控制臂探索：Phaser 赋值约 1213 ms、Game 构造 1245–1304 ms、Boot.preload 方法 1419.9–1431.2 ms、Loader complete 监听 2991.1 ms、Boot.create 2991.1–2992.2 ms。它有观测扰动，只给该次函数／事件边界，不能套用到正式六次或称零扰动。

## 集成状态

最终运行时已冻结为仅 gate 修改：全 Node **561/561**、构建隔离测试 **16/16**，根代理实际运行日志为 `node-final.log`、`build-final.log`；没有因实验而改 index、音乐、源音或缓存策略。三尺寸加载取消／PNG fallback、既有 P0／P1／签章与完整音乐回归正在串行执行；这些关键门槛未通过前保持当前生产不覆盖。

后续本地关键门槛已全部通过：

- `browser/gate-matrix-{desktop,mobile375,landscape}.json`：1280／375／1024 的取消 A 后 B 提前进入、A 最终缓存和旧意图不复活。
- `browser/fallback-*.json`：各注入 map_dao WebP 404 后 PNG 200、贴图存在、地图关闭重开成功；唯一 console 错误为预期注入 404，不混入正常路径零错误统计。
- `browser/legacy/candidate-p0-1794908614009-report.json`、`candidate-p1-1794908775722-p1-report.json`、`candidate-stamp-1794909001362-slip-stamp-report.json`：保持原 1280／375／390 三尺寸及断言，均 exit 0，P0/P1/印章整体通过；旧脚本的 autoplay 放宽仅用于玩法回归。
- `browser/legacy/new-bgm-local-1794909088133-report.json`：默认 autoplay、1280／375／1024 的原音乐功能断言通过，包括共享进度、静音恢复及受控 seek 回绕。每尺寸一条《空山归》媒体 ERR_ABORTED 原样保留，strictNetworkClear=false；不称自然完整周期、人耳或真机通过。

## 固定构建与发布

从产品 `0a567ca` 的 `core.autocrlf=false git archive` 独立构建 128 文件、21,587,186 字节；698 个 Git 输入、完整唯一发布集合、site/dist/base64、逐项 size／SHA1／SHA256、精确 HTML 装配、113 资源引用均核对。运行时差异唯一 gate，index 未变化；27 份源音频与回滚产品 a1d 字节相同，发布 16 份音频，19 非空／9 pending 练习段保留，无 Blob。

严格正例、13 项篡改负例、独立 clean reference 均首跑通过，无初失败。Reviewer 独立严格验证 clean root，并与原 128 行及除 b64 路径外的 manifest 完全比对一致。HTML SHA-256 为 `bb61c554fef69db0c6ac7abf9f304da08943a7b057d82ed34b1ae385984941b3`。

新部署 `dpl_FWdzKuJBHvpzviiHv5n31uDBhhKM`，项目／团队为指定 v2，production / READY；17:55 从正式别名 API 回读指向一致。回滚点保持 `dpl_BEi7K6BuLUYHc2qbLQQrS4G26ZS6`／a1d。link 生成的本机环境文件未读取，也未尝试清理，`.env*` 与 CLI 元文件明确排除部署和备份；未重试上一轮拒绝，不改变权限。

17:56 匿名完整 GET 一次 **20/20**：HTML＋16 发布音频均 200、大小／SHA256 匹配固定产物，三份退役文件均 404。无自动重试或超时放宽；唯一原始报告为 `release-verification/live-readback.20261117T095521028Z.f3c40823-61f0-456d-97c0-a62bfa4cd31b.json`。该次响应成功不改写上一轮两个未完成读取或任何历史媒体失败。

正式站 1280／375／1024 的本批加载行为、相关旧回归及完整音乐正在串行复测。下面的最终线上结果只按实际报告补写，READY 和字节一致不先充作交互通过。

## 正式回归中断与回滚

Terra 浏览器代理在正式测试执行前遭遇模型容量错误；核无本轮 live Node 或结果文件后，明确改由 Sol/high 接续单浏览器，未并行启动。

正式 gate／fallback 三尺寸已通过。P0 执行前发现派生脚本把原 herb 准备 10 秒写成 60 秒，此前审查漏核；未执行版本保存在 `live/script-versions/p0-initial-60000.js`。实际只恢复 herb 10000、新增 map 前置 25000（原 UI 默认），与固定 archive 来源及 diff 经独立复审；没有将未执行的放宽版计为通过。

`live/live-p0-1794910305493-report.json` 已在原契约下三尺寸 ALL_OK，herb 准备约 95／33／50 ms；console 为 0。每视口 CDP 各一条《空山归》Media ERR_ABORTED／canceled:true 保留，未据此回溯历史故障或宣称网络无失败。

后续 `live/fix-1112-1794910509360-p1-report.json` 首轮在 `run_fix1112_p1.js:96` 等待 `window.__fishing` 10000 ms 超时。最后截图及执行顺序指向第二视口的首项钓鱼，但旧 catch 只写全局 error、没有当刻 viewport／页面／场景状态，此定位仍为推断。不得说全部 P1／签章／音乐通过；后两套尚未启动。原报告／已有桌面截图保留，没有盲重跑或放宽原 10 秒。

18:20 执行 rollback 并从正式别名 API 读回 `dpl_BEi7K6BuLUYHc2qbLQQrS4G26ZS6`、a1d、production / READY、指定项目／团队。候选只保留独立 URL https://yunqi-shanzhong-v2-nezfct4g1-yanmeng0113-1576.vercel.app/ 用于只读隔离诊断。

静态追踪发现原脚本直接 scene.restart 后只等待 mapId／hero，既不保证新 hero，也绕过正常进图的纹理预加载；但 World init/create 同步，现有缺失现场不足以直接认定这就是根因。接下来仅加被动失败截图／状态／网络记录做一次原手机复现与有证据对照，保留原 10 秒。未确认原因或关键回归未通过，不再覆盖当前生产。

## 有现场的受限诊断与测试契约核查

候选独立 URL HTML 已再次匿名核实为 200／398285 字节／固定 `bb61c554…` SHA，未把回滚后的正式 a1d 当成候选。一次候选 phone 原序初钓鱼在 6143 ms 满足原 10 秒，新 hero／World active 均真，六项资源原先缺失、随后真实完成；没有观察到等待被取消。随后预注册最多 3 个独立冷上下文、遇首个失败立即停的有上限采证，脚本 SHA 始末一致，无修改前置、路由或时限；三次分别 8196／6390／7300 ms 成功，console/requestfailed 为空。它们都未复现正式 P1 红，不等于整份 P1 或根因通过，也未继续重复到刷绿。

静态与历史证据另确认了独立 QA 缺陷：旧 P1 首见于 `56c3bb4`，当时 Boot 预载全部地图与鱼素材；现 Boot 只加载 foot 和存档地图。World.create 直接创建背景，Phaser TextureManager 在 key 缺失时返回 `__MISSING`，Image 保存当时纹理对象，World 没有后续替换背景的逻辑。P1 的 direct restart 因此没有保证当前架构所需资源前置。四次采证均显示 startFishing 前 map_court 缺失；它证明前置未受保证，但仍不是原特定超时的唯一原因证明。

在修改 P1 fixture 前，安排一次独立正常 UI 对照：真实地图／带路至 Court→Pond，不预载鱼、不修改产品、不放宽 10 秒；记录地图与行走、World 背景是否占位、资源缓存、第一 startFishing 调用至就绪和五鱼请求时点。只按该对照决定是否修正旧测试前置，不能用它取消原红或直接覆盖当前生产。

### 正常 UI 对照结果与测试修复边界

唯一一次候选手机正常 UI 对照 `p1-phone-ui-control-1794912334775-report.json` 已通过，并由独立 reviewer 只读核对报告和两张截图。首次真实 `startMinigame('fishing')` 入口至观察到 `__fishing` 为 **1637 ms**，保留原 10000 ms 预算，采样开销计入其中。登录就绪快照至地图可见快照为 1.9611 秒；`goGuidedHot` 至 Court World ready 为 23.6055 秒；Pond 点击动作开始至首次 Fishing 调用为 3.2036 秒。这些地图／步行前置分别记录，不计作钓鱼提速。

Court 背景实际绑定 `map_court`、门框前景纹理存在，所记 World Image 无 `__MISSING`。World ready 边界是 Phaser status 4／active false，首次 Fishing 调用时已为 status 5／active true；后续测试不能只等 ready 事件就假定场景已可操作。首次调用时地图已缓存、五张真正鱼纹理均未缓存，鱼请求于调用后约 1–2 ms 才发出，filecomplete 于 +1608–1628 ms；早期 `*_sil.png` 是图鉴剪影，不混同真鱼预载。该观察窗口 console／requestfailed／CDP loadingFailed 为空。

这支持修正旧 P1 的地图资源与新一轮 World 创建前置，但仍不能证明原正式 10 秒超时的具体原因。测试修复限于仅地图资源准备、新 hero／active／真实背景检查及保全失败现场；不预载活动素材、不放宽原活动时限、不改运行时。北京时间 18:53 正式别名仍回读为 BEi7／a1d、指定 v2 项目和团队、production / READY；完整候选 P1 及后续签章／音乐门槛尚未完成，生产继续保持回滚版本。

### 地图 fixture 完整候选首跑：仍为失败

地图 fixture 补丁源码 SHA-256 `41955274946d86e624255f9fab3963fa7b8439fd76f3b15584d52bed97c98100` 经独立 code-reviewer 核对实际 API 契约、精确 diff 与语法后，只执行一次默认完整候选 P1。原始报告 `browser/p1-corrected/candidate-map-fixture-1794913077057-1794913303363-p1-report.json` 在 desktop 最终汇总断言失败，退出 2；**未进入 375／390、未重试**。源码始末 SHA 相同、cleanupErrors 为空，浏览器和本轮 Node 均已关闭。27 份原报告／终端／截图／元数据已冻结只读。

fish／herb／dao／starDay／starNight 的原功能 flags 为 true，Fishing 为 **8309.2 ms**，满足原 10 秒；地图准备 1519.3 ms 和重建最终 barrier 362.2 ms 单列。`reg.okFlag=false`，其中 bell／taiji 的 `Game.mg` 在原固定 800 ms 后采样为 null；两张截图均为 World 与“正在准备场景，请稍等片刻”。最终失败时素材已缓存、Loader 为空，但没有这两项当刻逐请求／取消时序，不能判定何时完成或是否被后续步骤取消，不能直接将原失败归因于网络或产品缺陷。console 为空，8 条 ERR_ABORTED（7 media、1 唱诵 manifest fetch）原样保留，strictNetworkClear=false。

静态历史另证实旧 Boot 曾预载 bell／zen／taiji 的活动素材；现 `startMinigame` 在冷资源时先异步 `waitForAssets`，成功且意图有效后才设 mg、运行场景。固定 800 ms 取样没有等待这个契约；后续地图 fixture 再次调用全局 wait 时存在取消旧等待的可能性，但本轮没有证实其实际发生。另有确定假通过风险：Z8 禅堂等待中的 `getElementById('mgTitle')` 永远存在，catch 会吞错，原 flag 只检查没有“占位”；本次禅堂内容仍是旧木鱼却 flag=true，不能采用该 flag 声称禅堂通过。

后续 QA 修复将明确迁移活动就绪契约：保留原 800 ms 状态与旧断言结果，另以首次调用至本次 create 完成／scene active／当前活动正确作有界功能检查，新增预算必须明示，不能把它称为原 800 ms 通过；Z8 保留原首次调用 10 秒，去掉恒真等待和吞错。该项仅修改测试，不改变产品、源素材或生产；原正式 Fishing 超时仍 unknown。

### 按需活动测试契约迁移（已实施，本次实跑失败）

第二版 QA 源码 SHA-256 `d5e692c5206c7a01c8ec246d70880421cef2311bc2569ff6d22fa6a82aea65f3`，`contractVersion=p1-lazy-assets-v2`。改动仅在 P1 脚本及测试 README：地图 fixture、失败保全沿用上版；新增单次 `create` 包装，在原 create 返回后登记本次完成并恢复原函数，联合当前实例、active、Game.mg、当前入口标题和可见信息判断就绪。入口面板就绪不证明异步经文、唱诵或文本已经载入。

| 检查 | 迁移后的真实含义 | 保留的限制 |
| --- | --- | --- |
| Z8 禅堂 | 去掉常驻 mgTitle 的恒真 OR 与吞错；从首次调用起 10 秒内本次活动真正进入 | 仍保留原无“占位”断言；不是唱诵完整加载或听感验收 |
| 五项 openMg | 新增首次调用起 10 秒的按需入口功能预算，不预载活动素材 | 这是**新增测试预算**，不称原固定 800 ms 已通过 |
| 800 ms 探针 | 保留本次迁移序列中的实际 elapsed、mg、标题、信息及旧 reg 断言，单列 legacyTimingOk／legacyOriginalAssertionOk | 新增等待改变后续缓存与时序，不能据此重算历史原 P1 |
| 总结果 | 新 ok 仅表示新的按需功能契约，并显著保留 priorOriginalP1Ok=false 与历史失败引用 | 不抹去 19:03 原完整失败或更早正式 Fishing 超时，不称原 P1 全通过 |

新增少量 wait／cancel／start 和 filecomplete 被动时间线，异常仍立即停止并保存现场、finally 关浏览器。Fishing、种药、观星等其他已有 10／12 秒等待及原种子、出生点、操作保留。语法与 diff 检查、独立 code-reviewer 复审通过；README 一处 LOW 已收窄为“历史失败引用只在 JSON，终端保留历史 false 状态”，JS 哈希不变。一次新契约实跑的失败如下；生产继续保持 BEi7／a1d。

### 新契约首跑：禅堂原 10 秒真实未进入

`browser/p1-lazy-v2/candidate-lazy-v2-1794914214351-1794914422021-p1-report.json` 于北京时间 19:21 在 desktop Z8-zen 失败、退出 2，按首次失败停止；无完整通过视口，**没有执行 reg 800 ms probe、375／390、横屏或后续签章／音乐**，未重试。19 份原报告／终端／截图／元数据共 2,500,814 字节已冻结只读，执行前后源码均为上述 D5 SHA，cleanupErrors 为空，浏览器及本轮测试 Node 已关闭。

首次 Zen 调用后 10034.4 ms 的 deadline 样本为 createCompleted=false、scene inactive、当前实例不匹配、面板不可见、Game.mg=null；约 10205 ms 的失败现场仍相同。World east active，assetWait.cancelled=false；七项素材（bg_zen、sit_src、sit_mask、四套 sit look）均在 Loader inflight（state 11），progress=0，首次调用后的时间线没有这些 filecomplete，也没有活跃 wait 被取消事件，只有开始准备时 cancel active=false。该证据支持“本次未进入，资源尚未完成”，不能证明网络、解码或其它具体根因；没有为此猜测修改产品或延长 10 秒。

desktop Fishing 5987.2 ms，fish／herb／dao／starDay／starNight 原专项 flags 为 true；Z8 不再采用旧木鱼标题假通过，reg 尚未到，legacyTimingOk／legacyOriginalAssertionOk 均 null，priorOriginalP1Ok=false 与历史引用保留。console 为空，三条空山归媒体 ERR_ABORTED 保留。功能、网络、性能和历史根因分别报告，不能用部分通过或修好的测试去宣称游戏交付完成。

Claude 指出的音频文档本身已在 beefafd 修复并存在远端；本轮再次核对 README 与远端 blob 相同，五份现用录音及三首成功原件的 SHA-256 均与记录匹配，证据为 QA 根目录 readme-audit.json 与 readme-originals-audit.json。本轮没有改源音频、生成素材或改变授权／分享状态。

### 本轮停止点与收尾

独立 code-reviewer 最后复核了新契约原 JSON／终端／元数据／失败截图，未发现证据矛盾或归因越界；结论为测试真实判红、完整 P1 未过，不支持恢复生产。QA 改动已提交为 `09557c1`，不包含运行时或源音变更；与最终文档一并推送 wip-1112。北京时间 **19:27** 正式别名再次回读为 BEi7／a1d、指定 v2 项目和团队、production / READY，未再次部署或 promote。

QA 的 **288 张截图**已逐文件 SHA-256 核对复制至 `shots/muse-remediation-20261117/`，不进入 Git。所有本轮浏览器已关闭；自建源服务／性能服务按前述回执关闭，既有 18961 未动。四份原 dirty SHA 仍与基线一致、不暂存；没有读取环境文件或重试被拒清理。私有备份与 Notion 的实际写入回执随后追加，包内文档按回执前快照说明，不能把准备上传写成上传完成。

### 私有归档与 Notion 实际回执

本轮 **414 份证据，含 288 张截图**，分六个 ZIP，共 **51,976,011 字节**；MASTER-INDEX 为 **94,861 字节**。打包完成后，以标准 Python zipfile 独立验证 CRC、唯一完整条目集、分包大小与 SHA-256、逐条目大小与 SHA-256、复制快照及冻结源字节，全通过。验证输出在 QA 根目录 evidence-verification.json。没有因后来测试失败而丢弃先前成功、原始失败或脚本版本。

七个文件已顺序上传至原交接目录，逐个回读文件名、大小、父目录、shared=false、唯一 owner 权限；未改变分享。本次未核远端 SHA，不将本地哈希校验写成远端哈希已核。实际回执在 QA 根目录 drive-receipt.json：

| 文件 | 字节数 | 私有文件 |
| --- | ---: | --- |
| muse-remediation-20261117-part-01.zip | 4,444,884 | [Drive](https://drive.google.com/file/d/1zYHgcW-yWD9ACaucttoEdoz8KALiwkhe/view?usp=drivesdk) |
| muse-remediation-20261117-part-02.zip | 2,110,428 | [Drive](https://drive.google.com/file/d/15T1E4osDTzFliqxbJ0rTEKxz3hz3HXZA/view?usp=drivesdk) |
| muse-remediation-20261117-part-03.zip | 8,581,199 | [Drive](https://drive.google.com/file/d/1221CyfVOltPNz9EnreEXTZzC9GfO5Y2j/view?usp=drivesdk) |
| muse-remediation-20261117-part-04.zip | 21,836,581 | [Drive](https://drive.google.com/file/d/1MwCGlFncJ25EMmq2a_NICWUysjnFcUj8/view?usp=drivesdk) |
| muse-remediation-20261117-part-05.zip | 13,828,568 | [Drive](https://drive.google.com/file/d/1WC4g5mUKv99Wunz_36KXwD5nUZVCXIdL/view?usp=drivesdk) |
| muse-remediation-20261117-part-06.zip | 1,174,351 | [Drive](https://drive.google.com/file/d/1t3oZwGcXQiI3ZGq5LScrQE_oJFwrtlkM/view?usp=drivesdk) |
| muse-remediation-20261117-MASTER-INDEX.json | 94,861 | [Drive](https://drive.google.com/file/d/1ICwl6vCOMW_YiN7CnjO_OLyioabfcyxo/view?usp=drivesdk) |

包内仅包含按白名单选取的 QA 证据与三份仓库文档快照，排除源音、release／clean-reference、环境文件、浏览器档及真实存档；文档是本节备份回执追加前快照。该快照时点不表示最终 Notion／push 未执行。

北京时间 **19:38**，已在[原 Notion 交接页](https://www.notion.so/41605e0e0c4681f9a746ef1e13cb01e1)顶部插入本批部署／回滚、QA 修复及两次失败、私有归档和剩余门槛，保留全部历史；写入返回成功且无 warnings，已调用该页展示面板工具。QA 源码 `09557c1f5b62d2fc80521c6b26863fb178825116` 已推 wip 并以 ls-remote 回读一致，main 仍 44e；本提交只收尾最终文档，不再部署运行时。

当前仍未完成的产品工作是：定位 Zen 七项资源未完成的真实请求／加载阶段、解释可复现的新故障并最小修复，随后重新取得完整关键回归；更早正式 Fishing／音乐失败不可因缺失旧现场而补造原因。三秒性能、真实 iOS／微信、人工听感及后台恢复仍待验。本轮文档／QA 的完成不能替代这些产品门槛。

## 继续禅堂实际修复：网络与 Loader 分层取证

按原授权继续实际修复，f7c1ed3 的归档是上一检查点，不作为本任务完成。20:04 重新核对 vendored Phaser：state 11 为 FILE_LOADING，七项 inflight／空 list 不支持“尚未分配并发槽”的直接解释；progress=0 不等于 HTTP 零字节。对七精确候选 URL 及东院前景各一次独立 Node GET，全为 200 且完整字节／SHA 与源码一致，约 1.0–1.9 秒；七张合计 53,757 字节，只证明当前文件可访问。结果在 QA 根目录 zen-http-readback-1794916389817.json。

另确认条件性恢复缺陷：普通 XHR 单文件 timeout 默认为 0，原生 error／timeout 默认重试 2 次；UI 取消只清意图、不终止共享 pending，因此永久不返回时同 key 重入仍等待原请求。architect 核定 image 的第三参数、spritesheet 的第四参数才是单文件 xhrSettings，不能仅设置 Loader 全局 timeout；ImageFile 未转发 maxRetries 对象字段。尚未据此选择生产 deadline 或修改产品，既有 8.309 秒成功样本仍受保护；这一风险不等于旧七请求的网络根因。

唯一 browser owner 以冻结 D5 构建被动诊断；revision01 在运行前审查发现 File／XHR 身份关联不足、失败主报告未先于尾窗落盘，故从未执行且保留原字节。revision02 修正两项后获独立审查，runner SHA a3c6e072017f19ecfe9bd6fea26939ac82a4f7bab16b8e6aa060259a61ae8850，未加 route／额外 fetch／活动预载／超时或渲染器改写。

20:25 唯一运行在 **Z5-fishing 原 10 秒先决步骤失败**，按约定停止，未到 Zen。五鱼仍 FILE_LOADING／progress0，World court active、等待未取消；没有采到七个 Zen 请求，不能解释其旧失败。自然 map_court.webp control 为 200／loadingFinished／81,005 encoded bytes。Boot active5、未 sleep/pause，update 209 次、最大 0.1ms，heartbeat 最大间隔 537.2ms。Fishing 窗口有 170 个 longtask、重叠约 9861.9ms，最大 62ms；Zen D5 sample／observer 调用均 0。它说明本次主线程繁忙，但缺鱼请求网络阶段，尚不构成因果归因。probeErrorCount=0、captureErrors=[]、console／requestfailed 为空；原 deadline JSON 先落盘，无 Zen 5 秒尾窗，源码始末 SHA 相同、清理无错，13 文件只读冻结于 browser/zen-lifecycle/revision-02/。

现转向一次有目的的禅堂隔离对照：新鲜测试档，真实地图带路到 East，再真实 Zen 入口，单列 UI 行走前置，保留首次调用 10 秒；同时采七请求／XHR／File 身份与 JS CPU profile、实际 renderer 信息。该路径隔离 Fishing／多次页面导航前置，不当作原 P1 复跑或冲销原红。已有 g1-cold-trace 的结构审计未见 Profile／ProfileChunk，仅为旧生产 Trace；不同线程 Commit／GPU 聚合时长不能相加归因，记录在 zen-earlier-trace-audit.json。新实验仍先静态审查、后唯一运行，不循环刷绿；生产保持 BEi7／a1d，暂无运行时修改。

### 隔离入口与永久挂起恢复：实测红绿

隔离正常 UI 样本已完成：首次 Zen 调用后 923.8 ms 就绪，七请求均为 200，body 在 +239.6–527 ms 完成，本次 create 为 +915.5 ms。观察窗口 console／requestfailed／probe／cleanup 错误为空。实际 renderer 是 WebGL SwiftShader；CPU 采样上限为 15 秒，前置步行用了 17.874 秒，未覆盖 Zen 窗口，因此不能拿该 profile 解释加载。该成功不冲销之前自然 Zen／Fishing 超时，其具体网络原因仍未确定。原报告保存在 `browser/zen-lifecycle/isolated-ui/revision-02/`。

随后通过独立回环 HTTP 服务器复现恢复缺陷：首次目标 PNG GET 不返回 headers、不结束；取消 UI 等待并重新选择同 key，不替换 XHR 或伪造 Loader 事件。旧 gate 的 baseline 在首次调用后 35.13 秒仍只有 GET 1，两个 ensure 都 pending、没有 Zen create；其 XHR timeout 为 0。报告 `browser/zen-recovery-control/native-control-baseline-hang-1794922204373-report.json` 正确判红，退出 1。

生产补丁仅在 `v2/js/asset-gate.js` 设置单文件 XHR `timeout=30000`，并在同步构造 File 时临时置 `loader.maxRetries=0`，finally 恢复；image 第三参数、spritesheet 第四参数按真实 Phaser 3.90 契约传入。不提前清 pending，不用 Promise.race，不因 UI 取消终止共享请求，也不手改 Loader 集合。30 秒只限制 XHR 网络阶段，不覆盖排队、HTMLImageElement 地图加载或解码；它是失败恢复策略，**没有改变首次活动入口的 10 秒验收**。

同条件 patch 样本在 +30113.0 ms 收到一次原生 timeout，+30113.2 ms loaderror，两个共享 ensure 在 +30113.3 ms 同时 false；恢复服务并真实重新选择后，出现 GET 2、新 File／XHR，随后约 612.6 ms 就绪、仅 create 一次。Loader.maxRetries 已恢复 2。该报告保留首次入口 10 秒失败及一条受控请求 ERR_ABORTED；它证明本条件下终止、结算和重新请求成功，不凭旧 File 的 state 字段宣称对象已销毁。报告为 `native-control-patch-hang-1794922588811-report.json`。

另外两项各执行一次且串行：`native-control-patch-slow8500-1794922987060-report.json` 的真实服务器延迟为 8516 ms，首次调用至 ready 为 9001.9 ms，原 10 秒成立，只有 GET 1／create 1、无 timeout；`native-control-patch-independent-1794923160118-report.json` 的 B 在调用后 467.7 ms 可用，比慢 A filecomplete 早 3698.5 ms，A 当时仍 pending、后来缓存但没有复活旧意图或夺回 Bell。两项 console／requestfailed／cleanupErrors 均为空。四次实验的源码始末 SHA 一致、自有端口和进程均已关闭，报告及元数据只读冻结。

新增 Node 红测 24 项中 4 项按预期失败，补丁后 gate 24/24、相关三模块 56/56；独立代码及控制服务器安全审查通过。北京时间 21:52 最终全 Node **566/566**、构建隔离测试 **16/16** 通过，原始日志为 `gate/request-timeout-final-node.log` 和 `gate/request-timeout-final-build.log`。完整本地与正式回归、提交和发布仍待下文实际结果；当前生产继续保持 BEi7／a1d。

### 请求恢复补丁：完整本地功能回归通过

北京时间 22:26，本轮七阶段各只执行一次且单浏览器顺序完成，所有功能断言通过；原报告、终端、逐次元数据及被动资源请求记录均保存在 `browser/request-timeout-final/batch-20261117-01/`，以七份 `*-stage-summary.json` 关联原始报告。每阶段前后均核对已审九份执行文件及运行时的十项 SHA，未改变活动时限、原业务断言或生产素材。

| 检查 | 实际覆盖 | 本次结果 |
| --- | --- | --- |
| 加载取消与独立 B | 1280×800／375×667／1024×572 | 三项 independent=true，A 后来缓存，当前仍 Bell、无等待 |
| 地图 PNG 回退 | 同上三尺寸 | 注入 WebP 404 后 PNG 200，纹理存在，地图关闭重开成功；注入错误单列 |
| P0 原功能检查 | 1280×800／375×667／390×844 | 日期、药圃、丹房联动、求签、扫叶原始检查全成立 |
| D5 P1 按需契约 | 同上三尺寸 | Fishing、药圃、道观、昼夜观星、Z8 及五项 reg 功能通过；原时限不变 |
| 求签印章 | 同上三尺寸 | 各视口原印章检查通过 |
| 音乐专项 | 1280×800／375×667／1024×572 | 共享进度、静音恢复、切换、受控 seek 回绕及退出检查通过；未运行旧 local 的第四尺寸或完整自然长循环 |
| 独立 Zen 入口 | 同上三尺寸 | 首次调用至 ready 为 554.7／270.1／308.4 ms，各仅 create 一次，均满足原 10 秒 |

所测 console／pageerror、资源侧 CDP loadingFailed、captureErrors 和 cleanupErrors 均为空。网络结果单列：D5 P1 每尺寸 7 条、音乐专项每尺寸 1 条《空山归》media ERR_ABORTED，共 **24 条**仍未归因，相关 strictNetworkClear=false，不能称网络零失败。独立 Zen 样本 console／requestfailed 均为空。本次 D5 的 legacyTimingOk／legacyOriginalAssertionOk 均 true，但 priorOriginalP1Ok 仍 false；新增等待影响后续缓存和时序，不能改写原 P1 或旧自然超时的失败记录。

正式地址 QA 副本已在 `browser/request-timeout-final/live-20261117-01/` 准备并独立复核八份实际 diff／SHA：仅将本地地址守卫改为严格的原 production HTTPS 根地址和环境说明，断言、等待、输入与默认视口不变；D5 另有既有横屏参数。准备副本不等于线上执行。接下来固定产品提交、独立导出构建并校验，未完成新生产验收前保留稳定回滚点 BEi7／a1d。

### d6621a3 固定构建与原 v2 上线

产品提交 `d6621a388de4dd50aa2989a4b6490e0d0561368f` 已精确提交四份本轮源／测试／文档并推送 wip，ls-remote 回读一致；main 仍 `44e4e76`，四份原 dirty 未暂存。另通过 GitHub CLI 实时核对仓库 isPrivate=true。

从该完整 SHA 以 `core.autocrlf=false git archive --output` 只导出 v2 和构建脚本，在独立 `release-d6621a3/` 构建 **128 文件、21,587,562 字节**。698 个 Git 输入、113 个资源引用、site／dist／base64、完整清单与逐项大小／SHA 全通过，运行时差异唯一 asset-gate；27 份源音字节不变，发布 16 份音频。HTML 为 398,661 字节，SHA-256 `a1ad17d211d71ff019ec5486d56376821b10b838a19fc198112ee6a08af51441`。

严格正例、13 项篡改负例、干净 reference 均通过，负例只操作已限制路径的 QA 临时副本；原构建指纹不变。clean reference 与原发布 128 行逐项一致，manifest 仅本机 b64 路径不同。证据为 `release-verification/build-readback.d6621a3.json`、`negative-readback.d6621a3.json`、`clean-reference-equivalence.d6621a3.json` 及完整 reference 报告。

重新 link 后核对项目 `prj_KEIjU18KtfYlpQdnOdnGh2jctrbv`、团队 `team_hpWoSvs7Thk3khk7L8MGaVK8`，仅向 `yunqi-shanzhong-v2` production 部署为 **`dpl_FXKwzmfMPLEJdCJrVE8mpw2tcJdK`**。API 回读 READY、项目／团队及 meta.githubCommitSha 均正确，独立部署 HTML 匿名 200 且 SHA 匹配。CLI READY 后正式别名仍为 BEi7，因此只执行一次 promote；北京时间 22:35 别名 API 已解析至 FXK。

随后正式站匿名完整 GET **20/20** 单次通过：HTML＋16 音频为 200，完整大小／SHA 一致，三份退役心经为 404，无自动重试。原始报告 `release-verification/live-readback.20261117T143458341Z.63feaa84-1e8a-4f30-b8dd-fa3eacf798cd.json`，同字节副本 `live-readback.d6621a3.json` 便于本轮差量索引。API 回执在 QA 根 `production-request-timeout-*.json`。

link 自动生成的本机 `.env.local` 未读取、未尝试删除或绕过此前拒绝；`.env*`、`.vercel` 和 CLI 忽略文件明确排除发布与备份。线上三尺寸正在串行复测，不能由 READY、别名或字节一致提前宣称交互通过。正式 P0／印章另存已审 production-sizes 副本，仅把第三尺寸换成 1024×572，印章汇总跟随实际 vps；D5 使用原有 VIEWPORT 参数，三个原活动预算及断言不变。关键失败即保留现场、停止并回滚 BEi7。

### 正式 P0 再次失败，稳定部署已恢复

正式 gate／fallback 三尺寸通过后，唯一 P0 production-sizes 运行在 desktop 等待 `window.__herb` 的原 10000 ms 处失败，退出 2；completedViewports 为空，P0 的 375／1024 以及后续 D5／印章／音乐／Zen 均未执行。原报告 `browser/request-timeout-final/live-20261117-01/request-timeout-live-p0-1794926542366-report.json`、截图、终端及执行元数据保留，源码始末 SHA 不变，没有重试、扩大时限或修改冻结脚本。

失败时为 yq2t_／dao，mg=null、assetWait=true，assetErrors／console／采证和清理错误为空。assets sidecar 共 61 请求、60 response／finished；唯一失败边界仍 pending 的 `map_dao.webp` 从 request 到 failure boundary 为 10021 ms，未收到 response、data 或终止事件。这只能定位本次未完成的请求阶段，不能据此确定 CDN、浏览器或历史自然超时的根因。原截图显示地图背景未建立，不能当作正常已进图的药圃状态。

收到首次失败后立即恢复稳定版本。CLI rollback 返回 **402，要求升级 Pro**，未付费、未改套餐；改用标准 promote 将既有 BEi7 重新设为生产并成功。北京时间 **22:44:51** 从正式别名 API 回读为 `dpl_BEi7K6BuLUYHc2qbLQQrS4G26ZS6`、指定项目／团队、production / READY，回执 `production-request-timeout-restored.json`。FXK／d662 候选仅保留独立 URL，不称已正式交付。

静态核查确认另一项 QA 前置缺口：P0 第一次直接 World.restart dao 仅等待 mapId／hero，第二次仅等 mapId，缺地图资源、新 hero／active／真实背景 barrier。herb 的活动资源恰好是 mapAssets('dao')[0]，因此本次入口承担了本应在进图阶段完成的 map_dao 载入；该带 fallback 的地图使用 HTMLImageElement，不受本轮 XHR 30 秒限制。按需加载始于 913c7ad，不能将 0a 或后续版本称为全预载。上述缺口不等于请求无 response 的原因；下一步只安排一次候选独立地址、正常 UI 带路到 Dao 药圃的对照，地图／步行单列，保留首次 herb 调用 10 秒，不用成功覆盖本次红。

北京时间 22:50 已在原 Notion 交接页顶部追加本轮 XHR 实修、本地结果、FXK 发布／正式失败和 BEi7 恢复、下一项正常 UI 对照，写入成功无 warnings，并打开同页展示面板。原历史未删除。新差量备份尚未执行，旧 414 份归档保持；此文档检查点同步 GitHub，不表示产品验收已完成。

### 正常 UI 地图前置对照：通过但不冲销原红

唯一正常 UI 对照已一次通过，报告 `browser/request-timeout-final/p0-ui-control-01/normal-ui-herb-1794927679311-report.json`。先匿名核实固定 FXK HTML 的 398,661 字节及指定 SHA，再新鲜非持久化 yq2t_ 测试档从 Foot 真正点击地图带路至 Dao、跳过引导、再由地图选择药圃；没有 seed、World.restart、teleport、手工预载、route、音频或渲染器改写。首次实际 Herb 调用至本次 create／active／当前实例／面板／beds 就绪为 **62.1 ms**，create 一次，console／requestfailed／采证／清理错误为空、源码始末一致、runner 为 0。

前置单列：登录至 Foot 7598 ms，首地图打开 4032 ms，Foot→Dao 步行 23091 ms，引导关闭稳定 1288 ms，再打开地图 1379 ms，选择药圃至实际调用 9580 ms。这些不是活动入口提速。正常 Map UI 已在首次 Herb 调用前取得真实 map_dao 缓存和 World 背景；map 请求为 200/h2，request→response 1746.6 ms、→finished 2147.7 ms，早于首次活动约 36.9 秒。

本次网络 66 请求／66 response／65 finished，无 failed；唯一尚无终止的是仍在播放的 206/h2《空山归》流，Herb ready 时 currentTime 约 11.46 秒、readyState 4、error=null。raw strictNetworkClear=true 仅代表没有 requestfailed，不表示全部媒体已经传完。旧正式失败缺 socket/send 证据，本次新安全字段不能补造旧因。13 份产物已冻结，`final-control-summary.json` 和 `final-artifact-manifest.json` 保存完整关联。

该对照支持修正 P0 的地图前置，不能称原 P0 已通过或旧请求无响应原因已解决。接下来 QA-only 修补源 P0 四处跳图：只准备目标地图，地图 25 秒阶段明示单列，World 使用原 15 秒并检查新 hero／active／真实背景；原活动时限、spawn、种子、点击及 R.ok 原表达式保留，历史原 P0 红单列。生产继续 BEi7，未再次 promote FXK。

### P0 地图 fixture 已修，候选仍在次日导航失败

源 `v2/test/run_fix1112.js` 和测试 README 已实施上述 QA 修正，contractVersion 为 `p0-map-fixtures-v2`。四处地图准备单列 25 秒；四个 World barrier 保留原 15 秒并检查本次 ready、新 hero、active、真实背景，仅原扫叶位置在同一 predicate 保留 `!Game.mg`。原活动 wait、全部 sleep、spawn、seed、点击和整个 R.ok 表达式均保持；新增逐视口原检查失败即停、完整现场及可靠 finally，并在最终采集和清理结果确定后保留 `ALL_OK` 标记。priorOriginalP0Ok=false 和原失败引用显著保留。

实际提取 helper 的聚焦 VM 经过旧缺失 fixture 红→新绿，拒绝资源前重启、旧／空 hero、缺背景及扫叶 mg 非空；语法和 diff 检查通过，独立 reviewer 核 revision03 全部字节／SHA、源／候选和正式适配均通过。源 SHA `c3f4cdd962ac9eb4c41fdf6778925cba5268c14eeb512a290c596394bbd7bbd1`，候选 `5adb6f6e683bb6bc1570a8bfc14ddf2d2b641c889e81575cebb7075cb2e9b089`。未改产品 JS、音源或活动时限，未重复全 Node／构建；产品仍 d662，生产仍 BEi7。

唯一修正候选首跑 `browser/request-timeout-final/p0-map-fixture-v2/candidate-p0-map-v2-1794929109990-report.json` 仍为失败，exit 2，desktop 在第二天 login 的 `page.goto(...date=2026-11-13...)` 等 DOMContentLoaded 超过原 **25000 ms**。completedViewports 为空，375／1024 未执行，R.ok 尚未汇总。此前 day1 地图准备 793.4 ms、World 234.8 ms，cold→cached、新 hero／active／真实背景均成立，种植／浇水操作已推进；这些部分结果不能充作完整 P0 通过。

11 项审查输入及 34 份运行时文件始末 SHA 完全相同，console／采证／清理错误为空、runner 为 0；63 assets/audio 请求均收到 response，62 finished，map_dao 为 200/h2 且完成。Playwright 一条 Kong ERR_ABORTED 与 CDP 未捕终止的记录分别保留，未强行关联或归因。失败图为新登录面板，Store／World／Loader 尚无；当前 sidecar 未覆盖 Document／lib，因此无法判断导航卡在 HTML 接收、Phaser 加载还是解析执行。

11 份新执行产物、`candidate-final-summary.json` 与 `candidate-artifact-manifest.json` 已冻结；source/候选/正式副本未因失败修改。下一步只准备 desktop 同操作前缀的 Document／lib 安全被动诊断，原 25 秒 deadline 保留，成功只说明该独立前缀实验，不是整 P0 通过；没有重试循环或再次推广 FXK。

### 次日导航诊断及媒体对照：未支持新增音频补丁

后续唯一 desktop 前缀诊断在 `browser/request-timeout-final/p0-navigation-diagnostic-01/` 保留原预算，只增加 Document／Phaser 库的被动网络观察。第二次 goto 为 9618 ms，Boot 为 1524 ms；第二个 Document 的 sendEnd 为 0.579 ms、headersStart 为 9038.739 ms、完成为 9393.405 ms，DOMContentLoaded 为 9602.6 ms，Phaser 为 304/h2、约 244.5 ms。报告明确 completeP0=false，未进入第二天活动；本次成功不能追溯解释此前 25 秒失败。独立 Node 公共读取随后命中 CDN 缓存、HTML 字节匹配，也不能代替原浏览器失败时的网络证据。

已审媒体导航对照仅执行一轮预注册的六对 AB／BA，共 12 个 fresh desktop。A 为同步 noop，B 仅 `Sfx.musicOff(0)`，均在 200 ms 后沿用原 goto 25 秒／Boot 20 秒。每例先验证一份正在播放的《空山归》，干预前后 16 个测试存档键哈希及选定 Game／World 同步状态保持一致。12 例均成功到达第二天 Boot，A／B 各 6/6，无超时、未运行或删失样本；completeP0=false、priorOriginalP0Ok=false 仍保留。

B 的六例均捕获到目标请求真实 CDP ERR_ABORTED／canceled=true，发生在 goto 前约 123–128 ms；A 的六例没有匹配 CDP 终止，仍记 unknown，六条未配对 Playwright abort 不作推断。只在各 run 内记录媒体与 Document 的同一 h2 连接，不跨 fresh browser 比较数字连接 ID。六对 B−A 的 goto 耗时为 −8153、+6751、+8、−827、+107、−748 ms，三快三慢；两组都出现慢例。样本不支持清流稳定改善导航、共享 h2 是旧失败根因，或历史问题已消失。没有据此向生产添加 beforeunload、Navigation API 或音乐清理改动。

对照的 81 份执行产物已冻结于 `browser/request-timeout-final/media-navigation-ab-01/`。`final-study-summary.json` SHA-256 为 `0a1d44acc9ad0d233983f2763d34162096320c8f4652b05be0936694780d34ab`，`final-artifact-manifest.json` 为 `462d81a22f631c7819f0aabe728ff431617febc63e6004796adae268ffa9d258`；五项 study 输入、八项来源及 34 份运行时始末哈希一致，console／capture／snapshot／cleanup 错误数组为空，study Node 和 debugging-pipe browser 残留为 0。独立审查核对了原始报告和上述结论。

### README 遗漏与新一轮完整验证的边界

Claude 指出的音频 README 遗漏已在 `beefafd` 修复并推送。北京时间 2026-11-18 01:15 再读当前文件及 GitHub 分支，三首新曲的真实生成来源、老板授权依据、原件与派生哈希、当前五组场景映射均在；未把 AI 生成写成 CC0。历史《心经》安排明确标为历史。此前正式站 `/audio/bgm/README.md` 完整 GET 为 200、14226 字节，SHA-256 `ef5a57c8541ac185b0022583b014aefe009d020567e7b6914860cd5dee5b5ebe`，与固定 Git 构建一致。工作树 CRLF 文件为 14327 字节，应使用构建 LF 字节比较线上。最初一次失败缺 HTTP 明细，只记录泛化失败，不倒填原因；原读回见 `production-request-timeout-readme.json`。

01:16 正式别名 API 再次确认 BEi7／指定 v2 项目与团队／production READY，回执 `production-request-timeout-restored-pre-final-20261118-0116.json`。wip-1112 为 `9c3899044cdcc7f30fefb183f7c8f9f2d2e60ce3`，main 仍 `44e4e76`，仓库实时 isPrivate=true；四份原 dirty 的 SHA 与交接基线一致。

已审新观察适配位于 `browser/request-timeout-final/final-delivery-verification-01/`：十份 JS 的 SHA／语法和调用接口均通过独立审查，八份来源差分中七份为空，唯一差异为正式观察器的固定 ORIGIN。它们没有音乐干预，也未改变原等待、断言、输入和视口。只放行一次完整候选 P0 三尺寸；候选通过后才按既有上线授权恢复同字节 FXK，并执行尚缺的正式回归。该静态放行不代表已运行或已交付，原失败记录继续保留。

### 完整候选本轮结果：桌面通过，375 求签未完成

上述唯一一次完整候选 P0 已结束，退出码 2，整体未通过。1280×800 desktop 完整通过新地图前置契约，375×667 在 Z3-slip 失败，1024×572 未启动；没有重跑或提高预算。原报告 `final-delivery-verification-01/candidate/final-candidate-p0-1794935795893-report.json` 的 completedViewports 仅 desktop，priorOriginalP0Ok=false 仍保留，不能改写历史原红。

375 在原 `#slipClose` 可见等待 **8000 ms** 失败，19 次解析均 hidden。此前 `slip.first.shown=false`、签文为空、签册为空；失败截图显示「山中地图」覆盖层仍打开，未显示纸签。现场为 yq2t_／court、World active、assetWait=false、assetErrors=[]，Loader 无待处理项。这些记录仅定位失败状态，尚不能确定地图为何仍打开，也不能把本次求签失败归因于音频或资源超时。后续应先定位地图异步打开与测试关闭、实际输入的先后关系，再决定是否需修正 QA 前置或产品；本轮不追加猜测补丁或新实验。

两已启动视口 console 错误均为 0，各有两次《空山归》Playwright ERR_ABORTED，strictNetworkClear=false；各 CDP network 另有一次 canceled abort，原始记录分别保留、不强行配对。HTTP 状态为 200／206／304，采证错误为空，cleanupErrors=[]；本次 Node／browser 与测试 profile 均无残留。十份 JS、准备 manifest、四份原 dirty 始末 SHA 及 HEAD 未变。主 agent 独立读回原 JSON、关键脚本段和失败图确认上述边界。

北京时间 **2026-11-18 01:18** 另一次正式 README 完整 GET 返回 200，14226 字节，与 `origin/wip-1112:v2/audio/bgm/README.md` 原 Git blob 逐字节相等，SHA 同为 `ef5a57c8541ac185b0022583b014aefe009d020567e7b6914860cd5dee5b5ebe`；证据 `production-request-timeout-readme-final-20261118.json`。Claude 指出的文档修复已交付；它与完整游戏候选尚未通过是两项状态。正式站继续 BEi7，没有再次推广 FXK，也没有为文档重新部署同字节产物。

收尾只同步本轮真实结论和新差量证据。真实 iOS／微信、人工听感、后台恢复、三秒启动目标，以及未完成的完整候选／正式回归均保留待办；不能称全部游戏交付完成。

### 11 月 18 日私有差量备份与交接

新差量共 **609 份证据，含 225 张 PNG**，未重复旧 baseline 的相同路径＋SHA 条目；三 ZIP 共 **43,630,704 字节**。独立核对各分卷 INDEX／总索引、ZIP CRC、唯一完整条目集、逐项大小与 SHA-256、暂存及临时解压与当时实际源字节一致，回执为 QA `evidence-request-timeout-20261118/LOCAL-VERIFICATION.json`。225 图已逐大小／SHA 复制至 `shots/muse-request-timeout-20261118/`，Git 忽略；未覆盖旧图。包内两份文档为本小节与上传回执写入前快照。

| 远端文件 | 字节 | Drive 私有文件 |
| --- | ---: | --- |
| 分卷 1 | 21,593,086 | [ZIP 1](https://drive.google.com/file/d/1dLnQfzRgBNxn9kPk0FiogzmgdkqFr8-p/view?usp=drivesdk) |
| 分卷 2 | 17,619,772 | [ZIP 2](https://drive.google.com/file/d/1ZZORaS6sIba-a_Y5jxyW1RAOtPcHYJNw/view?usp=drivesdk) |
| 分卷 3 | 4,417,846 | [ZIP 3](https://drive.google.com/file/d/1CQTro9GJW991uulsKoJvHkqutBmUbsq5/view?usp=drivesdk) |
| 总索引 | 155,872 | [MASTER-INDEX](https://drive.google.com/file/d/1m3nhekPwpCyr-53ETmH7YCm5lFzO2W-5/view?usp=drivesdk) |
| 本地核验回执 | 1,636 | [LOCAL-VERIFICATION](https://drive.google.com/file/d/15DXy4aDaXk1vsEQTqCoVcouNKqgL9Nw0/view?usp=drivesdk) |

五份远端回读均确认大小、原交接父目录、shared=false、权限仅 user／owner；总计 43,788,212 字节，没有打开分享或移动旧文件。远端未核 SHA，本地 SHA／CRC 通过不写成远端哈希通过。上传回执 `production-request-timeout-delta-upload-receipt-20261118.json` 保存实际 IDs、URL、大小及权限白名单。总索引 SHA-256 为 `cb7e94f7a0d2f4b2a322420cc9f5208b0f7a8a4a2c698d6ad7234fb29b4dc579`；排除源音、release／clean-reference、环境文件、浏览器档及真实存档。

北京时间 01:28 在原 Notion 交接页前插本轮 README 实时验证、12 例 AB 边界、候选 P0 桌面通过／375 失败／1024 未运行、BEi7 保持和私有归档链接，写入成功、无 warnings，旧历史保留。本轮仅同步相关文档到 wip-1112，不重部署或合并 main；没有对 Zeno、邮件、Slack 或其他来源线程发消息。
