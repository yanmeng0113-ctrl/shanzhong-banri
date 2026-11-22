# 2026-11-19 验收补记（家园门楼后对话键盘与国内试玩路径）

本文只记录已观察结果和资源边界，不是国内网络或真机通过证明，也不改写既有测试计数。

## 对话键盘与桌面验收

- 产品提交：`f1289e3762fb290c52c0e1250b793c0d1161597d`（分支 `accept-fix-20261119`，基于 `25c90d92`）。仅改 `v2/js/npc.js`，并新增 `v2/test/test_dialog_key_input.js`。
- 独立预览：`dpl_FEApFim7zTJSNCVYHSg5d6tEG2vc`，READY（2026-11-19 22:55:56 Asia/Shanghai），target=null。
- 完整预览 URL：https://yunqi-shanzhong-v2-2ow3btzde-yanmeng0113-1576.vercel.app/
- 桌面浏览器实测（本轮明确回报）：中间句出全并出现 ▼ 后 Space 翻页通过；末句 ■ 后 Enter 关闭通过；鼠标点对话框通过；Esc 关闭通过。
- 自动测试：仓库根目录 `node --test v2/test/test_*.js` **600 通过 / 0 失败**。此数不改写。
- 未测：浏览器长按是否连跳；手机真机；国内网络与微信内访问。
- 此前同一验收线上，田地点 (689,426) 种下薄荷、小屋 (960,675) 摆放纸签已通过，未再改这两项。
- 生产未动。别名回读仍为 `dpl_BEi7K6BuLUYHc2qbLQQrS4G26ZS6`：
  - https://yunqi-shanzhong-v2.vercel.app/
  - https://yunqi-shanzhong-v2-yanmeng0113-1576.vercel.app/

## 移动 CSS / 触控：已有测试，不是手机实测

只读核对现有源码与 Node 测试，不能当作真机或微信验收。

- CSS 断点主要是 `max-width:699px`（HUD 紧缩、toast、药圃选择、地图列表）和 `min-width:700px`（小地图、地图画布、活动选单）；另有 `min-height:560px` 小地图定位、`prefers-reduced-motion`、`env(safe-area-inset-top)`、`100dvh`。
- `touch-action:none` 用在 `html/body`、全景地图、琴区；卡片/背包/札记等为 `pan-y`。
- 已有布局单测会带 375 / 390 视口，例如 `test_fishing_layout.js`（1280×800、390×844、375×667）、`test_qin_framing.js`（含 375×637、390×814）、`test_p0_world_coordinates.js`（375 几何）。`test_act_race.js`、`test_guide_interaction.js` 覆盖 pointer 按下/取消，不是真实触摸屏。
- 历史 PROGRESS 中的 375/1024 浏览器回归是模拟触摸或桌面视口，记录本身已写明非真机。

## 国内免费试玩：已有资源与边界（只读）

依据 11/18 交接与现状盘点、以及本轮官方 connector 只读查询。不买服务、不改 DNS/别名、不覆盖 production、不新注册、不新开权限、不再请老板重复腾讯扫码。海外请求 200 不能当作国内通过。

- **腾讯云 / CloudBase / EdgeOne：** 无已连接官方 connector。`shanzhong-current-state-2026-11-18.md` 写明国内部署按指示暂缓，当时未登录、未继续查腾讯云。交接记录也写明当时没有腾讯控制台可用工具、没有已创建的国内试玩部署。先前 QR 登录暂停，本轮不恢复扫码。
- **Vercel（已连接团队 yanmeng0113-1576 / `team_hpWoSvs7Thk3khk7L8MGaVK8`）：** 仅两项目 `yunqi-shanzhong-v2`、旧项目 `yunqi-shanzhong`。`list_domains` 无自有域名；项目域名只有 `*.vercel.app` 官方别名。独立预览已存在（上节 URL），未设访问密码。Vercel 文档指出 `.vercel.app` 在中国大陆可能受限，这不能单独定为本次朋友打不开的原因，也不能用海外探测代替国内实测。
- **Cloudflare（已连接 `yanmeng0113@gmail.com`，账号 `61bd2de137fced5a77b65ccee038782c`）：** 免费站 `yanmeng.icu`（active，Free Website）。现有 DNS 均被其他用途占用：apex 与 `www` 指向既有 A 记录；`n2` / `node` 指向既有 Cloudflare Tunnel。Workers 脚本列表为空。Pages 接口返回 403，当前连接缺少 `page.read` / `page.write`，因此不能盘点或部署 Pages。按指示不申请新权限，也不改该域名 DNS。

