# 山中半日 · 交接手册（2026-11-12 紧急换手）

> **2026-11-16 当前入口**：[已授权更新矩阵](review/authorized-updates-matrix-2026-11-16.md)。产品2a119a8已在wip与新预览，求签故障恢复已补；三处最新BGM、3秒性能目标及真机限制仍明确列未完成。下文保留历史，不按旧顺序重做已实现项。生产/main未在本轮替换。

> **时效提示（2026-11-13，北京时间）**：本手册原交接日期为 2026-11-12，下文关于角色、全景地图、寻路、小屋和田等实现进度与开发顺序属于当时记录，后续已有变化，请勿据此重复开发。当前状态和逐项证据以 [PROGRESS.md](PROGRESS.md)、[FEEDBACK-CLOSURE.md](FEEDBACK-CLOSURE.md)、实际代码及重新核验的线上状态为准；原验收标准与红线继续适用。
>
> 2026-11-13 15:23:56（北京时间）发布钓鱼界面批次 `dpl_8wTex9TshwrqeKiP1JtB4K5Bdyxp`（READY）：规则统一显示在顶部，失败后复位待机提示，咬钩 3000ms 窗口及玩法不变。线上三尺寸专项与完整玩法证据、测试边界见 PROGRESS；线上 P0 回归已通过，详见 PROGRESS。琴板未移位，独立自然试玩、真机和真人听感仍未全部覆盖；慢网三秒目标未达，历史八段锦首拍失败原因未知。
>
> 2026-11-13 13:39（北京时间）已发布山脚凉亭遮挡批次 `dpl_5F7RXpPzCdJp1xuScWtyKpbNd227`（READY）；原底图屋檐重绘为前景，碰撞和寻路未改。此前 12:42 批次为 `dpl_BiEfo1QvTcMvMfCCLKuMzKpz6ayu`，产品代码 `2658bc6`，抚琴静音可见反馈及欢迎／地点提示清理已上线，琴板位置仍未调整。线上测试范围、备份及限制见 PROGRESS。更早 `dpl_EEF3JWVhZxp4mEMkAsSpLEUxArg4` 曾上线，后因八段锦回归异常回滚至 `dpl_DSY8G89N93MynG5WZskJMS5nEwcG`，异常确切原因尚未确认。部署状态可能变化，上线前须重新核验。

本文给接手 bot / 人。先读完本节和「分支与线上」，再动代码。时间一律北京时间（Asia/Shanghai，UTC+8）。**接手约定：先把材料和现状对齐，依当前台账继续未完成项目；不要改旧项目，不要绑 yanmeng.icu，不要花钱，不要对外发消息。**

更完整的条目说明仍在 `FIXPLAN.md`、`DESIGN.md`、`FEEDBACK.md`、`review/zeno-review-2026-11-12.md`。本文件是「现状 / 要改成什么 / 验收 / 代码位置 / 顺序」的总表，让接手者知道怎么优化，不必再从长对话里猜。

---

## 1. 一分钟看懂（以下表格为 2026-11-12 历史记录，现状以顶部时效提示为准）

| 项 | 值 |
|---|---|
| 线上（当前生产） | https://yunqi-shanzhong-v2.vercel.app/ |
| 最新部署 | **`dpl_9rNGjgS6u9rxyFwHj4zxa7oXYBxD`**（2026-11-12 11:40 左右 READY） |
| 对应代码 | **`main` 上的 `56c3bb4`**（与线上一致） |
| Vercel 项目 | **只** `yunqi-shanzhong-v2`（id `prj_KEIjU18KtfYlpQdnOdnGh2jctrbv`，team `team_hpWoSvs7Thk3khk7L8MGaVK8`） |
| GitHub | 私有仓库 https://github.com/yanmeng0113-ctrl/shanzhong-banri （必须保持 private） |
| 本机路径 | `/workspace/healing-temple/`（游戏源码在 `v2/`） |
| Notion 交接页 | https://www.notion.so/41605e0e0c4681f9a746ef1e13cb01e1 |
| Google Drive | 「山中半日」https://drive.google.com/drive/folders/1rN-fusMgq6dq33WlvZLSrKo2G8OGP-Pn （不要设公开分享） |
| 给接手 bot 的可复制指令 | 同仓库 `HANDOFF-PROMPT.md`（也在 Drive） |

**已经在线上、不要重做：** Zeno Z1–Z8、回归清单（撞钟、静坐、八段锦、丹房、古琴抄经、今日一句、米白袍）、纸签签等印章。这些在 `56c3bb4` / `dpl_9rNGjg…` 里，本地与线上 1280×800、375×667（Z1–Z8 还含 390×844）已测过，console 0 报错。截图 `shots/fix-1112-*` 与 `shots/fix-1112-live-*`。

**下一项从这里开始：** 男女角色 + 多套形象（原 P1-17），然后常驻全景「地图」，再是顺延的寻路/东院与其余 P1–P3，然后小屋/田。大悲咒等老板文件。同在感先写方案不要直接做。

先前一次仅含 P0 的部署 `dpl_FewssMJDiJ2TVD8bDcdVaktLHKxL`（commit `a0019d4`）已被 `dpl_9rNGjg…` 取代，不要把 main 回退到 P0。

---

## 2. 分支与 wip 状态（2026-11-12 历史记录）

| 分支 | commit | 含义 |
|---|---|---|
| `main` | `56c3bb4` + 本交接文档提交 | **等于线上** `dpl_9rNGjgS6u9rxyFwHj4zxa7oXYBxD`。游戏代码不要在交接时改。 |
| `wip-1112` | 从当时 `main` 拉出，含交接文档；未完成功能的后续改动只提交到这里，**不要合并进 main，除非老板要求上线** | 给接手继续开发用。 |

### wip 上已经完成的游戏改动（已在 main 和线上）

相对 P0（`a0019d4`）多出来、且已部署的内容：

- **Z5** 统一结果卡 `Game.ui.result`（成功/失败原因、收获、每日任务勾选）；钓鱼规则常驻、失败卡、成功立刻记图鉴并 `Tasks.hit('fish')`，咬钩窗口 2 秒；种植种下/收获结果卡。
- **Z6** 道观首次 3 步可跳过引导 `Game.daoGuide`；热点脚下光斑与走近「！」；地图活动按钮 `Game.goHot` 自动走过去并触发。
- **Z7** 观星台白天「星宿要入夜后才能看清，北京时间 19:00 后再来」+ 灰色剪影；夜里点亮给名字、一句讲解、进度 n/28。
- **Z8** 唱诵文案改为「唱诵音频制作中，先用木鱼节奏练习」，界面不再出现「占位」；`Chant.audioNote`。
- **回归** 未改坏（见下节）。
- **签等印章** 两处签右上角朱红方印，只「吉 / 小吉 / 大吉」，种子为北京日期+昵称，签底「纸签寄语，仅供放松」，已去「不论吉凶」；签文册同步。`Slips.rankOf` / `fillStamp` / `badge`。

**测试：** 本地 Playwright `v2/test/run_fix1112_p1.js`、`v2/test/run_slip_stamp.js`（及更早的 `run_fix1112.js` 测 P0）三尺寸通过；线上用 `PREFIX=fix-1112-live-` 对 https://yunqi-shanzhong-v2.vercel.app/ 复测 1280×800 与 375×667 通过。报告 JSON 在 `v2/test/fix1112-p1-report.json`、`v2/test/slip-stamp-report.json`、`v2/test/fix1112-report.json`。

