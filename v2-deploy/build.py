# 打包：index.html 内联 css/js（lib 除外），其余文件保持原路径；生成 b64 与 manifest.json
import re,os,shutil,hashlib,base64,json
SRC='/workspace/healing-temple/v2';D='/workspace/healing-temple/v2-deploy'
h=open(SRC+'/index.html',encoding='utf8').read()
h=h.replace('<link rel="stylesheet" href="css/style.css">','<style>\n'+open(SRC+'/css/style.css',encoding='utf8').read().replace('url("../assets/','url("assets/')+'\n</style>')
def rep(m):
  p=m.group(1)
  if p.startswith('lib/'):return m.group(0)
  return '<script>\n'+open(SRC+'/'+p,encoding='utf8').read().replace('</script','<\\/script')+'\n</script>'
h=re.sub(r'<script src="([^"]+)"></script>',rep,h)
for d in ['dist','b64','site']:shutil.rmtree(D+'/'+d,ignore_errors=True);os.makedirs(D+'/'+d)
files={'index.html':h.encode('utf8')}
for top in ['assets','audio','data','lib']:
  for r,_,fs in os.walk(SRC+'/'+top):
    for f in fs:p=os.path.join(r,f);files[os.path.relpath(p,SRC)]=open(p,'rb').read()
# texts/：只发布运行时要读的 json（原始来源与校验脚本留在仓库）
for f in sorted(os.listdir(SRC+'/texts')):
  if f.endswith('.json'):files['texts/'+f]=open(SRC+'/texts/'+f,'rb').read()
man=[]
for rel,b in sorted(files.items()):
  for base in ['dist','site']:
    o=os.path.join(D,base,rel);os.makedirs(os.path.dirname(o),exist_ok=True);open(o,'wb').write(b)
  bp=D+'/b64/'+rel.replace('/','__')+'.b64';open(bp,'w').write(base64.b64encode(b).decode())
  man.append({'file':rel,'sha':hashlib.sha1(b).hexdigest(),'size':len(b),'b64':bp})
json.dump(man,open(D+'/manifest.json','w'),indent=1,ensure_ascii=False)
print(len(man),'files',sum(m['size'] for m in man),'bytes')
