# 每日一句：古诗句（维基文库原文逐字核对后录入繁体，OpenCC t2s 转简体）+ 经文原句（逐字取自 sutras/*.simp.txt，脚本断言为子串）
import json, pathlib, opencc
ROOT=pathlib.Path(__file__).resolve().parent.parent
cc=opencc.OpenCC('t2s')
POEMS=[ # 繁体原文, 作者, 篇名, 维基文库页
 ('行到水窮處，坐看雲起時。','王維','終南別業','https://zh.wikisource.org/wiki/終南別業'),
 ('空山新雨後，天氣晚來秋。','王維','山居秋暝','https://zh.wikisource.org/wiki/山居秋暝'),
 ('明月松間照，清泉石上流。','王維','山居秋暝','https://zh.wikisource.org/wiki/山居秋暝'),
 ('人閑桂花落，夜靜春山空。','王維','鳥鳴澗','https://zh.wikisource.org/wiki/皇甫嶽雲溪雜題五首/鳥鳴澗'),
 ('月出驚山鳥，時鳴春澗中。','王維','鳥鳴澗','https://zh.wikisource.org/wiki/皇甫嶽雲溪雜題五首/鳥鳴澗'),
 ('深林人不知，明月來相照。','王維','竹里館','https://zh.wikisource.org/wiki/輞川集_(王維)/竹里館'),
 ('澗戶寂無人，紛紛開且落。','王維','辛夷塢','https://zh.wikisource.org/wiki/輞川集_(王維)/辛夷塢'),
 ('春潮帶雨晚來急，野渡無人舟自橫。','韋應物','滁州西澗','https://zh.wikisource.org/wiki/滁州西澗'),
]
SUTRA=[ # 句子, 文件, 经号, 出处
 ('色不异空，空不异色，色即是空，空即是色','T0251_1','T0251','《般若波罗蜜多心经》唐 玄奘 译'),
 ('不生不灭，不垢不净，不增不减','T0251_1','T0251','《般若波罗蜜多心经》唐 玄奘 译'),
 ('心无罣碍；无罣碍故，无有恐怖','T0251_1','T0251','《般若波罗蜜多心经》唐 玄奘 译'),
 ('少欲无为，身心自在','T0779_1','T0779','《佛说八大人觉经》后汉 安世高 译'),
 ('常念知足，安贫守道','T0779_1','T0779','《佛说八大人觉经》后汉 安世高 译'),
 ('如云解月现','T0210_1','T0210','《法句经·惟念品》吴 维祇难 等译'),
 ('出息、入息念','T0210_1','T0210','《法句经·惟念品》吴 维祇难 等译'),
 ('应无所住而生其心','T0235_1','T0235','《金刚般若波罗蜜经》姚秦 鸠摩罗什 译'),
 ('如露亦如电','T0235_1','T0235','《金刚般若波罗蜜经》姚秦 鸠摩罗什 译'),
 ('心为法本，','T0210_1','T0210','《法句经·双要品》吴 维祇难 等译'),
]
out=[]
for t,a,p,url in POEMS:
    out.append({'text':cc.convert(t),'trad':t,'src':f'{cc.convert(a)}《{cc.convert(p)}》','ref':url,'kind':'poem'})
for s,f,no,src in SUTRA:
    txt=(ROOT/'sutras'/f'{f}.simp.txt').read_text(encoding='utf-8').replace('\n','')
    assert s in txt, s
    out.append({'text':s.rstrip('，'),'src':f'{src}（CBETA {no}）','ref':f'sutras/{f}.simp.txt','kind':'sutra'})
(ROOT/'site/data/quotes.js').write_text('// 自动生成：tools/build_quotes.py\nwindow.QUOTES='+json.dumps(out,ensure_ascii=False,indent=0)+';\n',encoding='utf-8')
print(len(out),'条，全部通过子串断言')
