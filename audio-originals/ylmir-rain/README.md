# 竹林雨声原始素材与处理记录

## 2026-11-15 当前使用

老板反馈竹林不是选定第 3 段后，核对了原素材和运行路径：下方旧文件确实由第 3 段加工，但游戏还混入合成笛声，等待或失败时也会播放合成雨。此次不把这些代码线索当成老板手机上的已确认根因。

当前 `v2/audio/ambient/rain-loop.mp3` 直接使用 `rain-3-original.mp3` 原字节，SHA-256 均为 `6ff0c10eefb6b6de94c5bf83fe934ca2382889734719741ecbf82fd05ed4f51d`。不再使用下文的交叉淡化重编码版本；原素材保留。雨景不播放合成笛或替代雨，载入期间显示状态，失败提供重试。静坐计时、奖励和全局静音规则不变。

以下为此前加工版本的历史记录，其哈希和测量仅属于旧版本。

- 作品：Ylmir, [Rain (loopable)](https://opengameart.org/content/rain-loopable)，发布页标记 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，许可全文见本目录 `CC0-1.0.txt`。作者介绍称为窗边录制的雨声，并处理成立体声。
- 老板选择原 MP3 包中的第 3 段。原文件 `rain-3-original.mp3` 保留在本目录，不在游戏构建目录中；SHA-256 `6ff0c10eefb6b6de94c5bf83fe934ca2382889734719741ecbf82fd05ed4f51d`。原下载包 `Rain MP3.zip` SHA-256 `89c275fda7759584b471985af370386eff25a87ee7babfccd4e9d0ac2210c6df`；下载地址 https://opengameart.org/sites/default/files/Rain%20MP3.zip 。
- 游戏文件：`v2/audio/ambient/rain-loop.mp3`，SHA-256 `abaac9c0a01f03f446b8069bae5ee280d1cf96c0b1a805d88d31cb41e39ad016`。由原文件解码后，将 44.55–45 秒与 0–0.45 秒按 0.45 秒线性交叉淡化，再接在 0.45–44.55 秒之后；未降噪或调整音量。编码为双声道 44.1 kHz、192 kbit/s MP3。重编码会产生有损差异。
- 可复现处理：从仓库根目录以 FFmpeg 8.1.2 运行以下命令；不要覆盖原文件。不同 FFmpeg/编码器版本不保证输出文件哈希相同。

```sh
ffmpeg -hide_banner -loglevel error -n -i audio-originals/ylmir-rain/rain-3-original.mp3 -filter_complex '[0:a]asplit=3[mid0][tail0][head0];[mid0]atrim=start=0.45:end=44.55,asetpts=PTS-STARTPTS[mid];[tail0]atrim=start=44.55:end=45,asetpts=PTS-STARTPTS[tail];[head0]atrim=start=0:end=0.45,asetpts=PTS-STARTPTS[head];[tail][head]acrossfade=d=0.45:c1=tri:c2=tri[seam];[mid][seam]concat=n=2:v=0:a=1[out]' -map '[out]' -map_metadata -1 -c:a libmp3lame -b:a 192k -ar 44100 -ac 2 -write_xing 1 shots/rain-loop-reproduced.mp3
```

- 技术检查：FFmpeg 解码后为 44.55 秒，双声道首尾相邻采样绝对差分别约 0.0000041、0.00681（浮点满幅为 1），原文件分别约 0.0107、0.0155。采样峰值约 −8.00 dBFS，FFmpeg `loudnorm` 单遍测量 −22.28 LUFS、真峰值 −7.71 dBTP，未检测到绝对值 ≥ 1 的采样。0.45 秒版本是从多种 0.4–1 秒淡化时长中按双声道首尾采样差选出的，0.5 秒版本的差值为 0.0151、0.0250；这些数值不证明听感自然、循环接缝不可闻或音量合适。最终游戏内音量还经过主音量与雨声节点，需人工试听。