**wip 上尚未写代码的：** 男女角色、全景地图、寻路 A*、东院入口视觉、其余原 P1–P3、小屋/田、Z9–Z11、同在感、大悲咒接入。这些只在文档里（`FIXPLAN.md` / `DESIGN.md`）。

---

## 3. 待优化项（含已完成，都写清怎么验收）

每条格式：**现状 / 要改成什么 / 验收标准 / 相关代码 / 优先级与顺序**。已完成的标「已完成」，接手不要重做，只要回归时别改坏。

建议总顺序（老板与 Zeno 排期）：

1. **（已完成，在线上）** Z1–Z4 → Z5–Z8 → 回归 → 签等印章
2. **下一步：** 男女角色 + 多套形象（P1-17）
3. **紧接着：** 常驻全景「地图」（P1-Map，可与顶部居中按钮、小地图调整一起）
4. **然后：** 原「P0 寻路与互动」（屋顶不可走、A*、拓宽小院→东院、东院入口发光门框、NPC 距离阈值、钓鱼点可达、卡住兜底）
5. **然后：** 其余 P1 界面（提示上移、开局岔路口、「？」帮助、离开确认、继续上次位置等）
6. **然后：** P2 手感、P3 打磨、Z9–Z11
7. **再然后：** 小屋（登录 3 天）、田（登录 7 天）——只设计已写，未实现
8. **后续：** 大悲咒（等老板文件，禁止绕过抖音反爬）；多人同在感（先写方案给老板和 Zeno，不要直接做）

---

### 3.1 Zeno Z1 药圃种得下 — 已完成

- **现状（线上）：** 已修好。`Game.pointerWorld` 换算点击；先选种子再点空地，立刻出苗，toast「种下…」；未选种子提示「先从左侧选一种种子」；浇水有湿土视觉和「浇过水了 · 再登录 1 天可收」；次日可收，行囊计数正确，可拿去丹房。
- **要改成什么：** 无需再改功能。若回归失败再查坐标换算。
- **验收：** 1280×800 真实鼠标：选薄荷点空地种下；浇水有反馈；`?date=` 次日可收并做茶。截图 `shots/fix-1112-herb-*`、`shots/fix-1112-z5-herb-*`。
- **代码：** `v2/js/herb.js`（`create`/`tapPlot`/`water`/`hitPlot`）、`v2/js/main.js` `Game.pointerWorld`、`v2/js/dao.js` `plotStage`/`plots`、`v2/css/style.css` 宽屏选种条在左侧。
- **顺序：** 已上线。田（7 天）必须复用这套点击，不要另写一套。

### 3.2 Zeno Z2 扫落叶计数 — 已完成

- **现状：** 已修好。`pointerWorld`；判定半径放大（叶 32、收堆 +12）、所需速度降低；扫完「庭院清净 +1」和一句寄语，计数不再卡在 16。
- **要改成什么：** 无需再改；P2-2 还有「弱化装饰叶、飞叶反馈」可打磨。
- **验收：** 1280×800 拖扫帚能把 16 片扫完归零并出结果卡。截图 `shots/fix-1112-*sweep*`（P0）及结果卡在 P1 测试里。
- **代码：** `v2/js/sweep.js`（`pointerdown`/`pointermove`/`collect`）。
- **顺序：** 已上线。

### 3.3 Zeno Z3 云栖小院求签 — 已完成（后又加了签等，见 3.12）

- **现状：** 已补回。小院热点「香炉旁 · 求签」、大殿签筒和「求签」按钮；每天一张，签文为已校验《道德经》短句；签文册在行囊。道观「今日一句」未挪走、未改坏。
- **要改成什么：** 签等与文案已按老板 11/12 下午要求改完（见 3.12）。不要做成算命吉凶。
- **验收：** 地图列表有「求签」；大殿可点签筒；同一天再求「今日已求，明日再来」仍可重看。截图 `shots/fix-1112-slip-*`、`shots/fix-1112-slip-stamp-*`。
- **代码：** `v2/js/slips.js` 全部；`v2/js/maps.js` `court.hotspots` `slips`；`v2/js/world.js` `trigger`；`v2/js/muyu.js` `makeTong`/`hitTong`、按钮 `slip`；`v2/index.html` `#slip`、行囊「签文册」；`v2/js/dao.js` `showQian`（道观那处）。
- **顺序：** 已上线。

### 3.4 Zeno Z4 日期时区 — 已完成

- **现状：** `Store.localDate` / `Store.shanghaiHour` 用 `Intl.DateTimeFormat(..., {timeZone:'Asia/Shanghai'})`，不用 `toISOString`（那是 UTC）。登录天数、每日任务、今日一句、求签、药圃成熟、观星昼夜都走这两个函数（`Dao.today`/`Dao.hour`/`Dao.isNight`、`Slips.today`、`Tasks` 的 today）。
- **要改成什么：** 新功能（小屋/田生长、签等）必须继续用这两函数。
- **验收：** `?date=2026-11-12` 与系统 23:59/00:01（北京）换日正确。截图 `shots/fix-1112-date-daily-*`。
- **代码：** `v2/js/store.js` `localDate`/`shanghaiHour`/`recordLogin`；`v2/js/dao.js` `today`/`hour`；测试可用 `?date=` `?hour=` `?days=`。
- **顺序：** 已上线。

### 3.5 Zeno Z5 结果反馈 — 已完成

- **现状：** 小游戏结束弹 `#result` 结果卡：成功或「还差一点」+ 原因、得到什么（图鉴 +1、药材 +2 等）、今日任务是否打勾（`Tasks.hit(..., {quiet:true})` + 卡上写 n/3）。钓鱼画面写清规则；失败（收线太晚 / 绿框没罩住）也出卡且图鉴不增加。成功立即写 `fishbook` 并刷新行囊（不再延迟 2.6 秒）。种植种下/收获同样出卡。
- **要改成什么：** 已达标。若新小游戏（小屋等）也要在结束时调 `Game.ui.result`。
- **验收：** 钓到后图鉴 1/5、每日「在池塘钓到一条鱼」打勾；失败卡原因明确；种植有收获说明。截图 `shots/fix-1112-z5-fish-ok-*`、`z5-fish-fail-*`、`z5-fish-book-*`、`z5-fish-task-*`、`z5-herb-*`。
- **代码：** `v2/js/main.js` `Game.ui.result`/`closeResult`；`v2/js/fishing.js` `showRule`/`miss`/`land`；`v2/js/herb.js`、`sweep.js`、`bell.js`、`taiji.js`、`dan.js`、`copy.js`、`muyu.js`、`zen.js`、`jingshi.js`、`rain.js`、`star.js` 的结束处；`v2/js/tasks.js` `hit(id, opt)`；`v2/index.html` `#result`。
- **顺序：** 已上线。注意：钓鱼咬钩窗口已扩到 2 秒（与原 P2-1 部分重叠），量条仍在右侧，P2-1 若做只需再把量条移到人物旁。

### 3.6 Zeno Z6 道观活动入口 — 已完成

