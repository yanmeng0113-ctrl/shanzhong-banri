# 经文静读（yunqi.chant.v1）

禅堂《心经》节选（52 字）与《往生咒》按本地计时逐字点亮。静室静读《清静经》前三段（42 句），使用 `texts/qingjing.simp.json`，本目录的《清静经》清单标记为 `pending`。

```json
{
  "schema": "yunqi.chant.v1",
  "id": "xinjing",
  "title": "般若波罗蜜多心经（节选）",
  "source": "CBETA T0251 唐 玄奘 译",
  "audioMode": "silent",
  "segments": [
    { "text": "观自在菩萨行深般若波罗蜜多时", "duration": 8.59,
      "charTimes": [0.15, 0.56, 1.12, 1.9, 2.46, 3.33, 3.7, 4.26, 4.84, 5.44, 6, 6.7, 7.3, 8.02], "beats": [] }
  ]
}
```

- `text`：本段字幕（逐字高亮的单位就是一个汉字）。
- `charTimes[k]` 为段内第 k 个字的显示时间，长度必须等于 `text` 的字数。
- `beats` 为段内木鱼拍点（秒）。当前佛堂自由敲木鱼，这里填空数组。
- `duration` 为段内时长（秒），用于段间衔接。
- `silent` 模式省略 `src`，使用计时器推进 `charTimes`。

经文原文和背景配乐见 [素材来源](../../data/sources.md)。
