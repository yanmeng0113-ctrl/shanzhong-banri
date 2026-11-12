# 山中半日 · 给接手 bot 的开工指令

把下面四节原样当作你的任务说明。先读完再动代码。更细的「现状 / 要改成什么 / 验收 / 代码 / 顺序」在仓库根目录 `HANDOFF.md` 和 `FIXPLAN.md`。时间用北京时间（Asia/Shanghai）。

---

## ① 材料位置

**仓库与分支**

- GitHub 私有仓库（必须保持 private）：https://github.com/yanmeng0113-ctrl/shanzhong-banri
- 账号：`yanmeng0113-ctrl`
- **`main`**：commit `56c3bb4`（加上随后的交接文档提交）。**等于当前线上代码。**
- **当前生产部署**：`dpl_9rNGjgS6u9rxyFwHj4zxa7oXYBxD`（Vercel 项目 `yunqi-shanzhong-v2`）
- **线上地址**：https://yunqi-shanzhong-v2.vercel.app/
- **`wip-1112`**：从上述 main 拉出的开发分支。未完成功能（从「男女角色」起）的代码只提交到这支，不要擅自合并进 main。Zeno Z1–Z8、回归、签等印章已经在 main 和线上，不要重做。
- 更早一次仅含 P0 的部署 `dpl_FewssMJDiJ2TVD8bDcdVaktLHKxL`（commit `a0019d4`）已被当前生产取代，不要把 main 回退到 P0。

**本机路径**

- 源码工作区：`/workspace/healing-temple/`（若你在新环境，clone 到任意目录后把下文路径换成你的根目录）
- 游戏源码：`/workspace/healing-temple/v2/`
- 构建脚本：`/workspace/healing-temple/v2-deploy/build.py`
- 测试：`/workspace/healing-temple/v2/test/`（Playwright 在 `/workspace/healing-temple/test/node_modules/playwright`）
- 截图：`/workspace/healing-temple/shots/`（不入库，在 Drive）
- 旧项目产物（禁止改、禁止部署）：`/workspace/healing-temple/site/`，Vercel 项目名 `yunqi-shanzhong`

**Vercel**

- 只允许部署的项目名：`yunqi-shanzhong-v2`
- 项目 id：`prj_KEIjU18KtfYlpQdnOdnGh2jctrbv`
- teamId：`team_hpWoSvs7Thk3khk7L8MGaVK8`
- 用 Vercel MCP 的 `upload_file` + `create_deployment`（不要用手敲 SHA；`files` 从 `v2-deploy/manifest.json` 生成）。成功范例：`v2-deploy/deploy-p1s-body.json`。

**Notion**

- 交接页：https://www.notion.so/41605e0e0c4681f9a746ef1e13cb01e1
- 每批上线后更新「部署历史」和待办；详细条目以仓库 `HANDOFF.md` 为准。

**Google Drive（「山中半日」，不要设公开分享）**

- 根文件夹：https://drive.google.com/drive/folders/1rN-fusMgq6dq33WlvZLSrKo2G8OGP-Pn
- 已有子文件夹（2026-11-12 上午备份）：
  - `shots/`（id `1kgjpWHZPhm7YjGoJKDX8bxyBBoG21o3C`）：历史截图 zip
  - `research-audio/`（id `1PPej9f3lKx6CKo9YaFPV1miSpv_3OCMR`）：调研与原始录音备份
  - `art-originals/`（id `1u6DBBTjGSRmm9gz0W9-ylE--lUwbIUv2`）：未入库美术原图
  - `README.txt`（id `16V5hRVCfsNshYJpuV_re9bl5XOhoq5QH`）：对应关系说明
- 2026-11-12 下午紧急交接追加（子文件夹 `2026-11-12-handoff`，id `1wfEvxOfZY-OeFbYXyN-CihzNG6rWw3sq`）：https://drive.google.com/drive/folders/1wfEvxOfZY-OeFbYXyN-CihzNG6rWw3sq
  - `README.txt`：本批文件清单、字节数与如何拼回完整工作区
  - `HANDOFF.md`：完整交接手册
  - `HANDOFF-PROMPT.md`：本指令（可复制给 bot）
  - `2026-11-12-handoff-shots-fix1112.zip`（50052252 字节）：本批最新截图 227 张（`shots/fix-1112-*`、`fix-1112-live-*`、`zeno-review-1112-*`），用途是验收对照。更早的完整历史截图在父文件夹 `shots/`
  - `2026-11-12-handoff-audio-v2.zip`（7517662 字节）：`v2/audio` 全套（含 `chant/` 与 `hum-candidates/`；哼唱与已否决的真人候选不要接入游戏）
  - `2026-11-12-handoff-art-originals.zip`（90692379 字节）：当时本地 `v2-art` 美术原始/工作素材
  - `2026-11-12-handoff-repo-snapshot-git.zip`（72711424 字节）：当时 `.git`（`origin/main` = `195b373` 或本文件更新后的交接文档提交；`origin/wip-1112` 在其后）。游戏代码提交仍是 `56c3bb4`
  - `2026-11-12-handoff-repo-snapshot-src.zip`（62940648 字节）：工作区源码快照（排除 `shots`、`research-audio`、`v2-art`、`v2/audio`、`v2-deploy` 的 b64/site/dist、`node_modules`、`.venv`、`.env`、密钥）。与 git zip 解压到同一 `healing-temple/` 即可对照
  - `2026-11-12-handoff-repo-snapshot-testdev.zip`（55289484 字节）：`v2/test/dev` 本地测试截图
  - 说明：UploadFile 上限 100 MB，无法上传单一 915 MiB 完整包。把上述 zip 与父文件夹已有的 `shots/`、`research-audio/` 合在一起，即等于当时完整工作区（已排除 node_modules 与密钥）。`v2-deploy` 的 b64/site/dist 可用 `python3 v2-deploy/build.py` 重建