- **现状：** 首次进 `dao` 弹 3 步可跳过引导（`Store` 键 `dao_guide`）；可互动点脚下光斑，走近 110px 内出「！」；热点判定改为距离阈值（约 42px 或包围盒）；山中地图每个活动是可点按钮，`Game.goHot` 走到入口并 `trigger`。点「跟道长做八段锦」会进入八段锦。
- **要改成什么：** 已达标。全景大地图的「带我去」应复用 `Game.goHot`；A* 落地后把直线走替换为绕障（见 3.16）。
- **验收：** 新号不看说明约 2 分钟能找到八段锦、丹房、药圃、观星、琴亭（及今日一句、静室）。截图 `shots/fix-1112-z6-dao-guide-*`、`z6-dao-marks-*`、`z6-dao-map-*`、`z6-dao-go-taiji-*`。
- **代码：** `v2/js/main.js` `daoGuide`/`daoGuideDone`/`goHot`/`renderMap`/`onWorldReady`；`v2/js/world.js` `this.marks`、热点检测、`target.after`；`v2/js/maps.js` 道观 `hotspots` 已扩大；`v2/index.html` `#daoGuide`。
- **顺序：** 已上线。

### 3.7 Zeno Z7 观星台白天 — 已完成

- **现状：** 白天（`Dao.isNight` 为假，19:00–05:00 为夜，时区上海；`?hour=` 可测）显示指定文案 + 灰色剪影星图，可选四象组。夜里点亮一宿后结果卡含名字、讲解（「『角』是东方青龙七宿的第 1 宿。星点位置是游戏风格化简化，不是真实星位。」——只用 `texts/xiu28.json` 的分组，不做占星）、进度 1/28。
- **要改成什么：** 已达标。不要加吉凶解读。
- **验收：** `?hour=10` 有提示和灰影；`?hour=20` 能点亮至少 1 宿到 1/28。截图 `shots/fix-1112-z7-star-day-*`、`z7-star-night-*`。
- **代码：** `v2/js/star.js` `day`/`draw`（`preview`）/`tap`；`v2/js/dao.js` `isNight`/`light`/`lit`（存档键 `stars`）；数据 `v2/texts/xiu28.json`。
- **顺序：** 已上线。

### 3.8 Zeno Z8 去掉「占位」— 已完成

- **现状：** 界面不再出现「占位」。占位音频时显示「唱诵音频制作中，先用木鱼节奏练习」；将来 `placeholder:false` 时 `Chant.audioNote` 会加「AI 合成」。
- **要改成什么：** 接入人声后改对应 `v2/audio/chant/*/manifest.json` 的 `placeholder`，不要把「占位」写回 UI。注释里可以保留技术说明。
- **验收：** 木鱼、禅堂界面全文检索无「占位」。截图 `shots/fix-1112-z8-muyu-*`、`z8-zen-*`。
- **代码：** `v2/js/chant.js` `audioNote`；`v2/js/muyu.js`、`v2/js/zen.js` 字幕 `src`。manifest 仍有 `"placeholder": true`（这是数据，不是 UI）。
- **顺序：** 已上线。

### 3.9 Zeno Z9 地图活动完成状态 — 未做（P2）

- **现状：** 大地图活动列表可点，但没有「今日已做✓」。
- **要改成什么：** 活动项根据今日任务/`Store` 记录显示完成状态，让玩家知道还剩什么。
- **验收：** 做完一件后打开地图，对应活动有✓；换日（上海日期）重置。
- **代码：** `v2/js/main.js` `renderMap`；`v2/js/tasks.js` `list`/`state`；各玩法的 `Store` 计数（`fishbook`、`sweep_clean` 等）。与 P1-Map 一起做可减少返工。
- **顺序：** 排在全景地图之后或并入全景地图。优先级 P2。

### 3.10 Zeno Z10 每日任务写清另外两项并可前往 — 未做（P2）

- **现状：** 行囊「每日」显示 3 条和 1/3，不能点击前往。
- **要改成什么：** 写清另外两项是什么；点击调用 `Game.goHot`（或全景地图「带我去」）直接走过去。
- **验收：** 每日页 3 条都看得见；点未完成项会关闭行囊并走向对应热点。
- **代码：** `v2/js/main.js` `renderTasks`（或附近）；`v2/js/tasks.js` `POOL`（每条有 `id`，多数对应 `game`）；`Game.goHot`。
- **顺序：** P2，最好在 `goHot` 和全景地图稳定之后。优先级 P2。

### 3.11 Zeno Z11 加载进度条与 3 秒首屏 — 未做（P2）

- **现状：** 有开场登录页，没有明确进度条；首屏是否 3 秒内（手机 4G）未专门测。
- **要改成什么：** 加载过程显示进度条；首屏加载控制在 3 秒内（手机 4G）。
- **验收：** 进度条可见；手机 4G 或限速测试进入可玩 ≤ 3 秒（或写明测得的时间）。不要为了速度去掉免责或静音。
- **代码：** `v2/index.html`、`v2/js/main.js` 启动/`__booted`；`v2-deploy/build.py` 已把 css/js 内联进 `index.html`（体积要留意，当前约 200KB+ 资源另计）。
- **顺序：** P2，有余力再做。优先级 P2。

### 3.12 签等印章 — 已完成

- **现状：** 云栖小院纸签、青崖小观「今日一句」右上角朱红方印；只允许「吉」「小吉」「大吉」（`RANKS` 写死，展示前再过滤，不会出现凶/末吉）；种子 `'stamp-'+上海日期+'\0'+昵称`，两处同一天同一人相同，当天再求不变；旧存档无 `rank` 则按日期+当前昵称回算。签底「纸签寄语，仅供放松」，已去掉「不论吉凶」。无预测、无运势解读。签文册与道观页记录有小印章。
- **要改成什么：** 不要再加第四等，不要写解读。新签面也走 `Slips.rankOf` / `fillStamp`。
- **验收：** 三尺寸 `shots/fix-1112-slip-stamp-*`（及 live）；例：昵称「云栖」+ `?date=2026-11-12` → 大吉；「山中客」→ 小吉；「阿明」→ 吉。界面与册子无「不论吉凶」、无「凶」「末吉」。
- **代码：** `v2/js/slips.js` `rankOf`/`safeRank`/`fillStamp`/`badge`/`show`/`renderBook`；`v2/js/dao.js` `showQian`/`renderTab`；`v2/index.html` `#slipStamp` `#qianStamp` `#slipNote` `#qianNote`；`v2/css/style.css` `.stamp` `.stamp-mini`。
- **顺序：** 已上线。

### 3.13 回归清单 — 已测通过，别改坏

以下在 Zeno 11/12 及本批 P1 回归中正常。每做新功能后用三尺寸冒烟，截图目录可沿用 `shots/fix-1112-reg-*`。

