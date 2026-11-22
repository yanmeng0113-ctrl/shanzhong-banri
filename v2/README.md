# 山中半日 v2（里程碑 4）
- 本地运行：`python3 -m http.server -d v2 8000`，打开 http://localhost:8000/ （需要 http，不能 file://）
- 测试参数：`?days=N` 模拟累计登录天数，`&reset` 清空测试数据，`&debug` 显示碰撞框（红）与热点（青）
- 自测：`node test/run.js [URL]`（Playwright，390×844 与 1280×800；PREFIX=v2m1-live- 给截图加前缀；截图写入 ../shots/）。结果：test/local-report.json、test/live-report.json
- 部署：`../v2-deploy/`：index.html 把 css/js 内联（MCP 每次最多 4 个 $file 引用），其余文件保持原路径，用 Vercel upload_file 逐个上传后 create_deployment（项目 yunqi-shanzhong-v2）
- 唱诵音频接口见 audio/chant/README.md；素材来源见 data/sources.md
- 里程碑 2 自测：`node test/run_m2.js [URL]`（覆盖 NPC 对话、撞钟、扫落叶、抄经、东院、图鉴剪影、每日小事、袍色像素复验）；`?date=YYYY-MM-DD` 指定每日小事的日期。结果：test/m2-local.json、test/m2-live.json
- 里程碑 3 自测：`node test/run_m3.js [URL]`（覆盖鱼形木鱼与木槌动画、撞钟竖屏无黑带、楷体子集、单片落叶、东院小景与入口、禅堂打坐、竹林听雨、累计静坐）；`?hour=H` 指定早课或晚课，`?fastsit` 打坐计时加速（仅测试）；QUICKSIT=1 跳过 62 秒等待。字体子集：`sh ../v2-art/m3/font/make_subset.sh`
- 里程碑 4 自测：`node test/run_m4.js [URL]`（覆盖山脚岔路、道观、道长、每日一句、晨练、药圃跨日、丹房、赠礼、观星昼夜、听琴抄经、行囊道观页，以及圆木鱼声波圈、东院经幢、打坐呼吸起伏、雨声与檐滴）。结果：test/m4-local.json、test/m4-live.json
- 经文与星宿文本：texts/（来源见 data/sources.md）；核对：`python3 texts/verify.py`；重建：`python3 texts/build_texts.py`（需要 opencc-python-reimplemented）

## 移动端体验回归
- 浏览器回归：已有 Playwright 与 Chromium/Edge 环境时，运行 node v2/test/browser-ux.cjs；PLAYWRIGHT_MODULE 指定已安装模块，BROWSER_CHANNEL 指定通道，QA_ARTIFACTS 指定截图位置。走「进入 → 地图带路 → 佛堂 → 祈愿亭」真实可点击路线，并测试抄经素材失败时保留返回入口。
- 存档迁移由 js/save.js 和 js/store.js 管理，格式为 YQ2.1，导入采用新本地槽位和单键切换，旧档保留且可切回。主站和镜像是不同来源，需要用户自行复制迁移，不自动跨域同步。
- js/ui-safety.js 管理混合 HTML 的允许项和本地错误摘要；动态名称仍使用文本节点。错误不上报网络，不代表已经接入线上监控。
- 发布产物仍由 v2-deploy/build.py 把源码模块合为单 HTML，平时在源模块修改，不直接改生成的 index.html。
