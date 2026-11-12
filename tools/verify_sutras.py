# 自动比对站内经文（site/data/sutras.js）与 sutras/*.simp.txt / *.trad.txt 原文
# 检查：1) 每句都是原文子串；2) 各行字幕句拼接 == 原文该行（仅去除 "[＊]" 校勘标记）；3) 繁体行逐字一致；4) 行号连续不跳行
import json, pathlib, sys
ROOT=pathlib.Path(__file__).resolve().parent.parent
js=(ROOT/'site/data/sutras.js').read_text(encoding='utf-8')
lib=json.loads(js[js.index('=')+1:js.rstrip().rindex(';')])
bad=0
for x in lib:
    simp=(ROOT/'sutras'/f"{x['file']}.simp.txt").read_text(encoding='utf-8').split('\n')
    trad=(ROOT/'sutras'/f"{x['file']}.trad.txt").read_text(encoding='utf-8').split('\n')
    a,b=x['range']; ns=[l['n'] for l in x['lines']]
    expect=[i+1 for i in range(a-1,b) if simp[i].strip()]
    if ns!=expect: print('跳行', x['id']); bad+=1
    n=0
    for l in x['lines']:
        src=simp[l['n']-1].strip().replace('[＊]','')
        if ''.join(l['s'])!=src: print('不一致', x['id'], l['n']); bad+=1
        for s in l['s']:
            if s not in src: print('非子串', x['id'], s); bad+=1
        if ''.join(l['t'])!=trad[l['n']-1].strip().replace('[＊]',''): print('繁体不一致', x['id'], l['n']); bad+=1
        if len(l['t'])==len(l['s']):
            for a_,b_ in zip(l['s'],l['t']):
                if len(a_)!=len(b_): print('简繁切分错位', x['id'], l['n']); bad+=1
        n+=len(l['s'])
    print(f"OK {x['no']} {x['title']}: 第{a}-{b}行, {len(x['lines'])} 行 / {n} 句" if not bad else '')
print('全部通过' if not bad else f'失败 {bad}'); sys.exit(1 if bad else 0)