| 项 | 现状 | 要保持 | 验收 | 代码 |
|---|---|---|---|---|
| 撞钟 | 钟亭可进，蓄力到金色区间松手，三声后出结果卡 | 手感与计次不要坏 | 能完成三声并见结果 | `v2/js/bell.js`，地图 `outer` 热点 |
| 静坐 | 禅堂、竹林听雨、道观静室均可计时；`?fastsit` 加速 | 累计静坐 `Sit` 正确；禅堂无「占位」 | 能坐下、起身、看见时长 | `zen.js`、`rain.js`、`jingshi.js`、`tasks.js` 里 `Sit` |
| 八段锦 | 能开始、跟拍、出结果卡；道观入口可发现 | 道长对话克制，不冒充宗教身份 | 跟完一套有结果；`Tasks.hit('taiji')` 在跟上 ≥5 拍时 | `taiji.js`，`maps.js` `dao` `taiji` |
| 丹房香囊/茶 | 选方子、扇火或缝针 6 次，成品进倒囊 | 消耗药材数量正确；可赠 NPC | 做好一份见结果卡和行囊 | `dan.js`、`dao.js` `GOODS`/`HERBS` |
| 古琴抄经 | 琴亭可抄《道德经》句或随手抚琴 | 经文来自校验过的 `qin_lines.json` / 道德经，不凭记忆 | 抄完一句出结果；抚琴好听不计分 | `qin.js`、`copy.js` |
| 今日一句 | 道观香炉，按日期一句，现带签等印章 | 只当寄语；底栏「仅供放松」 | 弹出原文+章次+印章 | `dao.js` `showQian`/`qianToday` |
| 默认米白袍 | `?days=1` 穿着「米白」（`cream`）；`?days=3` 会换上刚解锁的「灰蓝」，列表里米白仍可换回 | 不要改掉默认和按登录天数解锁 | `Robe.cur.id==='cream'` 在 days=1 | `robe.js` `TIERS`/`init` |

Zeno 还写了：没看到日式元素、页面能正常进入——保持。

---

### 3.14 男女角色 + 多套形象 — **下一步，未实现（优先级最高的未做项）**

- **现状：** 只有一套现有像素访客（`hero_sheet.png` 等），创建昵称时不选男女、不选外观。袍色系统（米白/灰蓝/茶褐/竹青/赭红，按登录天数解锁）已有，用 `hero_robe_mask` 换色。
- **要改成什么：**
  - 创建昵称时增加「选角色」：男、女各至少 2–3 套（发型/发饰、服色、肤色可组合）。风格 = 现有像素**访客**风，**不做僧侣/道士服饰**，避免冒充宗教身份。
  - 建议套装：男——短发访客（接近现有）、齐耳发、束发+发带（非道冠）；女——双丫髻、长发束带、侧髻+简单发饰。肤色至少浅/中/深，或每套自带再加换色。
  - 袍色作为另一维度叠在所选形象的袍子区域（沿用 `RobeTex` + `hero_robe_mask`），头发/肤色/发饰不被袍色改掉。
  - 老存档首次进入弹一次**可跳过**的选择（跳过 = 保留现在这套，记为默认「访客·原貌」）；以后在「山中记」（现在按钮还叫「行囊」）里换。换形象不重置进度、不重置已解锁袍色。
  - 四方向走/站、坐姿 `hero_sit`、晨练 `hero_lian` 每套帧都要齐。
  - 存储独立键如 `look`（性别+套装+可选肤色/发色），与 `robe` 分开。
  - 美术：**优先**现有精灵程序化换色/换部件，或 `generate2dsprite`（`art_source=existing`）。不够用时按老板规则**优先 Gemini/agy，不先用 Agnes**；生图前必须在 `PROGRESS.md` 写原因和计划。生成后走 `generate2dsprite` 补掩码和全部帧。本轮交接时 Agnes 已累计 39 次，尽量不用。
- **验收：** 新号必选、老号可跳过；每套在场景中可走、可坐；袍色叠得上去；三尺寸截图选角色页 + 每套在场景中的样子（建议 `shots/fix-1112-look-*` 或 `shots/v2m6/p1-look-*`）。
- **代码（要动）：** `v2/index.html` 登录页；`v2/js/main.js` `enter`；新建如 `v2/js/look.js`；`v2/js/robe.js` `RobeTex`；`v2/js/world.js` 与各小游戏里创建 hero 的地方（`new Robe.RobeTex`、`hero_sit`、`hero_lian`）；资源 `v2/assets/hero_sheet.png` / `hero_sit.png` / `hero_lian.png` 及 mask。行囊换形象入口。
- **顺序：** **Zeno P0/P1 和签等之后的第一项**，不要拖到「后续」。约在全景地图之前或可并行（建议先做选角色，地图不依赖形象）。

### 3.15 常驻全景「地图」按钮 — 未实现（P1 UI，选角色之后）

- **现状：** 右上角有小地图 `#mini`，点开面板 `#map` 是场景列表+可点活动+「前往」，不是全景可缩放地图。没有 HUD 常驻「地图」标签。东院入口在代码里存在但极难发现（见 3.16），大地图上也不够显眼。
- **要改成什么：**
  - HUD 常驻「地图」按钮，与静音、离开同级；和「提示/互动键移到屏幕正上方」一起排，不挡免责、不挡「？」。
  - 打开 = 全屏或近全屏全景：手机双指缩放/单指拖；桌面滚轮缩放/拖动。可用现有五张地图缩略拼「山中全景」（不调 Agnes），地点相对关系：山门外在下、小院在上、东院在右、岔路口更下、道观在右路。
  - 明显闪烁标出玩家**位置和朝向**（`__world.hero`、`face`）。
  - 标注全部场景/地点名称和活动图标。未解锁（小屋 3 天、田 7 天）显示锁和「再登录 N 天」，不能传送。
  - 点已开放地点「带我去」：复用 `Game.goHot`；同图 A* 若尚未就绪可先直线/切图，A* 后再换。未去过的不传送（沿用现规），可带到通往该处的出口。
  - **东院入口要在全景上显眼标注**（发光/大字「东院 · 抄经堂」），这是 Muse 穷尽未找到的点。
  - 替代或整合原右上小地图，解决挡路牌（与原 P1-6 合并）。
- **验收：** 三尺寸截图打开的全景、闪烁的玩家标记、点地点出「带我去」、未解锁小屋的锁、东院入口醒目。建议 `shots/fix-1112-map-*`。
- **代码：** `v2/index.html` `#hud` `#mini` `#map` `#mapCv`；`v2/js/main.js` `openMap`/`renderMap`/`PLACES`/`goHot`；`v2/js/minimap.js`（尽量复用绘制）；`v2/js/maps.js`；`v2/css/style.css`。工时约 3–5 小时。
- **顺序：** 选角色之后，与 P1-1、P1-6、P1-7 合并做，避免改两次 UI。排在寻路批次之前也可以先切图引导。

### 3.16 寻路与东院入口（原 P0 寻路批次，已顺延）— 未实现

**东院入口核查结论（已写进 FIXPLAN，不要写成「未开放」）：入口在代码里存在且几何上可到达，但极难发现，视觉上也不像门。**

- 小院→东院：`maps.js` `court.hotspots` `id:'east'`，矩形 `(452, 552, 28, 28)`，标签「往东院 · 抄经堂」，`to:'east'`，出生 `(62, 522)`。位于**地图最右缘、钟亭正下方**。
- 通道被碰撞夹成约 **28 像素高**的横缝：钟亭东侧只剩 12 像素，角色体宽 14，**不能从钟亭东侧绕过**，只能从西边贴着钟亭下沿横着走。与 Dot E1、Muse 穷尽未找到一致。
- 月洞门画在**东院地图**上，小院这边看不像门。任务文案「穿过月洞门去东院走走」更让人找错。

