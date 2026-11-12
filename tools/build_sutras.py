# 从 sutras/*.simp.txt / *.trad.txt 按行号区间抽取连续原文，切分为字幕句，输出 site/data/sutras.js
# 规则：只做切分，不改字；唯一的规范化是去掉 CBETA 校勘标记 "[＊]"（非经文正文）。
import json, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT/'sutras'
LIB = [
 # id, file, start, end (1-based inclusive, 正文行), 标题, 经号, 译者, 收录范围说明, 时段
 ('xinjing','T0251_1',6,15,'般若波罗蜜多心经','T0251','唐 玄奘 译','全经（不含明太祖序、慧忠序及校勘记）','morning'),
 ('bada','T0779_1',1,14,'佛说八大人觉经','T0779','后汉 安世高 译','全经（不含校勘记）','evening'),
 ('amituo','T0366_1',1,23,'佛说阿弥陀经','T0366','姚秦 鸠摩罗什 译','全经正文（不含附录咒、传记及校勘记）','evening'),
 ('jingang','T0235_1',1,135,'金刚般若波罗蜜经','T0235','姚秦 鸠摩罗什 译','全经（不含校勘记）','day'),
 ('fajuju','T0210_1',429,479,'法句经·惟念品','T0210','吴 维祇难 等译','卷上〈惟念品〉第六 全品（品题行不计）','day'),
 ('pumen','T0262_7',44,148,'妙法莲华经·观世音菩萨普门品（偈颂）','T0262','偈颂：隋 阇那崛多 译（据卷首题记）','卷七〈普门品〉重颂一段，连续完整','day'),
 ('dabei','T1060_1',52,71,'大悲心陀罗尼经·十愿文','T1060','唐 伽梵达摩 译','经中「南无大悲观世音，愿我……」十愿一段，连续完整','morning'),
 ('wangsheng','T0368_1',1,3,'拔一切业障根本得生净土神咒','T0368','刘宋 求那跋陀罗 译','题、译者及咒文（不含后附传记与校勘记）','evening'),
]
def norm(s): return s.replace('[＊]','')
def split_line(line):
    # 句读切分：在 。！？；：」』 后断开；过长句再按 ， 断
    parts = re.findall(r'[^。！？；：]*[。！？；：]?[」』]*', line)
    parts = [p for p in parts if p]
    out=[]
    for p in parts:
        if len(p) > 30:
            sub = re.findall(r'[^，、]*[，、]?', p); sub=[x for x in sub if x]
            buf=''
            for x in sub:
                if len(buf)+len(x) > 24 and buf: out.append(buf); buf=x
                else: buf+=x
            if buf: out.append(buf)
        else: out.append(p)
    return out
def build():
    lib=[]
    for (id_,f,a,b,title,no,tr,scope,slot) in LIB:
        simp=(SRC/f'{f}.simp.txt').read_text(encoding='utf-8').split('\n')
        trad=(SRC/f'{f}.trad.txt').read_text(encoding='utf-8').split('\n')
        lines=[]
        for i in range(a-1,b):
            s=norm(simp[i]).strip(); t=norm(trad[i]).strip()
            if not s: continue
            segs=split_line(s)
            if len(s)==len(t):
                ts=[]; k=0
                for x in segs: ts.append(t[k:k+len(x)]); k+=len(x)
            else: ts=[t]
            lines.append({'n':i+1,'s':segs,'t':ts})
        lib.append({'id':id_,'file':f,'range':[a,b],'title':title,'no':no,'translator':tr,'scope':scope,'slot':slot,'lines':lines,
                    'src':f'CBETA {no}（大正藏）'})
    return lib
if __name__=='__main__':
    lib=build()
    (ROOT/'site/data/sutras.js').write_text('// 自动生成：tools/build_sutras.py —— 请勿手改\nwindow.SUTRAS='+json.dumps(lib,ensure_ascii=False,indent=0)+';\n',encoding='utf-8')
    for x in lib: print(x['id'],x['title'],sum(len(l['s']) for l in x['lines']),'句')
