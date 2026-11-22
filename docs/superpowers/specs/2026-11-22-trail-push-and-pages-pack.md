# 林下小径首版 · 推送与 Pages 静态包说明（2026-11-22）

性质：交付整理与仓库推送记录。不是上线完成声明，也不能宣传验收通过。

## 授权与范围
老板 t81u：「你执行修复，然后上传到仓库以及部署，我安排人来审核。」
- 推送到私有仓库 `https://github.com/yanmeng0113-ctrl/shanzhong-banri` 的 feature 分支 `feat-trail-combat-20261121`。
- 准备独立 Cloudflare Pages 项目 `yunqi-shanzhong-v2-play` 的静态 ZIP（不是 Vercel）。
- 不改域名 DNS、不覆盖 Vercel 正式站、不 force-push、不改 main、零新增付费。
- 本轮由父协调 Dashboard ZIP 上传，执行侧先完成验证、提交、push 与可部署包，不在此文件声称已发布。

## 已提交内容（相对本分支）
- 后山「林下小径」玩法：`v2/js/trail.js`、山脚入口与小屋摆件接线、`v2/assets/trail/` 运行素材。
- 生成脚本与原图/精灵表：`v2-art/generate_trail_map.py`、`v2-art/generate_trail_creatures.py`、`v2-art/trail-preview/`、`v2-art/trail-sprites/`（PNG/图鉴总览/自检文本；两个交付 ZIP 受仓库既有 `*.zip` 忽略规则，不入库，内容与目录内精灵表一致）。
- 设计、计划、试玩清单与本说明：`docs/superpowers/` 下 2026-11-21 诸篇。
- 契约测试：`v2/test/test_trail_combat.js`，以及入口提示相关既有测试修订。
- 构建脚本：`v2-deploy/build.py` 现按仓库根相对路径运行；能剥掉 index 里 `?v=` 缓存参数；清单补入山脚院门图与山径四张图。
- 原批准三项修复基线的未提交验收记录：`PROGRESS.md` 11-19 / 11-20 条目（只追加本条，不改写旧文）与 `review/accept-fix-2026-11-19.md`。

## 测试（提交前）
- 纯逻辑：`node --test v2/test/test_*.js` → 644/644。
- 构建：`python3 -m unittest v2-deploy.test_build` → 15 通过 / 2 跳过（Windows junction）/ 0 失败；`python3 v2-deploy/build.py` 可在当前目录复现。

## 验收边界（不可虚报）
已通过：纯逻辑 644/644；上一轮 GUI 已确认显示缩放、镜头跟随、Boot 文字消失、WASD 可见。
未通过、需审核人亲手验：play1 交互新修复（准备态 / 开始探险 / 继续探路 / 预警带 / 命中反馈 / 行装暂停）、手机尺寸、真实触屏、微信内置浏览器、完整 GUI 通关、真机包体。安排审核不等于上述项目已经通过。

## 静态包
官方构建产物在 `v2-deploy/site/`（css/js 除 Phaser 外内联，该目录被 gitignore）。
给 Cloudflare Pages Direct Upload 的包是「index 在 ZIP 根目录、资源保持相对路径、不内联」的静态 ZIP，路径与哈希写在仓库外的 `/workspace/accept-fix-20261121/` 追溯清单中，须与本分支提交一致。不含 `.git`、`node_modules`、密钥、用户存档、未引用心经母带、测试目录与 v2-art 历史源。

## Git
分支：`feat-trail-combat-20261121`。不改 main。与 `github/main`（44e4e76，2026-11-13 合并 wip-1112）历史分叉，本分支从既有本地修复线继续，不从旧远端重做。