分项：

#### P0-1 屋顶/门楼/亭顶/悬崖/瀑布不可走；门洞前后分层

- **现状：** 点击寻路是直线，可行走区域有漏洞，玩家能走上山门屋顶等（Hark 3、多家共识）。
- **要改成什么：** 这些区域不可走；门洞前后分层（人物走进门洞要被正确遮挡）。
- **验收：** 点山门/牌坊/亭顶不再上去。三尺寸截图。
- **代码：** `v2/js/maps.js` 各图 `blocks`；`v2/js/world.js` 碰撞、深度 `setDepth(h.y)`。
- **顺序：** 原 P0，现排在选角色和全景地图之后。仍是「很重要」，不要再往后拖太久。

#### P0-2 点走改 A* 绕障；不可达引到最近点 +「那里过不去」

- **现状：** `world.js` 里 `this.target={x,y}` 直线走，撞墙会 `stuck` 后放弃（wip 上若接近目标且有 `after` 会尝试触发）。没有 A*。
- **要改成什么：** 点地 A* 绕障；不可达走到最近可达点并 toast「那里过不去」。`Game.goHot` 和全景「带我去」要接上 A*。
- **验收：** 点被挡目标会绕行；不可达有提示；连点障碍不锁死输入（兼 P0-7）。
- **代码：** `v2/js/world.js` 点击与 `update` 里 `this.target`；可新建 `v2/js/path.js`。地图 `blocks` 在 `maps.js`。
- **顺序：** 与 P0-1 同一批。

#### P0-3 拓宽小院→东院主通道

- **现状：** 见上面 28px 横缝。
- **要改成什么：** 拓宽主通道（钟亭东/下方让出明显可走宽度），不要把钟亭变成可走屋顶。
- **验收：** 从小院能明显走到东院并进入，大地图东院变为已访问。
- **代码：** `v2/js/maps.js` `court` 的 `blocks` 与 `hotspots` `east`。
- **顺序：** 与东院入口视觉一起。

#### P0-4 东院入口发光门框 + 地面光斑 + 路牌

- **现状：** 无发光门框；路牌/小地图可能挡住或看不清。
- **要改成什么：** 小院这一侧程序绘制发光门框+地面光斑（呼吸动画，不调 Agnes）；路牌写清「→ 东院 · 抄经堂」，不要被小地图裁掉。全景地图也要显眼标注。
- **验收：** 不看攻略能找到并走进东院。`?debug` 可看热点框。
- **代码：** `v2/js/world.js` 或 `maps.js`（绘制）；`minimap.js`；路牌是 `world.js` 里 `this.signs`。
- **顺序：** 与 P0-3、P1-Map 一起更合适。

#### P0-5 NPC/动物碰撞；点 NPC/建筑自动走到互动位；距离阈值含贴身

- **现状：** 热点为矩形（wip 已改距离阈值并扩大道观热点）；点远处 NPC 不会自动走近（地图活动可以 `goHot`）。
- **要改成什么：** 碰撞半径合理；点 NPC/建筑自动走到合适位置并出互动按钮；贴身也要能互动。抄经堂等触发区校准。
- **验收：** 点 NPC 走到身前出对话；贴身按钮仍在；抄经堂能进。
- **代码：** `v2/js/world.js` `hots`/`trigger`/`npcs`；`v2/js/npc.js`、`maps.js`。
- **顺序：** 与 A* 同一批。

#### P0-6 钓鱼可触发：钓点木桩/浮标；栈道可走或去掉死端

- **现状：** 钓鱼小游戏本身可 `startMinigame('fishing')` 且 P1 已有完整反馈；世界里钓点是否好发现、栈道是否可走需再核。
- **要改成什么：** 钓点有木桩/浮标；栈道可走或去掉视觉死端。
- **验收：** 玩家能从院子走到钓点并进入钓鱼，不卡死。
- **代码：** `v2/js/maps.js` `court` 钓鱼相关热点；`v2/js/fishing.js`；`world.js`。
- **顺序：** 与寻路一批。优先级：先保证能走进去（Zeno 已能从菜单/测试进入）。

#### P0-7 卡住兜底（连点三次不动）

- **现状：** `stuck>18` 会清掉 target；wip 上接近时会尝试 `after`。仍可能在复杂障碍卡住。
- **要改成什么：** 丢弃无效目标、回合法位置、不可达给提示；连点不锁输入。
- **验收：** 对着障碍连点不会锁死。
- **代码：** `v2/js/world.js` `stuck` 逻辑。
- **顺序：** 并入 P0-1/P0-2。

**本批自测路径（三尺寸）：** 点山门不再上屋顶；点被挡目标绕行；不可达出「那里过不去」；从小院能明显进东院；点抄经堂出按钮；点 NPC 走到身前；能触发钓鱼。截图 `shots/v2m6/p0-*.png`。

### 3.17 其余 P1 界面与引导（原 17 条里除选角色、地图外）— 未做（顺延）

以下按 `FIXPLAN.md` 原文批次，选角色和全景地图已单列。做的时候与顶部 HUD 重构一起，避免改两次。

| 编号 | 现状 | 要改成什么 | 验收 | 代码 | 来源 |
|---|---|---|---|---|---|
| P1-1 | 提示和互动键在右下，易和免责挤一行 | 移到屏幕**正上方**；按钮不和免责挤 | 三尺寸按钮在顶、免责在底且不重叠 | `#act`、`#hint`、`#hud`、`style.css`、`main.js` `setAct` | 老板 A |
| P1-2 | 开局在山门外，易对着佛堂方向 | 开局在可选择去向的地图（山脚岔路口）+ 可跳过「今天想去哪」卡，带「带我去」 | 开局不直接对佛堂；能跳过；「带我去」能走 | `main.js` `enter` 出生；`maps.js` `foot`/`outer` | 老板 B |
| P1-3 | 首次 `#coach` 一次后消失 | 简单操作提示 + 常驻「？」帮助按钮；首次进区域一行提示（P1-15 并入） | 「？」随时可开 | `main.js` `coach`；新帮助面板 | 老板 C、Hark 7 |
| P1-4 | 提示写「空格互动」；代码里站上热点时空格/E/Enter **已调用** `Game.ui.act()` | 文案与行为一致：要么删误导文案，要么让玩家站进范围时空格明显有效 | 空格在热点上真能互动；文案不骗人 | `world.js` 约键盘处理；提示字符串 | Hark 5 |
| P1-5 | 小游戏中 `mgOpen` 会藏 HUD（静音在 HUD 里） | 钓鱼时至少保留静音和小地图（或等价入口） | 钓鱼过程能静音、能看小地图/地图 | `main.js` `mgOpen`/`mgClose`；`fishing.js` | Hark 2 |
| P1-6 | 小地图在右上，可能遮路牌；路牌可能被裁；金箭头无文字 | 小地图改左上或缩小；路牌屏内自适应；金箭头加文字。与 P1-Map 合并 | 路牌完整可见 | `minimap.js`、`world.js` signs | Hark 6、Muse |
| P1-7 | 行囊/大地图高度和滚动、关闭按钮曾「跟着走」 | 面板高度≤屏幕，内容可滚，标题和关闭固定 | 长内容可滚，关闭不动 | `#bag` `#map` CSS | Hark 4、Dot |
| P1-8 | 「离开」直接回登录页 | 二次确认 + 收尾小结卡（静坐多久、钓几条；P3 再补抄句、茶、「今日圆满」） | 离开有确认和小结，入口仍在（可取消） | `main.js` `exit`、`#btnExit` | Hark 11、Muse F2、Dot E4 |
| P1-9 | 重新进入总在默认出生（山门外） | 记上次位置；「继续上次位置 / 从山门（岔路口）开始」 | 选继续则回到离开处；存 localStorage | `main.js` `enter`；`Store` 新键如 `last_pos` | Hark 12 |
| P1-10 | 仓库无「玄诚」；NPC 是知了、阿墨、松云师父、明溪道长 | 引导人名与实际 NPC 统一 | 全文无过时名；回归确认 | `npc.js`、任务文案、`tasks.js` | 引导文案 |
| P1-11 | 打字机对话、欢迎语 | 点一下先补全再点才关；欢迎语不重复 | 连点不会直接关掉半句；欢迎只一次 | `npc.js` `Dialog`；`main.js` 欢迎 toast | Muse 等 |
| P1-12 | 静音已是「声音：开 / 声音：关」 | Hark 希望「取消静音」一类更直白；以现状再核，可改得更直白 | 文案随状态，三尺寸 | `main.js` `#btnMute`；`audio.js` `Sfx.setMuted` | Hark 10、Muse 已测现状 |
| P1-13 | 未解锁袍色有锁和「还差 N 天」，需确认点击必有提示 | 点击未解锁袍给出明确提示 | 点茶褐等有 toast | `main.js` `renderBag`；`robe.js` | Hark 9 前半 |
| P1-16 | 部分点位有活动但按钮不明显（Z6 已给道观光斑和「！」） | 有活动无按钮时放浮标；与钓鱼浮标同一套 | 靠近木鱼、药圃、钓点等有浮标 | `world.js` marks（已有「！」可复用扩展） | Muse |

