# v2-proto：山门走动打样（本地，未部署）
- 打开：在本目录起静态服务，例如 `python3 -m http.server`，再访问 index.html；加 `?debug` 显示碰撞框。
- 操作：方向键/WASD，或点地/点屏移动；走到门口出现「进入（待做）」提示。
- 截图：`node shoot.js`（Playwright，390×844 与 1280×800）→ ../shots/v2-*.png
- 碰撞框是按 gate_sample.png 手量的矩形，只是打样用，正式版改 Tiled 碰撞层。
- 袍色系统：`robe.js`。测试 `?days=30&reset`（模拟累计登录 30 天并清空测试数据）；截图 `node shoot_robe.js` → ../shots/v2m1-robe-*.png
