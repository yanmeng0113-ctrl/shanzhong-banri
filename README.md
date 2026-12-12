# 山中半日（v2）

面向想片刻放松的成年人的治愈系网页小游戏。场景是原创虚构的「云栖小院」和「青崖小观」，不是任何真实寺观。玩家在可走的地图上走动，可以打坐、抄经、钓鱼、抚琴等；只讲放松，不算命、不谈功德、不承诺疗效。

- **开始游戏（v2）**：[国内优先入口](https://yunqi-shanzhong-v2-play.pages.dev/) · [Vercel 入口](https://yunqi-shanzhong-v2.vercel.app/)。两个入口的存档分别保存在各自站点；换入口前可先在行囊导出存档。
- **GitHub**：本仓库（必须保持 **private**）
- **box 路径**：`/workspace/healing-temple/`
- **Google Drive 备份**（截图、第三方原始素材、未入库的美术原图；**不要设公开分享**）：[https://drive.google.com/drive/folders/1rN-fusMgq6dq33WlvZLSrKo2G8OGP-Pn](https://drive.google.com/drive/folders/1rN-fusMgq6dq33WlvZLSrKo2G8OGP-Pn)
- **交接文档**：[山中半日 · 游戏制作交接文档](https://www.notion.so/41605e0e0c4681f9a746ef1e13cb01e1)（Notion）

> **绝不要**部署或修改旧项目 `yunqi-shanzhong`（https://yunqi-shanzhong.vercel.app/），也**不要**把域名 `yanmeng.icu` 绑到任何项目上。

## 目录结构

| 路径 | 说明 |
|---|---|
| `v2/` | **现行游戏**（Phaser 3.90.0）。入口 `v2/index.html`，逻辑在 `v2/js/`，资源在 `v2/assets/`、`v2/audio/`、`v2/texts/` |
| `v2-deploy/` | 打包脚本 `build.py`、历次部署清单 `deploys.txt` 与 `deploy*.json`。`b64/`、`dist/`、`site/` 是生成物，不入库 |
| `v2-proto/` | 早期原型，不是线上代码 |
| `v2-art/` | 美术脚本和最终用到的图；中间原图在 Drive `art-originals/` |
| `site/`、`sutras/`、`tools/`、`dist/` | 旧版（v1）站点源码、经文库与打包工具。`dist/` 不入库 |
| `test/` | 旧版 Playwright 与 `node_modules`（v2 测试也引用这里的 Playwright） |
| `DESIGN.md` | 设计说明与变更记录 |
| `PROGRESS.md` | 部署与交接进度（按时间追加） |
| `FEEDBACK.md` | 试玩反馈（待各 bot 意见到齐再统一改） |
| `upgrade-research-2026-11-11.md` | 升级调研（skill、音频） |
| `shots/`、`research-audio/` | **不入库**，在 Drive 对应子文件夹 |

## 本地运行

需要 HTTP，不能用 `file://`。

```bash
cd /workspace/healing-temple
python3 -m http.server -d v2 18940
# 打开 http://localhost:18940/
# 测试专用：http://localhost:18940/?dev&reset&date=2026-11-12&hour=10
```

## 构建

```bash
python3 /workspace/healing-temple/v2-deploy/build.py
# 把 v2/index.html 里的 <script src> / CSS 内联，写出
#   v2-deploy/site/index.html、v2-deploy/dist/、v2-deploy/b64/、v2-deploy/manifest.json
# 与上一份 deploy*.json 对比 sha，只上传有变化的文件
```

## 部署（只部署到 yunqi-shanzhong-v2）

1. 用 Vercel MCP `upload_file`：`teamId=team_hpWoSvs7Thk3khk7L8MGaVK8`，`xVercelDigest=<sha1>`，`contentLength=<字节>`，`requestBody` 为 `$file:<b64 路径>`。
2. 用 `create_deployment`：`name` 和 `project` 都是 `yunqi-shanzhong-v2`，`target=production`，`projectSettings` 全 `null`，`files` 为完整文件列表（file/sha/size），`skipAutoDetectionConfirmation=1`。
3. 项目 id：`prj_KEIjU18KtfYlpQdnOdnGh2jctrbv`。用 `curl` 核对线上 `index.html` 的 sha1 与本地打包一致。
4. 在 `v2-deploy/deploys.txt` 和 `PROGRESS.md` 追加一行。
5. **不要**对 `yunqi-shanzhong` 发部署，**不要**绑 `yanmeng.icu`。

## 测试

Playwright 在 `/workspace/healing-temple/test/node_modules/playwright`。脚本在 `v2/test/`。**顺序跑，不要并行**（并行在这台机器上容易超时、登录点按失败）。

默认测本地 `http://localhost:18940/`，也可以把线上地址当作参数。截图写到 `shots/`（不入库）。

```bash
cd /workspace/healing-temple/v2/test
# 第 4 版（含道观）；SHORT=1 再加 375×667
SHORT=1 PREFIX=v2-local- node run_m4.js
# 第 1 版回归（QUICK=1 加快）
PREFIX=v2-regress-m1- QUICK=1 node run.js
# 第 2、3 版回归；QUICKSIT=1 跳过 61 秒静坐等待
PREFIX=v2-regress-m2- node run_m2.js
PREFIX=v2-regress-m3- QUICKSIT=1 node run_m3.js
```

自测尺寸：**390×844**、**1280×800**、**375×667**。报告里 `audioBeforeTap` / `audioCtxBeforeTap` 为 `false` 才是正确结果。

URL 测试参数须显式带 `?dev`，并使用隔离的 `yq2t_` 测试存档，不影响普通 `yq2_` 存档。没有 `dev` 但含旧测试参数的链接也会进入隔离测试存档，参数本身不生效；普通玩家请使用不带这些参数的网址。参数可组合，例如 `?dev&days=1&date=2026-11-12&hour=10`。

| 参数 | 作用 |
|---|---|
| `dev` | 启用测试参数并使用隔离测试存档 |
| `reset` | 清空测试命名空间的 localStorage |
| `days=N` | 把测试存档的累计登录天数设为 N |
| `date=YYYY-MM-DD` | 指定北京日期（每日任务、药圃跨日等） |
| `hour=H` | 指定小时（早课/晚课、观星台白天/夜里） |
| `fastsit` | 打坐 1 分钟按 1 秒算（仅测试） |
| `debug` | 显示碰撞框和热点 |

## 硬约束

- 原创虚构寺院「云栖小院」/「青崖小观」，不用真实寺观名，不做造像特写。
- 不算命、不谈功德、不承诺疗效或心理治疗。
- 页脚常驻：「仅供放松，非宗教服务或心理治疗」。
- 昵称和进度只存在本机 localStorage（前缀 `yq2_`）。
- 第一次点击屏幕后才出声；静音覆盖全部声音；静音和「离开」常驻。
- 经文只用 CBETA / 维基文库核对过的公版。
- 素材只用原创、CC0/公有领域，或合成；来源记在 `v2/data/sources.md` 和 `v2-art/SOURCES.md`。不用 TTS、不用寺庙实录、不用有版权的流行旋律。
- 不花钱（不充值、不调用需付费的接口）；少用 Agnes 生图（累计已 39 次，能改现有图就改）。
- 不绑 `yanmeng.icu`；旧项目 `yunqi-shanzhong` 不动。
- 交付前在三个尺寸自测并截图。阻塞时向 Zeno 报告。不对外发消息（邮件、Slack 等）。

## 音频现状（2026-11-12）

- 合成哼唱 A/A2/B/C（`v2/audio/hum-candidates/hum_*.mp3`）：老板已否，路线放弃。
- 4 段 CC0/公有领域真人录音（`v2/audio/hum-candidates/real/`）：老板已否。
- 老板称已买授权，要用本人抖音《大悲咒》https://v.douyin.com/aBGSRvIQoPY/ 。官方接口被风控（403，需要 cookie），已停，**没有绕过**。等老板通过 Google Drive 或剪短发送原文件后再处理，先不要换进游戏。
- 禅堂可静读《心经》节选（52 字）和《往生咒》，经文按时间逐字点亮。静室可静读《清静经》前三段（42 句），背景音乐为《空山归》。

## 待办

见 `FEEDBACK.md`。老板指示：等其他 bot 意见到齐再统一改，暂不动游戏代码。多人「同在感」方案还没写，要先给老板和 Zeno 定。
