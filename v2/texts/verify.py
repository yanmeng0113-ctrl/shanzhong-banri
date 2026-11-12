# 校验 texts/ 下所有文本：逐字核对来源（python3 verify.py；需要 opencc-python-reimplemented）
import os;os.chdir(os.path.dirname(os.path.abspath(__file__)))  # 任何目录下运行都按本目录找 src/
import json,re,sys
from opencc import OpenCC
import build_texts as B
cc=OpenCC('t2s');err=[]
P=re.compile(r'[，。；：、？！﹕﹗「」『』“”‘’,.!?;:\s]')
ch=B.ddj_chapters();J=json.load(open('daodejing.simp.json'))['chapters']
if any(J[str(k)]!=v for k,v in ch.items()):err.append('daodejing.simp.json 与 src 重新解析结果不一致')
n=0
for f,strip in [('daily_lines.json',False),('qin_lines.json',True)]:
  for L in json.load(open(f))['lines']:
    src=ch[L['ch']];t=L['text'];n+=1
    if strip:ok=t in P.sub('',src) and not P.search(t)
    else:ok=t in src
    if not ok:err.append(f'{f} 第{L["ch"]}章 不是原文子串：{t}')
qj=json.load(open('qingjing.simp.json'))['paras'];raw=open('src/qingjingjing.wikisource.txt',encoding='utf8').read()
for p in qj:
  if p not in cc.convert(raw):err.append('清静经段落不在来源里：'+p[:12])
m=json.load(open('../audio/chant/qingjing/manifest.json'))
for s in m['segments']:
  n+=1
  if s['text'] not in P.sub('',qj[0]):err.append('清静经分段不在第一段里：'+s['text'])
X=json.load(open('xiu28.json'));names=[x for g in X['groups'] for x in g['xiu']]
wk=open('src/ershiba_xiu.wikipedia.txt',encoding='utf8').read()
tab=[cc.convert(m) for m in re.findall(r'\[\[[^|\]]*\(\s*(?:星官|斗宿)\s*\)\|([^\]]+)\]\]（?',wk[wk.index('二十八宿及其距星'):wk.index('===星宿的调整')])]
tab=[t for t in tab if len(t)==1]
if tab!=names:err.append(f'二十八宿与维基表不一致：{tab}')
xiang=re.findall(r'\|\[\[[东北西南]方中西星名对照表\|([东北西南])宫\]\]<br>\[\[(.+?)\]\]',wk)
want=[('东','苍龙'),('北','玄武'),('西','白虎'),('南','朱雀')]
if xiang!=want:err.append(f'四象分组不一致：{xiang}')
hn=open('src/huainanzi_tianwen.wikisource.txt',encoding='utf8').read().split('\n')[128]
alias={'牵牛':'牛','须女':'女','营室':'室','东壁':'壁','觜巂':'觜','觜雟':'觜','东井':'井','舆鬼':'鬼','七星':'星'}
seq=[]
for seg in re.split('[，、]',cc.convert(re.sub(r'\{\{另\|星七\|七星\}\}','七星',hn))):
  if seg.startswith('七星'):seq.append('星');continue
  mm=re.match(r'([^一二三四五六七八九十各凡]+)',seg)
  if mm and mm.group(1)!='凡':seq.append(alias.get(mm.group(1),mm.group(1)))
seq=[s for s in seq if s not in ('二十八宿也',)]
if seq[:28]!=names:err.append(f'与《淮南子·天文训》顺序不一致：{seq}')
print(f'校验 {n} 条经文句子、{len(qj)} 段清静经、28 宿（维基表 {len(tab)} 项、淮南子 {len(seq[:28])} 项）')
if err:print('失败：');[print(' -',e) for e in err];sys.exit(1)
print('全部通过')