**P1 自测总表见 FIXPLAN。** 截图 `shots/v2m6/p1-*.png`。优先级：老板点名的 P1-1/1-2/1-3 高，与地图按钮一起；其余随 HUD 重构。

### 3.18 P2 小游戏手感 — 未做（部分已被 P1 顺带改善）

| 编号 | 现状 | 要改成什么 | 验收 | 代码 |
|---|---|---|---|---|
| P2-1 钓鱼窗口与量条 | 咬钩已扩到 2 秒；成败已有结果卡；量条仍在屏幕右侧 | 量条移到**人物旁**并标明用途；窗口可再微调 | 能稳定钓到至少一次；量条三尺寸不被裁；成败有文案 | `fishing.js` 里 `#reelbar` 定位 |
| P2-2 扫叶手感 | 判定已放大、提示已改、扫完有结果；装饰叶/飞叶反馈可能还弱 | 首次提示已有；再弱化装饰叶、加强飞叶反馈 | 按提示能清完，装饰叶不误导 | `sweep.js` |
| P2-3 浮标 | 与 P1-16 合并，若已做只补漏 | 同 P1-16 | 补漏验收 | `world.js` |
| P2-4 成功短音效 | 部分成功已有 `Sfx.chime`/`catchJingle` | 成功瞬间统一短音效，不要漏 | 每种成功有短音且静音时无声 | `audio.js`；各 `finish`/`land` |

截图 `shots/v2m6/p2-*.png`。顺序：P1 之后，钓鱼可进入已满足。

### 3.19 P3 打磨与小结 — 未做

| 编号 | 现状 | 要改成什么 | 验收 | 代码 |
|---|---|---|---|---|
| P3-1 扫把悬空 | 银杏旁扫把可能悬空 | 扫把落地，对齐地面 | 视觉贴地 | `sweep.js` 或世界装饰 |
| P3-2 匾额/香炉旁字模糊 | 有反馈说模糊 | 提高可读（尽量不重绘、不调 Agnes） | 三尺寸能读 | 地图图或程序字 |
| P3-3 山门外师父对白 | 山门外 NPC 是**知了** `(312,432)`，松云师父在东院 | 走近必出对白（核热点）；文案克制，不新造僧职 | 站上去一定出对话 | `npc.js`、`maps.js` `outer` |
| P3-4 「行囊」改名「山中记」 | 按钮仍叫「行囊」 | 按钮、标题、教程、toast 全部改称「山中记」；换形象入口也在这里 | 全文统一 | `index.html` `#btnBag`；各文案 |
| P3-5 3/3「今日圆满」+「山中札记」 | 3/3 时 `Tasks.hit` 有一句 toast | 完成 3/3 出「今日圆满」+ 札记卡：静坐多久、钓几条、抄的句子、做的茶、撞钟等；与离开确认卡共用数据 | 3/3 与离开都能看到札记 | `tasks.js`；新面板；补存抄句、茶等到 localStorage |

截图 `shots/v2m6/p3-*.png`。顺序：P2 之后。

### 3.20 小屋（登录 3 天）与田（登录 7 天）— 只设计，未实现

排期：**必须在选角色完成之后**（FIXPLAN：Zeno P0/P1 → 男女角色 → 本批）。本轮不要插入。详细设计已在 `DESIGN.md`、`FIXPLAN.md` 文末。

- **现状：** 无小屋、无私人田。登录天数 `Store.recordLogin` / `Robe.days`、`?days=` 已可用。药圃种植与 `pointerWorld` 已修好，田应复用。
- **要改成什么：**
  - **满 3 天「我的小屋」：** 独立室内场景，入口在山中地图（建议小院后院东侧，避开东院窄道）。网格摆放/移动/收回，手机可拖可点选。装饰来自已有收集（鱼、茶、香囊、抄经条幅、观星等），不另做付费或抽奖。未解锁倒计时「再登录 N 天」；解锁仪式卡可跳过，存 `hut_seen`。存档 `hut_layout`、`hut_box`，不要覆盖药圃 `plots`。
  - **满 7 天「我的田」：** 6–9 格，按北京时间自然日生长，复用 `Dao.plotStage` 与 `Game.pointerWorld`，数据键 `field_plots`（与药圃分开）。收获可装饰小屋或送丹房。同样有倒计时和仪式卡 `field_seen`。
  - 累计登录日，断一天不清零。不写风水、功德、疗效。美术程序化或 `generate2dsprite`，不动 Agnes。
- **验收：** `?days=2` 见倒计时不能进；`?days=3` 仪式+能摆一件；`?days=7` 仪式+种一格，`?date=` 跨日可收。三尺寸。
- **代码（将新建）：** 如 `v2/js/hut.js`、`field.js`；`maps.js` 入口；`main.js` 解锁；复用 `dao.js` `plotStage`、`herb.js` 点击。工时约 12–16 小时（见 FIXPLAN 表）。
- **顺序：** 选角色和（建议）全景地图之后，因地图要画锁和「再登录 N 天」。

### 3.21 大悲咒音频 — 等老板文件，禁止绕过抖音

