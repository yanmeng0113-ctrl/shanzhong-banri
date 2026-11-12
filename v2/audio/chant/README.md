# 唱诵音频接口（yunqi.chant.v1）

每部经一个目录：`audio/chant/<id>/`，里面放分段 mp3 和 `manifest.json`。游戏只读 manifest，不关心音频怎么来的。

```json
{
  "schema": "yunqi.chant.v1",
  "id": "xinjing",
  "title": "般若波罗蜜多心经（节选）",
  "source": "CBETA T0251 唐 玄奘 译",
  "placeholder": true,
  "segments": [
    { "src": "seg01.mp3", "text": "观自在菩萨行深般若波罗蜜多时",
      "duration": 9.9, "charTimes": [0.6, 1.2, ...], "beats": [0.6, 1.2, ...] }
  ]
}
```

- `text`：本段字幕（逐字高亮的单位就是一个汉字）。
- `charTimes[k]`：第 k 个字在本段音频里开始的秒数，长度必须等于 `text` 的字数。
- `beats`：本段木鱼拍点（秒）。目前一字一拍，等于 `charTimes`；可以少于字数（如两字一拍）。
- `duration`：本段时长（秒），用于段间衔接；以 mp3 实际时长为准。
- `placeholder`：为 true 时字幕下方显示「占位音频」。

## 换成正式录音
1. 用自有或已获授权的人声/乐器录音（**不用寺院录音、不用 TTS**），按句切成 seg01.mp3…，文件名保持不变即可。
2. 对每段标注字的起点时间写进 `charTimes`（可用 Audacity 标签导出后转换），木鱼拍点写进 `beats`。
3. 把 `placeholder` 改为 false。无需改代码。
