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