当前**没有**已经跑在国内节点、且不改旧服务的现成游戏副本可直接启用。部署文件沿用上次预览清单即可，本轮不另发新部署，待决定。

## 请决定的最小下一步

1. **先做国内网络验证（推荐，无需新账号/新权限）：** 请人用国内网络（最好同时试浏览器和微信内）打开  
   https://yunqi-shanzhong-v2-2ow3btzde-yanmeng0113-1576.vercel.app/  
   回报能否进入欢迎页（能开 / 超时 / 空白 / 被拦截）。若能开，不必新部署，继续补手机与长按验收即可。
2. **若国内打不开：** 再决定是否允许给现有 Cloudflare 连接补授 Pages 读写，以便在不改 `yanmeng.icu` DNS 的前提下建独立 `*.pages.dev` 试玩副本；成功后仍须国内网络复验，不能默认 pages.dev 在大陆一定可用。
3. **腾讯云路径：** 在不再扫码、也没有已授权控制台的前提下不可执行。不要把「再扫一次码」列为默认动作。


## 2026-11-20 独立 Cloudflare Pages 试玩部署与海外 HTTP 抽查

Dashboard Direct Upload 已完成，官方 API 回读：

- 项目：`yunqi-shanzhong-v2-play`（id `caccc106-f535-4689-8f49-b175f6fe207a`）
- 部署 ID：`a43518b2-d2b6-47ca-b6f8-bc60373465e5`
- 状态：`latest_stage.name=deploy`，`status=success`（创建 2026-11-20 13:01:48 Asia/Shanghai，完成 13:01:49）
- 环境：该独立项目的 `production` 槽，不是 Vercel 正式站，也未改官方生产别名
- 项目 URL：https://yunqi-shanzhong-v2-play.pages.dev
- 部署专属 URL：https://a43518b2.yunqi-shanzhong-v2-play.pages.dev
- 触发：ad_hoc，branch `main`，无 git commit（符合 Direct Upload）
- 未添加自定义域 / alias；未改 `yanmeng.icu` DNS；Vercel production 仍为 `dpl_BEi7K6BuLUYHc2qbLQQrS4G26ZS6`

对照本地 `f1289e3762fb290c52c0e1250b793c0d1161597d` 的 167 文件包，于 13:03–13:04 Asia/Shanghai 从 box 海外出口做只读 HTTP 抽查（并发 6，每个文件流式比对 SHA256，大音频不重复下载）：

- 站点根 `/` 与 `/index.html`：200，`text/html; charset=utf-8`，11747 字节，SHA256 与本地一致
- 167/167 全部 HTTP 200；0 个 404；0 个 HTML fallback；167 个字节与 SHA256 均一致
- 关键文件：`lib/phaser.min.js` 1196122 字节 `application/javascript`；`js/npc.js` 4915 字节 `application/javascript`，sha256 `c4d0cb214679e4a1e54d1fb28a5a75eee361c4c4670bd03e48bafb2a3865d66d`；`audio/bgm/kongshan-gui.mp3` 6834512 字节 `audio/mpeg`，以及 `dabei-loop.mp3`、`outer-loop-v1.mp3`、`home-loop-v1.mp3`、`copy-loop-v1.mp3`、`audio/ambient/rain-loop.mp3` 均通过
- 非失败备注：`third-party/pixelfx/LICENSE` 内容一致但未返回 Content-Type
- 原始记录：`/workspace/accept-fix-20261119/pages-http-spotcheck-20261120.json`

浏览器已见到欢迎页准备就绪，但未填昵称、未进入游戏，本 URL 上的玩法（含已通过的桌面键盘四项）未在此站复测。自动测试计数仍为 **600 通过 / 0 失败**，此数不改写。

### 仍未验证

- 国内网络与微信内访问（本次 box 海外 HTTP 200 **不能**当作国内通过；先前 Vercel 预览国内已超时，不要再试旧 `.vercel.app` URL）
- 手机真机
- 浏览器长按是否连跳



