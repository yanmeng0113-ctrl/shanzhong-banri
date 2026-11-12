# 从 src/ 里的原始维基文本生成 texts/*.json（繁转简用 OpenCC t2s）。只做解析，不改字。
import os;os.chdir(os.path.dirname(os.path.abspath(__file__)))  # 任何目录下运行都按本目录找 src/
import re,json
from opencc import OpenCC
cc=OpenCC('t2s');CN='一二三四五六七八九十'
def num(s):
  if '十' in s:a,b=s.split('十');return (CN.index(a)+1 if a else 1)*10+(CN.index(b)+1 if b else 0)
  return CN.index(s)+1
def clean(s):return s.replace('-{','').replace('}-','')
def ddj_chapters():
  t=open('src/daodejing_wangbi.wikisource.txt',encoding='utf8').read();ch={};cur=None
  for line in t.split('\n'):
    m=re.match(r'^==\s*([一二三四五六七八九十]+)章\s*==\s*$',line)
    if m:cur=num(m.group(1));ch[cur]=[];continue
    if line.startswith('='):continue
    if cur is None or not line.strip() or line[0] in ':{[<':continue
    ch[cur].append(line.strip())
  out={k:''.join(v) for k,v in ch.items()};s=out[81];out[81]=s[:s.index('為而不爭。')+5]
  return {k:clean(cc.convert(v)) for k,v in sorted(out.items())}
if __name__=='__main__':
  ch=ddj_chapters();assert sorted(ch)==list(range(1,82))
  json.dump({'source':'维基文库《道德經 (王弼本)》（華亭張氏原本，晉 王弼注；只取经文，不取注），revid 2354026（2024-01-10），OpenCC t2s 繁转简','chapters':{str(k):v for k,v in ch.items()}},open('daodejing.simp.json','w'),ensure_ascii=False,indent=0)
  q=open('src/qingjingjing.wikisource.txt',encoding='utf8').read().split('\n')
  paras=[l for l in q if l.startswith('老君曰') or l.startswith('夫人神好清')]
  json.dump({'source':'维基文库《太上老君說常清靜經》（出自正統道藏），revid 12757155（2026-11-06），OpenCC t2s 繁转简；只取前三段经文','paras':[cc.convert(p) for p in paras]},open('qingjing.simp.json','w'),ensure_ascii=False,indent=0)
  print('ok',len(ch),len(paras))
