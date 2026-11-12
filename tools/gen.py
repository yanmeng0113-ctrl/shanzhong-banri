import json, os, sys, urllib.request, pathlib, re
ROOT=pathlib.Path(__file__).resolve().parent.parent
sid, spec = sys.argv[1], sys.argv[2]
ctx = ''.join(f"\n\n===== {p} =====\n"+(ROOT/'site'/p).read_text() for p in ['js/core.js','js/audio.js','js/ui.js','css/style.css'])
design=(ROOT/'DESIGN.md').read_text()
prompt=f"""你是资深前端+游戏美术。为治愈系网页小游戏「山中半日·云栖小院」写一个场景模块文件 site/js/scenes/{sid}.js。

硬性要求：
- 纯 Vanilla JS（ES2019，IIFE 包裹，'use strict'），不得引入任何外部库、图片、字体、音频文件；图形全部用内联 SVG / CSS / Canvas 自绘；声音只能用下面 Y.audio 提供的合成函数。
- 通过 Y.scene({{id:'{sid}', name:'…', mount(root){{…}}, unmount(){{…}}}}) 注册。mount 时 root 是一个空的 <section class="scene scene-{sid}">（已全屏、已留出顶栏 64px 与底部免责声明 44px 内边距）。所有 DOM、样式都挂在 root 内；样式用 JS 注入一个 <style data-scene="{sid}">（mount 时若不存在则加到 document.head，类名必须以 .scene-{sid} 作前缀避免污染）。
- unmount 必须清理：cancelAnimationFrame、clearInterval/Timeout、removeEventListener（window/document 上的）、停止自己创建的 ambient（Y.audio.stopAll 也会被路由调用，但你仍要 stop）。
- 背景：先 root.insertAdjacentHTML('afterbegin', Y.ui.landscape({{seed:'{sid}', ...}})) 或自绘更贴合场景的 SVG；户外场景调用 Y.ui.particles(root) 叠加今日天气。前景交互元素放在 class="layer" 容器里（z-index 6）。
- 昼夜：读 Y.period()（dawn/day/dusk/night），颜色尽量用 CSS 变量 var(--fg) var(--card) var(--line) var(--deng) var(--zhu) var(--dai) var(--ink) var(--paper) var(--serif)，夜间要有暖灯光感。
- 必须同时适配手机 390×844 与电脑 1280×800：用 flex/grid 和 vw/vh/min()，Canvas 要按 devicePixelRatio 并在 resize 时重设。触屏与鼠标都要能玩（用 pointer events，并在 Canvas 上设 touch-action:none）。
- 不得有任何 console 报错；不得用 alert/confirm/prompt；提示用 Y.ui.toast。
- 文案简体中文、安静克制；不得出现算命、签文、吉凶、功德、福报、疗效、治愈疾病等字眼；不出现任何真实寺庙名称。
- 统计写入 Y.state 后调用 Y.save()（或 Y.bump(key,n)）。
- 审美：新中式水墨 × 暖灯，留白，慢动效（1.5–6s 缓动），细线条，宋体标题（var(--serif)），有质感（渐变、墨晕、半透明纸感卡片 .card）。可用现成类：.chip .chip.primary .card .hint .serif .muted .small。

本场景规格：
{spec}

下面是项目已有的核心代码（API 以此为准，不要重写它们）与设计稿：
{ctx}

===== DESIGN.md =====
{design}

只输出 {sid}.js 的完整代码，放在一个 ```js 代码块里，不要其他解释。"""
req=urllib.request.Request('https://openrouter.ai/api/v1/chat/completions',data=json.dumps({'model':os.environ.get('GEN_MODEL','google/gemini-2.5-pro'),'messages':[{'role':'user','content':prompt}],'max_tokens':int(os.environ.get('GEN_MAX','16000'))}).encode(),headers={'Authorization':'Bearer '+os.environ['OPENROUTER_API_KEY'],'Content-Type':'application/json'})
r=json.load(urllib.request.urlopen(req,timeout=600))
txt=r['choices'][0]['message']['content']
(ROOT/'tools/gen'/f'{sid}.raw.md').write_text(txt)
m=re.search(r'```(?:js|javascript)?\n(.*?)```',txt,re.S)
code=m.group(1) if m else txt
(ROOT/'site/js/scenes'/f'{sid}.js').write_text(code)
print(sid,'ok',len(code),r.get('usage'))