**必读文件（仓库内）**

- `HANDOFF.md`（总表）、`FIXPLAN.md`（去重清单）、`DESIGN.md`、`FEEDBACK.md`、`PROGRESS.md`、`review/zeno-review-2026-11-12.md`、`v2/data/sources.md`

---

## ② 开工前加载的 skill 和连接器

在开始对应工作之前，用 Skill 工具加载全文，不要只凭记忆。

| Skill | 用途 | 何时加载 |
|---|---|---|
| `phaser-gamedev` | Phaser 3.90 场景、输入、相机、动画；本游戏全部玩法都在这套上 | **改任何游戏代码之前** |
| `generate2dmap` | 2D 地图生成与处理流程 | 改地图或做全景拼图/东院门框之前（优先程序绘制，不调 Agnes） |
| `generate2dsprite` | 精灵表、掩码、四向走与坐姿帧；选角色应优先走此流程或程序化换色 | **做男女多套形象之前** |
| `generate2dmedia` | 2D 美术总流程 | 需要新图或后处理时，与上两项一起 |
| `vercel-cli` | Vercel 部署概念与注意事项 | 部署前（实际操作走 MCP，见下） |
| `deployments-cicd` | 部署与生产环境纪律 | 部署前；只打 `yunqi-shanzhong-v2` |
| `verification-before-completion` | 完成前必须用证据验收，不能只改代码就宣称完成 | **准备说「已修」或准备上线之前** |
| `systematic-debugging` | 按证据排查（点击坐标、时区、计数等） | 遇到 bug 时 |
| `source-control` | GitHub 私有库提交、分支、推送；不要把 wip 擅自合进 main | 提交和推送之前 |

**连接器与工具（用已接好的，不要另花钱开通）：**

- **GitHub**（`gh` / git origin）：拉取、在 `wip-1112` 上推送。仓库必须 private。
- **Vercel MCP**：`upload_file`、`create_deployment`、`get_deployment`。项目名只允许 `yunqi-shanzhong-v2`。
- **Google Drive MCP** + 大文件用 cursor 的 `UploadFile`（Drive MCP `create_file` 的 base64 大约只能 1MB）：备份截图和 zip；文件夹不要公开分享。
- **Notion MCP**：更新交接页部署史和待办。
- **Playwright**：`/workspace/healing-temple/test/node_modules/playwright`，脚本在 `v2/test/`。必须顺序跑，不要并行开多个浏览器。耗时可用 `QUICK=1` / `QUICKSIT=1`（仅冒烟时）。

历史制作还用过 ffmpeg（音频）、Agnes 生图（累计 39 次）。本游戏 Zeno 修复批次禁止调用 Agnes；之后也尽量不用，生图优先 Gemini/agy，并先写入 `PROGRESS.md`。

---

## ③ 分步操作

按这个顺序做，不要跳过验收直接部署。

**1. Clone / 对齐代码**

```bash
git clone git@github.com:yanmeng0113-ctrl/shanzhong-banri.git
cd shanzhong-banri
git checkout main          # 应看到 56c3bb4 或「交接文档」提交，游戏代码与线上一致
git fetch origin wip-1112
git checkout wip-1112      # 以后的开发都在这支
```

读 `HANDOFF.md` 第 1–3 节，确认「已完成」和「下一步是男女角色」。

**2. 本地跑起来**

```bash
python3 -m http.server 18940 --directory v2
# 浏览器打开 http://localhost:18940/
# 建议先对一下线上 https://yunqi-shanzhong-v2.vercel.app/ ，应与 main 一致
```

常用测试 URL（可组合）：

- `?reset` 清测试档
- `?days=N` 使用测试前缀 `yq2t_` 并把登录天数视为 N（测袍色、将来的小屋/田）
- `?date=YYYY-MM-DD` 覆盖北京日历日（求签、任务、药圃、签等）
- `?hour=H` 覆盖小时（观星：夜为 19:00–05:00）
- `?fastsit` 静坐加速
- `?debug` 画出热点框

