# 《山中半日》微信小游戏

把本目录放在仓库根目录，与 `v2/` 同级。使用 Node.js 24 LTS，从仓库根目录运行以下命令。

```sh
node wechat/tools/build.cjs
node wechat/tools/build.cjs --check
node --test wechat/tools/test-entry.cjs wechat/tools/test-avatars.cjs
```

构建读取相邻的 `v2/` 中的资源、地图、文案和玩法数据，把小游戏的运行目录生成到 `wechat/build/`。场景录音来自 `v2/js/music.js`，雨声来自 `v2/js/audio.js`，禅堂经文和逐字时间来自对应的静读清单。PixelFX 的许可证和来源声明随素材原样复制。除由同源姿势重绘的人物图与遮罩外，微信构建只对 PNG 进行无损处理；已压缩到位的资源保留原字节。

`wechat/build-manifest.json` 记录构建读取的 H5 文件和微信构建源码的字节数及 SHA-256，也记录每个输出文件、分包与整个运行目录的 SHA-256。比较输出指纹时使用同版本 Node.js 和相同字节的输入。 人物图由构建器调用同一提交的网页版姿势函数预生成；小程序按源帧尺寸取帧，仍按原逻辑尺寸绘制，衣料和皮肤遮罩分开。源姿势文件、帧布局与帧数记入清单。构建检查主包 4,000,000 字节与完整包 30,000,000 字节的本地原始文件预算。微信开发者工具的编译及上传体积需另行验证。

开发者工具本地调试时导入 `wechat/build/`。需要使用获授权的 AppID 时，把该目录复制到独立测试目录后，在测试副本中配置 AppID。源码提交包含本目录的源码、工具和说明。构建输出及本机私有配置由 `.gitignore` 排除。
