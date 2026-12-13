# 全景地图纸本山水底图

- 日期：2026-12-13（北京时间）
- 用途：全景地图的装饰背景；实际道路、地点缩略图与点击区域由 `v2/js/panorama.js` 绘制。
- 资源：`v2/assets/map-mist-paper.webp`，1024 × 1536，200,732 字节。
- 来源：OpenAI 内置 ImageGen，参考本轮现有地图界面与 `map_court.png` 的色彩和山居氛围生成。
- 交付处理：原图仅转为 WebP（quality 86），没有裁切、缩放或重画内容；运行时按比例 cover 绘制。
- 范围：纸白、淡墨、灰绿远山与松枝；图像不包含地名、道路、操作按钮或可交互对象。
- 加载：首次打开地图时按需载入，后续复用；失败时保持纸色底与完整地图交互。
- 约束：不修改 nodes 坐标、origin/zoomAt/up 计算、游戏地图、角色、碰撞或存档。

## 生成指令

Use case: style-transfer / precise-object-edit. Asset type: a production background image for the existing Chinese mountain retreat game's interactive overview map. Reference image 1 is the current game map UI screenshot; replace ONLY the simplistic flat polygon-mountain backdrop concept with a finely painted landscape, and output the new BACKGROUND ART ALONE. Reference image 2 is actual in-game courtyard art, used for the softly aged greens, warm stone, and quiet mountain atmosphere. Create a portrait 1024 x 1536 full-bleed illustration with no UI. Style: restrained Chinese shan shui pigment painting on warm off-white rice paper, fine dry brush texture and subtle painterly pixel-grain harmonizing with the game; premium illustrated travel journal, gentle atmospheric depth, carefully drawn pine silhouettes and layered distant hills. Palette: 70% luminous ivory paper and pale mist, muted celadon and sage, distant blue-green ink, only a tiny muted ochre accent. Composition: soft mountains clustered at the upper third and along left/right outer margins; very light open mist through the middle 70% where clickable place thumbnails and connecting roads will be drawn by the game. A few close pine boughs at bottom outer corners for depth. Keep local contrasts low behind future map cards; art must stay readable as background at 350 pixels wide. Do NOT recreate the screenshot's cards, thumbnails, paths, buttons, title, text, borders, cursor, frame, buildings, logos or symbols. No text, no calligraphy, no watermark, no modern objects. No hard polygon triangles, no flat clip art, no heavy yellow/brown parchment, no photorealism, no glitter or generic fantasy glow. Preserve a quiet, welcoming, handcrafted Chinese mountain sanctuary mood. Output the background painting only, edge to edge, aspect ratio 2:3.
