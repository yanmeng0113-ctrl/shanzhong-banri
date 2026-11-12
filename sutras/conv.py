import json,sys,re,glob
from bs4 import BeautifulSoup
import opencc
cc=opencc.OpenCC('t2s')
for f in sorted(glob.glob('*.json')):
    h=json.load(open(f))['results'][0]
    s=BeautifulSoup(h,'html.parser')
    for t in s.select('span.lb, a.facsimile, span.lineInfo, a.noteAnchor, span.note, div.juan, .doube-line-note'): t.decompose()
    txt=[]
    for p in s.find_all(['p','div'],recursive=True):
        if p.name=='div' and p.find(['p','div']): continue
        t=p.get_text('',strip=True)
        if t: txt.append(t)
    out='\n'.join(txt)
    open(f.replace('.json','.trad.txt'),'w').write(out)
    open(f.replace('.json','.simp.txt'),'w').write(cc.convert(out))
    print(f,len(out))