## 2026-11-20 13:08–13:12 国内打开确认与桌面浏览器验收

- 13:08 老板本人答复「可以打开」。记为国内访问用户确认通过。答复未明确是浏览器、微信或双端都开，因此微信内访问与手机适配不可标通过。
- 13:12 桌面浏览器在新 Pages 站做验收 1120（隔离昵称，实际进入并走到知了）：
  https://yunqi-shanzhong-v2-play.pages.dev/?dev&days=21&hour=7&date=2026-11-20
  - Space 中句翻页：通过
  - Enter 末句关闭：通过
  - 鼠标推进对话：通过
  - Esc 关闭：通过
  - Space 长按：在 `keyboard.down` 期间连续读取，再 `keyboard.up` 观察，只翻一句，无继续连跳、无自动关闭。不虚构按住时长。
- 以上仅为测试用电脑的桌面浏览器结果，不是手机真机。
- 167 文件已在海外 HTTP 抽查中全部校验，见上节；自动测试计数仍为 **600 通过 / 0 失败**，此数不改写。
- 结论：可开放国内网页试玩。这不是手机或微信的全量正式验收。

### 本轮之后仍未验证

- 微信内访问（国内「可以打开」未区分渠道）
- 手机真机与手机适配

## 2026-11-20 三修桌面浏览器实测与钓鱼开图暂停核查

产品提交：`817a88ed5a203e2e56af288d76c2369b5db71743`（分支 `accept-fix-guide-map-rain-20261120`）。本轮测试提交：`3818fe1`（仅 `v2/test/test_fishing_map_pause.js`）。未改 `v2/js/*` 玩法源码，未改 6 秒起竿窗口，未部署，未 push，未改 DNS/Vercel/线上 Pages production。

### 父回报的桌面浏览器结果（已捕获，可记通过）

- 新客顺序：先行动引导，再今日小事；琴亭/抄经操作提示写明字块或琴弦位置：通过
- 听雨中用地图一键转到钓鱼：通过，不出现失败结果卡
- 只关地图（不换活动）：听雨计时由 00:06 继续到 00:08：通过
- 不限时听雨约 4 秒起身：标题中性，说明为实际 5 秒，点「好的」离开，少于 60 秒无每日勾：通过
- 自然坐到 66 秒起身：有每日勾：通过
- 5 分钟定时自然结束：标题「时间到了」：通过
- 对话 Space / Enter / 鼠标 / Esc / 长按：通过

以上是桌面浏览器结果，不是手机真机，也不是微信内访问。

### 明确未捕获，不能标通过

- 钓鱼已咬钩（浮漂下沉、出现「起竿」）后，开关地图时 6 秒倒计时是否暂停、关图后是否按剩余时长恢复：浏览器两次错过 6 秒起竿窗口，本项未验。
- 微信内访问
- 手机真机与手机适配
- 现网 Cloudflare Pages production（`a43518b2` / https://yunqi-shanzhong-v2-play.pages.dev）仍是修复前的 `f1289e37` 副本，不能当作三修已上线验收。

### 只读核查（代码与 Phaser 3.90，不是浏览器通过）

- 咬钩窗口仍是 `FishingScene.bite()` 里 `this.time.delayedCall(6000, …)`，超时文案「这次没赶上起竿，鱼儿游走了」。未改 6000。
- `Game.pauseMinigame('map')` 调用 `scene.scene.pause()`。Phaser 3.90 中 PAUSED=6、RUNNING=5，SceneManager 只对 `status > START && status <= RUNNING` 的场景 `step`；暂停后 Clock 不 `update`，倒计时冻结，`resume` 后按剩余 `delay - elapsed` 继续。
- 多次只开关地图不会新建第二个 6 秒计时器；失败走 `miss()`，不调用 `Tasks.hit('fish')`。
- 地图选新活动走本补丁 `concludeActivityForTravel()` → `endMinigame()` → `sc.stop('Fishing')` → `cleanup()` 移除 `_bt` / `_prebite`，迟到回调不应再弹失败卡。
- 旧单测 `test_fishing_bite_window.js` 只覆盖 6 秒窗口与起竿取消计时，不含开图。`test_loading_intent.js` 只断言开图会 `pause` 钓鱼场景，不推进咬钩计时器。

### 新增回归测试实际输出