- **现状：** 抖音官方接口 403，已停止、**未绕过反爬**。游戏仍用程序合成/占位节奏（UI 已改成「制作中」）。`v2/audio/hum-candidates/` 有合成哼唱和 4 段真人候选（老板已否决那 4 段真人，**不要接入**）。`PROGRESS.md` 22:42 那次部署只是静态文件。
- **要改成什么：** **等老板把原文件交来**（本人录音或已授权文件）。交来后做成试听 mp3，按现有 chant manifest 接口接入，保留「AI 合成」或如实标注来源；经文文本只用已校验公版。不要用有版权的流行曲调。
- **验收：** 只在老板确认文件和试听后才改游戏引用。未确认前不换进 `muyu`/`zen`。
- **代码：** `v2/audio/chant/`、`chant.js`、`v2/audio/hum-candidates/README.md`。
- **顺序：** 后续，不阻塞前面功能。**不要写爬虫、不要绕过抖音风控。**

### 3.22 多人同在感 — 先写方案，不要直接做

- **现状：** 单机，进度只在本机 `localStorage`（前缀 `yq2_` / 测试 `yq2t_`）。无网络同步。
- **要改成什么：** 老板 D：同场景看到其他人走动/打坐、作揖/放灯，**不做聊天**。建议用 Cloudflare 免费额度（Durable Objects / WebSocket）。**先写方案给老板和 Zeno 定，不要直接实现。**
- **验收（方案阶段）：** 一份短方案：数据流、隐私（不暴露真实身份/精确位置以外的必要信息）、免费额度上限、失败降级为单机、不做聊天和社交压力。批准后再排期。
- **代码：** 尚无。将来可能是独立 Worker，不要写进旧项目。
- **顺序：** 后续。优先级：先写方案。

### 3.23 其它「后续」项（写进清单本轮不做）

| 项 | 说明 |
|---|---|
| 第一天养成：试做/火候/配方 | Dot E5。现有采菊→丹房已通。需单独设计，避免打卡压力。 |
| 袍色新解锁途径（钓鱼/打坐也能解锁） | Hark 9 后半。先有 P1-13 点击提示；改规则另议。 |
| 统一东院/静室画面质感 | Dot E8。可能动 Agnes，本轮不动。 |
| 东院「暂未开放」文案 | Muse 建议过。**不要加这句**——入口存在，应用视觉和寻路让人找到。 |

---

## 4. 代码结构导览

```
/workspace/healing-temple/
  v2/                    游戏源码（唯一要改的游戏）
    index.html           壳：HUD、行囊、地图、登录、结果卡、求签/今日一句、道观引导、免责 #disclaimer
    css/style.css
    js/
      store.js           localStorage、localDate、shanghaiHour、recordLogin、?days/?reset 前缀
      main.js            启动、HUD、结果卡、地图、goHot、daoGuide、enter/exit、pointerWorld
      world.js           大地图行走、碰撞、热点、「！」光斑、trigger、切图
      maps.js            MAPS：尺寸、blocks、hotspots、NPC、plots（court/dao/east/foot/outer）
      tasks.js           每日 3 事、Tasks.hit、Sit 累计静坐
      robe.js            袍色 TIERS 与 RobeTex
      dao.js             药圃、药材、丹房配方、今日一句、观星 lit、hour/isNight
      slips.js           小院纸签、签等、签文册
      fishing.js / herb.js / sweep.js / bell.js / taiji.js / dan.js
      muyu.js / zen.js / rain.js / jingshi.js / star.js / qin.js / copy.js
      chant.js           唱诵分段音频 + audioNote
      audio.js / music.js  Sfx、静音（主增益 0）
      npc.js             Dialog、NPC 数据
      minimap.js         小地图与金箭头
    texts/               已校验经文与星宿 JSON（改前看 sources 与 verify 脚本）
    audio/chant/         manifest + mp3；hum-candidates/ 未接入
    assets/              地图、英雄、精灵
    test/                Playwright：run_fix1112.js（P0）、run_fix1112_p1.js、run_slip_stamp.js、run_m*.js
    data/sources.md      素材与文本来源
  v2-deploy/build.py     打包：css/js 内联进 index.html，输出 dist/site + manifest
  FIXPLAN.md             去重后的修改清单（最全）
  DESIGN.md              设计说明（含小屋/田、签等）
  FEEDBACK.md            原始反馈（Hark/老板/Dot/Muse/Zeno）
  PROGRESS.md            每批部署一行
  review/zeno-review-2026-11-12.md  Zeno 验收原文
  HANDOFF-PROMPT.md      给接手 bot 的可复制开工指令
  site/                  旧项目产物，禁止改、禁止部署
```

脚本加载顺序见 `v2/index.html`（`store.js` 最先，`main.js` 最后；`dao.js` 在 `slips.js` 之前，运行时调用无妨）。

存档键前缀：正式 `yq2_`，URL 带 `?days=` 时改用 `yq2t_`（测试与正式互不影响）。

---

## 5. 本地运行与测试参数

本地静态服务（已有例子：`python3 /tmp/serve.py /workspace/healing-temple/v2 18940`）：

```bash
python3 -m http.server 18940 --directory /workspace/healing-temple/v2
# 打开 http://localhost:18940/
```

Playwright 在 `/workspace/healing-temple/test/node_modules/playwright`。必须**顺序**跑，不要并行多个浏览器。

```bash
cd /workspace/healing-temple/v2/test
node run_fix1112.js http://localhost:18940/          # P0 Z1–Z4
node run_fix1112_p1.js http://localhost:18940/       # Z5–Z8 + 回归，默认三尺寸
node run_slip_stamp.js http://localhost:18940/       # 签等
PREFIX=fix-1112-live- MOBILE=0 node run_fix1112_p1.js https://yunqi-shanzhong-v2.vercel.app/
```

URL 参数（可组合，如 `?reset&days=1&date=2026-11-12&hour=10`）：

| 参数 | 作用 | 实现 |
|---|---|---|
| `?reset` | 清掉当前前缀（`yq2_` 或 `yq2t_`）的 localStorage | `store.js` |
| `?days=N` | 测试模式：前缀改 `yq2t_`，登录天数视为 N（最小 1） | `store.js` `recordLogin`；袍色、小屋/田解锁都看这个 |
| `?date=YYYY-MM-DD` | 覆盖「今天」（上海日历日），用于求签、任务、药圃次日、签等 | `Dao.today`、`Slips.today`、`Tasks` |
| `?hour=H` | 覆盖小时（0–23），用于观星昼夜（夜：≥19 或 &lt;5） | `Dao.hour` / `isNight` |
| `?fastsit` | 静坐测试：1 分钟按约 1 秒算（禅堂/听雨/静室） | `rain.js`、`jingshi.js`（及 zen 若同样支持需核） |
| `?debug` | 地图上画出热点矩形 | `world.js` |

昵称在登录页填写。签等种子用这个昵称 + 日期。例：`云栖` + 2026-11-12 = 大吉；`山中客` = 小吉；`阿明` = 吉。

截图目录：`/workspace/healing-temple/shots/`（gitignore，已备份 Drive）。本批前缀 `fix-1112-`、`fix-1112-live-`、`zeno-review-1112-`。三尺寸：**1280×800 与 375×667 必测**，交付前补 390×844。真实鼠标点击/拖动，不要只用 evaluate 代替验收（测试脚本里钓鱼成功路径可用 `land()` 辅助，但规则和结果卡要真实看见）。

