# 把 site/ 打成单文件 dist/index.html（CSS/JS 全部内联），便于一次上传部署；另拷贝 data/sources.md
import re, pathlib, shutil
R=pathlib.Path(__file__).resolve().parent.parent; S=R/'site'; D=R/'dist'
D.mkdir(exist_ok=True); (D/'data').mkdir(exist_ok=True)
h=(S/'index.html').read_text(encoding='utf-8')
h=re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: '<style>\n'+(S/m.group(1)).read_text(encoding='utf-8')+'\n</style>', h)
def js(m):
    t=(S/m.group(1)).read_text(encoding='utf-8'); assert '</script' not in t, m.group(1)
    return f'<script>/* {m.group(1)} */\n'+t+'\n</script>'
h=re.sub(r'<script src="([^"]+)"></script>', js, h)
(D/'index.html').write_text(h,encoding='utf-8'); shutil.copy(S/'data/sources.md', D/'data/sources.md')
print(len(h.encode()),'bytes')
