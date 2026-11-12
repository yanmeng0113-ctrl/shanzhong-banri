#!/bin/sh
# 从 copy_lines.json 与各经 manifest 抽字 → pyftsubset → woff2（在 v2-art/m3/font 下运行；M4 起也读 v2/texts/*.json）
cd "$(dirname "$0")"
python3 -c "
import json,glob
c=set('0123456789')
for l in json.load(open('../../../v2/data/copy_lines.json'))['lines']:c|=set(l['text'])
for f in glob.glob('../../../v2/audio/chant/*/manifest.json'):
  for s in json.load(open(f))['segments']:c|=set(s['text'])
# 里程碑 4：琴亭抄写句、每日一句、二十八宿与四象名、《清静经》节选
for f in ('qin_lines','daily_lines'):
  for l in json.load(open('../../../v2/texts/'+f+'.json'))['lines']:c|=set(l['text'])
for g in json.load(open('../../../v2/texts/xiu28.json'))['groups']:c|=set(g['dir']+g['xiang']+''.join(g['xiu']))
for p in json.load(open('../../../v2/texts/qingjing.simp.json'))['paras']:c|=set(p)
c|=set('《》〈〉「」，。、；：！？道德经清静第章今日一句')
open('subset_chars.txt','w').write(''.join(sorted(c)))"
python3 -m fontTools.subset LXGWWenKai-Regular.ttf --text-file=subset_chars.txt --flavor=woff2 --output-file=../../../v2/assets/font/lxgw-wenkai-subset.woff2 --layout-features='*' --no-hinting --desubroutinize