例：http://localhost:18940/?reset&days=1&date=2026-11-12&hour=10

**3. 按 HANDOFF 的顺序改（在 `wip-1112` 上）**

- 不要重做 Z1–Z8、回归已通过项、签等印章。回归时只确认没改坏。
- **第一项：男女角色 + 多套形象**（`HANDOFF.md` 3.14）：创建昵称时选男/女，各至少 2–3 套访客风外观，不做僧侣/道士服饰；袍色叠在形象上；老存档可跳过；四向走/坐/晨练帧齐全。美术先程序化或 `generate2dsprite`，不够再用 Gemini/agy，先记 `PROGRESS.md`。尽量不调 Agnes。
- **第二项：常驻全景「地图」按钮**（3.15）：HUD 常驻「地图」，全景可缩放拖动，闪烁标位置和朝向，**东院入口要显眼**，未解锁小屋/田显示锁，「带我去」复用 `Game.goHot`。可与顶部居中按钮、小地图调整一起做。
- **然后：** 寻路与东院通道/发光门框（3.16，入口在代码里已存在，不要写成「暂未开放」）→ 其余 P1 界面（3.17）→ P2 / P3 / Z9–Z11 → 小屋 3 天与田 7 天（3.20，复用药圃点击）。
- 大悲咒：等老板把文件交来，禁止绕过抖音反爬。多人同在感：先写方案给老板和 Zeno，不要直接做。

每改一条，对照该条的「验收标准」和「相关代码」。

**4. 三尺寸自测并截图**

尺寸：390×844、**1280×800 必测**、**375×667 必测**。真实鼠标或触摸，覆盖本批复现路径。console 0 报错。截图存 `shots/fix-1112-*`（或该批约定前缀）。先跑已有回归，别改坏撞钟、静坐、八段锦、丹房、古琴、今日一句、米白袍、求签印章。

```bash
cd v2/test
# 可参考已有脚本 run_fix1112.js、run_fix1112_p1.js、run_slip_stamp.js 写本批脚本
# Playwright：require('/workspace/healing-temple/test/node_modules/playwright')
```

**5. 构建并只部署到 yunqi-shanzhong-v2**

```bash
python3 v2-deploy/build.py
```

用 Vercel MCP 上传变更文件（通常是新的内联 `index.html`，digest 为 SHA1）再 `create_deployment`：`name` 与 `project` 均为 `yunqi-shanzhong-v2`，`target` 为 `production`，`files` 带齐 manifest 里全部条目。`forceNew=1`，`skipAutoDetectionConfirmation=1`。等到 `READY` 后，用线上 URL 再测 1280 与 375。

**禁止**部署到 `yunqi-shanzhong`，**禁止**绑定 `yanmeng.icu`。

**6. 更新 Notion 与仓库**

- 在 `PROGRESS.md` 追加一行：北京时间、部署号、内容、截图路径。
- 在 `wip-1112` 上 commit 并 push。不要把未完成或未经验收的改动合进 `main`，除非老板明确要求上线到生产并更新 main。
- 更新 Notion 交接页的部署历史和待办：https://www.notion.so/41605e0e0c4681f9a746ef1e13cb01e1
- 大文件截图继续备份到 Drive「山中半日」文件夹，不要公开分享。

---

## ④ 红线（必须遵守）

- **不动旧项目** `yunqi-shanzhong`（线上 https://yunqi-shanzhong.vercel.app/，本地 `site/`），不改它的代码、不向它部署。
- **只部署** `yunqi-shanzhong-v2`。
- **不花钱、不充值、不买额度**；**不绑定**域名 `yanmeng.icu`。
- **经文只用已核对的公版**（CBETA / 维基文库，见 `v2/texts/verify.py`、`v2/data/sources.md`），不凭记忆写经文。
- **不用任何真实寺观名称**；场景是虚构的「云栖小院」「青崖小观」。角色是访客，不做僧侣/道士服饰，不做造像特写。
- **不做功德、疗效、心理治疗承诺**；不算命、不做占星吉凶解读、不写运势预测。
- **签等只允许「吉」「小吉」「大吉」**，绝不要出现凶、末吉或其他；不要把「不论吉凶」当卖点加回界面（老板已要求去掉）。签底保持「纸签寄语，仅供放松」。
- **保留页脚免责声明**：「仅供放松，非宗教服务或心理治疗」。静音和「离开」常驻；第一次点击后才出声；静音覆盖全部声音。
- **生成图片优先 Gemini / agy**；先在 `PROGRESS.md` 记下再生成。**Agnes 已累计 39 次，尽量不用**；本游戏近期修复批次曾明确禁止调用。
- **不对外发消息**（不替老板发 X、邮件、公开帖，不把仓库或 Drive 改成公开）。仓库保持 private。大悲咒等音频等老板交文件，**禁止绕过抖音反爬**。多人同在感先写方案，不要直接做。