---

## 6. 构建与部署（只打 yunqi-shanzhong-v2）

```bash
python3 /workspace/healing-temple/v2-deploy/build.py
# 输出 v2-deploy/dist/（与 site/）、manifest.json（file/sha/size）
```

`build.py` 把 `index.html` 里的 css 和 js（`lib/` 除外）内联，其它 `assets/` `audio/` `texts/*.json` `lib/phaser.min.js` 原样复制。部署时：

1. 用 Vercel MCP `upload_file` 上传**有变化**的文件（按 SHA1；通常只有新的内联 `index.html`）。`requestBody` 为文件的 base64，`xVercelDigest` 为 sha1，`contentLength` 为字节数。大文件可用 `$file:` 指向纯 b64 文件。
2. `create_deployment`：`name`/`project` = `yunqi-shanzhong-v2`，`target` = `production`，`projectSettings.framework/buildCommand/outputDirectory` = null，`files` 为全部 110 个 `{file, sha, size}`（从 manifest 来，**不要手打 SHA**，上次手打曾 400 missing_files）。`forceNew=1`，`skipAutoDetectionConfirmation=1`。`requestBody` 也可 `$file:` 指向 JSON。
3. 轮询 `get_deployment` 直到 `readyState=READY`。生产别名 https://yunqi-shanzhong-v2.vercel.app/
4. **禁止**部署到 `yunqi-shanzhong`（旧项目），**禁止**绑定 `yanmeng.icu`。
5. 线上用 Playwright 再测 1280 与 375；`PROGRESS.md` 追加一行（北京时间、部署号、内容、截图路径）；commit+push；更新 Notion 部署史。

参考：`v2-deploy/deploy-p1s-body.json`（本批成功体）、`v2-deploy/deploys.txt`、`PROGRESS.md` 末行。

---

## 7. 硬约束（红线）

- **不动**旧项目 `yunqi-shanzhong`（线上 https://yunqi-shanzhong.vercel.app/，本地 `site/`）。
- **只**部署 `yunqi-shanzhong-v2`。不绑 `yanmeng.icu`，不花钱、不充值、不买额度。
- 原创虚构「云栖小院」「青崖小观」，不用任何真实寺观名，不做造像特写；不做僧侣/道士角色服饰（访客风）。
- 经文只用 CBETA / 维基文库核对过的公版（`v2/texts/verify.py`、`tools/verify_sutras.py`、`v2/data/sources.md`），不凭记忆写经文。
- 不算命、不论吉凶解读、不谈功德、不承诺疗效或心理治疗。观星只认星，不做占星。签等**只**「吉」「小吉」「大吉」，不写预测。
- 页脚常驻：「仅供放松，非宗教服务或心理治疗」（`#disclaimer`）。纸签底栏：「纸签寄语，仅供放松」。不要把「不论吉凶」加回去当卖点（已按老板要求去掉）。
- 第一次点击后才出声（AudioContext 解锁）；静音覆盖全部声音；静音和「离开」常驻（离开可加确认但入口要在）。
- 不用 TTS、不用寺庙实录、不用有版权流行旋律。大悲咒等老板文件，不绕过抖音反爬。
- 三尺寸自测再上线。Playwright 不要并行。
- 美术：Agnes 累计已 39 次，**尽量不用**；如需生图，优先 Gemini / agy，并先在 `PROGRESS.md` 记下再做。
- 不对外发消息（不替老板发 X/邮件/公开帖）。Drive 文件夹不要公开分享。仓库保持 private。
- 进度只存在玩家本机 localStorage。

---

## 8. 制作中用到的 skill 与工具

只列实际用过或接手时应当加载的。加载时机：在开始对应工作之前用 Skill 工具读全文。

| Skill / 工具 | 用在哪 | 接手何时加载 |
|---|---|---|
| `phaser-gamedev` | 全游戏 Phaser 3.90 场景、输入、相机 | 改任何游戏代码前 |
| `generate2dmap` / `generate2dsprite` / `generate2dmedia` | 地图与精灵流程（历史制作；选角色应优先走 sprite 流程） | 做新形象、新地图、新室内前 |
| `vercel-cli` / `deployments-cicd` | 了解部署概念；实际用的是 **Vercel MCP** `upload_file` + `create_deployment` | 部署前 |
| `verification-before-completion` / `verification` | 上线前三尺寸与回归 | 准备宣称完成前 |
| `systematic-debugging` | 点击坐标、时区、计数等 bug | 排查时 |
| `source-control` | 私有 GitHub 提交推送 | 提交前 |
| `code-changes` | 改代码习惯 | 改代码前（若适用） |
| Playwright | `v2/test/*.js`，路径见上 | 每批自测 |
| Vercel MCP | 只打 yunqi-shanzhong-v2 | 部署 |
| Notion MCP | 交接页 | 更新部署史 |
| Google Drive MCP + cursor `UploadFile` | 大文件备份（MCP `create_file` 的 base64 上限约 1MB，大 zip 用 `UploadFile`） | 备份 |
| GitHub（`gh` / origin） | `yanmeng0113-ctrl/shanzhong-banri` | 推送 |
| ffmpeg | 历史音频裁剪与响度；本批未用 | 处理老板音频时 |
| Agnes | 历史累计 39 次；**本批 Zeno 修复禁止调用**，之后也尽量不用 | 仅当 Gemini/agy 与程序化都不够，且老板规则允许，并先记 PROGRESS |

未核实/制作时未使用：agy、Gemini、OpenRouter（调研过，当时无额度或未用）。接手若生图，优先试 Gemini/agy，不要先开 Agnes。

---

## 9. 部署史（游戏，仅 v2）

| 时间（北京） | 部署号 | commit | 内容 |
|---|---|---|---|
| 2026-11-11 15:21–22:42 | 见 `v2-deploy/deploys.txt` | 早期 | M4–M5，见 PROGRESS |
| 2026-11-12 11:23 | `dpl_FewssMJDiJ2TVD8bDcdVaktLHKxL` | `a0019d4` | Zeno P0（药圃、扫叶、求签、时区） |
| 2026-11-12 11:40 | **`dpl_9rNGjgS6u9rxyFwHj4zxa7oXYBxD`**（当前生产） | **`56c3bb4`** | Zeno P1 Z5–Z8 + 回归 + 签等印章 |

中间有过一次仅 P1、当时尚未含印章的部署 `dpl_2UAct59GdG2ZnRn3jExQ36Ya71kC`，已被当前生产取代。

---

## 10. 接手后第一件事

1. 读本文件和 `HANDOFF-PROMPT.md`，clone / 拉取 `main` 与 `wip-1112`，本地跑起来对一下线上（应与 `56c3bb4` 一致）。
2. 在 `wip-1112` 上从 **男女角色 + 多套形象** 开始，不要重做 Z1–Z8 和印章。
3. 每批：改代码 → Playwright 顺序三尺寸 → 截图 `shots/fix-1112-*` → 仅部署 yunqi-shanzhong-v2 → 线上复测 → PROGRESS 一行 → 推 **wip-1112**（上线再按老板指示合并/部署）→ 更新 Notion。
4. 阻塞报 Zeno；真机复验（微信内置浏览器 + iOS Safari）等 Zeno 通过后再请老板。