仓库根目录执行 `node --test v2/test/test_fishing_map_pause.js`（2026-11-20 14:20:27 CST）：

```
✔ 咬钩后开地图，墙上时间经过不判失败，关图后剩余时长继续，满 6 秒未操作才失败 (8.191098ms)
✔ 多次开关地图不重复计时、不提前失败、也不发钓鱼奖励 (2.190631ms)
✔ 关图后仍可在剩余窗口内起竿，且旧计时器不会再判失败 (1.608664ms)
✔ 地图选新活动会清掉旧咬钩计时，迟到的时间不会再弹出失败卡 (2.306881ms)
ℹ tests 4
ℹ pass 4
ℹ fail 0
ℹ duration_ms 74.611812
```

完整单测 `node --test v2/test/test_*.js`：**620 通过 / 0 失败**（三项修复后为 616，本轮 +4）。历史记录中的「600」不改写。原始输出：`/workspace/accept-fix-20261120/test-fishing-map-pause-output.txt`。

未发现需改产品源码的缺陷，167 文件预览包不必重建，仍用：

- `/workspace/accept-fix-20261120/preview-guide-map-rain/`
- `/workspace/accept-fix-20261120/yunqi-shanzhong-v2-guide-map-rain-preview.zip`

### 桌面再验：钓鱼咬钩开关地图（父用浏览器用）

不要用 file://。本地可：

```
cd /workspace/accept-fix-20261120/preview-guide-map-rain
python3 -m http.server 8765 --bind 127.0.0.1
```

打开 `http://127.0.0.1:8765/?dev&days=21&hour=7&date=2026-11-20`（或继续用已能打开的同一预览包）。建议隔离昵称；本项不必 `?reset`。

步骤与定位信号：

1. 进入游戏并走到云栖小院池塘，开始钓鱼。定位：`Game.mg === 'fishing'`，`window.__fishing` 存在，左上规则里有「6 秒内点『起竿』」，按钮为「抛竿」。
2. 点「抛竿」，等提示从「静静等待」变为「浮漂轻轻晃了，留意下沉再起竿」，再变为「浮漂下沉了！马上点『起竿』」。定位：`__fishing.state === 'bite'`，按钮变为「起竿！」（`#mgBtnRow button[data-id="hook"]`），浮漂旁有「!」。此时必须立刻进行下一步，窗口只有 6 秒。
3. **暂停**：马上点活动栏「地图」（`#mgMap`）。地图打开后保持至少 8 秒（超过原 6 秒窗口）。预期：`__fishing.state` 仍为 `bite`，`#result` 仍隐藏，不应出现「这次没赶上起竿，鱼儿游走了」。控制台可看 `__fishing._bt.elapsed` 在开图期间不再增加（若该字段仍在）。
4. **恢复**：点地图关闭（`#map .x`）。预期：仍停在咬钩、仍显示「起竿！」。若开图前只过了约 1–2 秒，关图后应还能起竿进入收线（`state === 'reel'`，出现拉力绿框）。若故意不再点起竿，失败应发生在「剩余时长」之后，而不是关图后立刻失败；总的有效倒计时仍是 6 秒（开图占用的墙时不计入）。
5. **多次开关**：再抛一竿至咬钩，开图约 2 秒再关，再开约 2 秒再关，期间不应提前失败，也不应弹出钓鱼成功或重复失败卡。
6. **换活动清计时**：再抛一竿至咬钩，开地图后点另一活动（例如撞钟）。预期：一次出发、地图收起、离开钓鱼，不弹「没赶上起竿」失败卡；之后即使再等 10 秒以上，也不应再冒出刚才那杆的失败卡。

若第 2 步两次都没赶上下沉后的 6 秒，该项仍算未捕获，不要标通过。


## 2026-11-20 14:25 北京时间：咬钩地图浏览器补验
本地预览隔离昵称“本地修复验收1120A”：可见咬钩后开图至少8.5秒，关图仍能起竿进入捉鱼操作；后续绿框操作失误不属咬钩超时。再次咬钩开图改去钟亭，进入撞钟后观察8.5秒未出现旧钓鱼失败卡。未读取或伪造内部状态。三项主修复及本关联项桌面验收通过；自动测试620/0。产品提交817a88ed，补测试3818fe1。未部署，现网Pages仍f1289e37；手机/微信/真实触屏未验。
