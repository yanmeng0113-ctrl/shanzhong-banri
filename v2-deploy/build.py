# 打包：内联入口 CSS 和脚本，保留外部库与内容指纹命名的按需脚本。
import re,os,shutil,hashlib,base64,json
from urllib.parse import unquote,urlsplit
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC=os.path.join(ROOT,'v2');D=os.path.join(ROOT,'v2-deploy')
# 三份旧心经保留在源码作原件/回退参考，不随当前运行版本发布。
SOURCE_ONLY_AUDIO=('audio/bgm/xinjing.mp3','audio/bgm/xinjing-trim40.mp3','audio/bgm/xinjing-trim40-loop-v2.mp3')
# 内部制作记录留在仓库，只打包公开署名。
SOURCE_ONLY_NOTES=('audio/bgm/README.md','audio/chant/README.md','data/sources.md')
source_only_relative={os.path.normcase(os.path.normpath(p)) for p in SOURCE_ONLY_AUDIO+SOURCE_ONLY_NOTES}

# 校验发生在清理旧产物之前；缺失目录不能让 os.walk 静默打包出不完整版本。
def require_file(path):
  if not os.path.isfile(path):
    raise FileNotFoundError('Required build input missing: '+path)

def local_src(spec):
  # index 里 css/js 可能带 ?v= 缓存参数；解析时只用本地路径。
  parsed=urlsplit(spec)
  path=unquote(parsed.path)
  if parsed.scheme or parsed.netloc or not path or path.startswith('/') or '\\' in path or '\x00' in path or os.path.isabs(path) or os.path.splitdrive(path)[0]:
    raise ValueError('Unsupported local resource URL: '+spec)
  return path

for directory in ['assets','audio','data','lib','texts']:
  path=os.path.join(SRC,directory)
  if not os.path.isdir(path):raise FileNotFoundError('Required build directory missing: '+path)
fx_notices=('third-party/pixelfx/LICENSE','third-party/pixelfx/NOTICE.md')
required=['index.html','css/style.css','lib/phaser.min.js','lib/PHASER-LICENSE.md','data/CREDITS.md','data/copy_lines.json','assets/map-mist-paper.webp',
          'assets/fx/fireflies.png','assets/fx/rain.png','assets/font/OFL.txt',*fx_notices,
          'texts/daily_lines.json','texts/qin_lines.json','texts/qingjing.simp.json','texts/xiu28.json',
          'audio/ambient/rain-loop.mp3','audio/bgm/kongshan-gui.mp3','audio/bgm/dabei-loop.mp3',
          'audio/bgm/home-loop-v1.mp3','audio/bgm/copy-loop-v1.mp3','audio/bgm/outer-loop-v1.mp3']
# 与 BootScene.preload、Look.choices 和 FISH 保持一致；test_build 检查清单不漂移。
BOOT_MAPS=('map_outer','map_court','map_east','map_foot','map_dao','map_home')
BOOT_DIRECT=('hero_sheet','hero_robe_mask','hero_sit','hero_sit_mask','hero_lian','hero_lian_mask','east_ginkgo_front','court_south_gate_front')
BOOT_NPC=('monk','master','cat_sit','cat_lie','daozhang_npc','daozhang')
BOOT_BACKGROUNDS=('hall','bell','copy','zen','rain','star','qin','dan','jingshi')
BOOT_SPRITES=('bell','ram','muyu','mallet','broom','brush','ink','cushion','fern_pot',
              'leaf_ginkgo','leaf_brown','leaf_bamboo','jingchuang','xianglu','stove','plot',
              'h_seed','h_young','h_mint','h_ju','h_ai','h_jyh','p_tea','p_sachet','p_herb',
              'p_seed','p_basket')
BOOT_DECOR=('grass','flower_w','flower_p','rocks','shrub','moss','steps','fern','shoots')
BOOT_FISH=('jil','jin','ji','qing','mo')
BOOT_LOOKS=('m_short','m_band','f_buns','f_long')
BOOT_POSES=('walk','sit','exercise')
BOOT_FOOT=('foot_home_path','foot_home_gate_front')
BOOT_TRAIL=('assets/trail/map_trail.png','assets/trail/mist_sheet.png','assets/trail/frog_sheet.png','assets/trail/mossbeast_sheet.png')
required+=['assets/'+name+'.png' for name in BOOT_DIRECT+BOOT_MAPS+BOOT_FOOT]
required+=['assets/'+name+'.webp' for name in BOOT_MAPS]
required+=['assets/spr/'+name+'.png' for name in BOOT_NPC+BOOT_SPRITES]
required+=['assets/bg_'+name+'.png' for name in BOOT_BACKGROUNDS]
required+=['assets/spr/d_'+name+'.png' for name in BOOT_DECOR]
required+=['assets/fish/fish_'+name+'.png' for name in BOOT_FISH]
required+=['assets/fish/fish_'+name+'_sil.png' for name in BOOT_FISH]
required+=['assets/looks/'+look+'_'+kind+'.png' for look in BOOT_LOOKS for kind in BOOT_POSES]
required+=list(BOOT_TRAIL)
required+=['audio/chant/'+name+'/manifest.json' for name in ['xinjing','wangsheng','qingjing']]
for path in required:require_file(os.path.join(SRC,path))

# 音频清单中的相对路径可以引用相邻经文目录；待制作的空 src 不要求文件。
audio_root=os.path.realpath(os.path.join(SRC,'audio'))
for name in ['xinjing','wangsheng','qingjing']:
  manifest_path=os.path.join(audio_root,'chant',name,'manifest.json')
  with open(manifest_path,encoding='utf8') as f:chant=json.load(f)
  for segment in chant.get('segments',[]):
    source=segment.get('src')
    if not source:continue
    # 先按 URL 解码，再用发布路径检查；拒绝不能作为本地相对资源的 URL。
    parsed=urlsplit(source)
    path=unquote(parsed.path)
    if (parsed.scheme or parsed.netloc or '?' in source or '#' in source or
        not path or path.startswith('/') or '\\' in path or '\x00' in path or os.path.isabs(path) or os.path.splitdrive(path)[0]):
      raise ValueError('Unsupported chant URL: '+source)
    reference_relative=os.path.normcase(os.path.normpath(os.path.join('audio','chant',name,path)))
    if reference_relative in source_only_relative:
      raise ValueError('Audio manifest references source-only audio: '+source)
    audio_source=os.path.abspath(os.path.join(os.path.dirname(manifest_path),path))
    audio_path=os.path.realpath(audio_source)
    if os.path.commonpath([audio_root,audio_path])!=audio_root:
      raise ValueError('Audio segment outside audio directory: '+source)
    require_file(audio_path)

h=open(SRC+'/index.html',encoding='utf8').read()
entry_scripts=[local_src(script) for script in re.findall(r'<script src="([^"]+)"></script>',h)]
for script in entry_scripts:
  require_file(os.path.join(SRC,script))
# 保留按需脚本的原字节。入口引用内容指纹路径，避免缓存到不同版本的同名文件。
activity_files={}
activity_manifest=re.search(r'<script type="application/json" id="activityScripts">(.*?)</script>',h,re.DOTALL)
if not activity_manifest and 'js/activity-scripts.js' in entry_scripts:
  raise ValueError('Missing activity script manifest')
if activity_manifest:
  activity_paths=json.loads(activity_manifest.group(1))
  if not isinstance(activity_paths,dict) or not activity_paths:
    raise ValueError('Expected a nonempty activity script manifest')
  for activity,path in activity_paths.items():
    if (not re.fullmatch(r'[a-z]+',activity) or not isinstance(path,str) or
        not re.fullmatch(r'js/[a-z-]+\.js',path) or path in entry_scripts):
      raise ValueError('Invalid deferred activity script: '+activity)
    with open(os.path.join(SRC,path),'rb') as source:data=source.read()
    digest=hashlib.sha256(data).hexdigest()[:16]
    output=path[:-3]+'.'+digest+'.js'
    activity_paths[activity]=output
    activity_files[output]=data
  h=h[:activity_manifest.start(1)]+json.dumps(activity_paths,separators=(',',':'))+h[activity_manifest.end(1):]
css_path=os.path.join(SRC,'css','style.css')
with open(css_path,encoding='utf8') as css_file:css=css_file.read()
# 校验 CSS 引用的本地资源（含字体）；外链、片段和内嵌数据不属于本地文件。
src_root=os.path.realpath(SRC)
for _,url in re.findall(r'''url\(\s*(['"]?)(.*?)\1\s*\)''',css,flags=re.IGNORECASE):
  if not url or url.startswith(('#','//')):continue
  parsed=urlsplit(url)
  if parsed.scheme:continue
  path=unquote(parsed.path)
  if not path:continue
  resource=os.path.realpath(os.path.join(SRC,path.lstrip('/')) if path.startswith('/') else os.path.join(os.path.dirname(css_path),path))
  if os.path.commonpath([src_root,resource])!=src_root:
    raise ValueError('CSS resource outside source directory: '+url)
  require_file(resource)
h=re.sub(r'<link rel="stylesheet" href="css/style\.css(?:\?[^"]*)?">','<style>\n'+css.replace('url("../assets/','url("assets/')+'\n</style>',h,count=1)
def rep(m):
  p=local_src(m.group(1))
  if p.startswith('lib/'):return m.group(0)
  return '<script>\n'+open(SRC+'/'+p,encoding='utf8').read().replace('</script','<\\/script')+'\n</script>'
h=re.sub(r'<script src="([^"]+)"></script>',rep,h)
files={'index.html':h.encode('utf8'),**activity_files}
for notice in fx_notices:
  with open(os.path.join(SRC,notice),'rb') as source:files[notice]=source.read()
for top in ['assets','audio','data','lib']:
  for r,dirs,fs in os.walk(SRC+'/'+top):
    # 已否决的哼唱候选保留在源码中，但不进入任何发布产物。
    if top=='audio' and os.path.relpath(r,SRC)=='audio':
      dirs[:]=[name for name in dirs if name!='hum-candidates']
    for f in fs:
      p=os.path.join(r,f);rel=os.path.relpath(p,SRC).replace(os.sep,'/')
      if os.path.normcase(os.path.normpath(rel)) in source_only_relative:continue
      files[rel]=open(p,'rb').read()
# texts/：只发布运行时要读的 json（原始来源与校验脚本留在仓库）
for f in sorted(os.listdir(SRC+'/texts')):
  if f.endswith('.json'):files['texts/'+f]=open(SRC+'/texts/'+f,'rb').read()
# 先读完所有输入，再清理输出；输入读取失败时保留上一次构建。
for d in ['dist','b64','site']:shutil.rmtree(D+'/'+d,ignore_errors=True);os.makedirs(D+'/'+d)
man=[]
for rel,b in sorted(files.items()):
  for base in ['dist','site']:
    o=os.path.join(D,base,rel);os.makedirs(os.path.dirname(o),exist_ok=True);open(o,'wb').write(b)
  bp=D+'/b64/'+rel.replace('/','__')+'.b64';open(bp,'w').write(base64.b64encode(b).decode())
  man.append({'file':rel,'sha':hashlib.sha1(b).hexdigest(),'size':len(b),'b64':bp})
with open(D+'/manifest.json','w',encoding='utf8') as manifest:
  json.dump(man,manifest,indent=1,ensure_ascii=False)

# 配置与运行文件分开，避免把平台专用文件上传为静态资源。
# 长缓存的路径只来自上面以源文件字节计算出的指纹。
entry_cache='public, max-age=0, must-revalidate'
script_cache='public, max-age=31536000, immutable'
cache_rules=[('/',entry_cache),('/index.html',entry_cache)]
cache_rules.extend(('/'+path,script_cache) for path in sorted(activity_files))
cloudflare_dir=os.path.join(D,'hosting','cloudflare')
vercel_dir=os.path.join(D,'hosting','vercel')
os.makedirs(cloudflare_dir,exist_ok=True)
os.makedirs(vercel_dir,exist_ok=True)
with open(os.path.join(cloudflare_dir,'_headers'),'w',encoding='utf8',newline='\n') as headers:
  headers.write(''.join(f'{path}\n  Cache-Control: {value}\n\n' for path,value in cache_rules))
with open(os.path.join(vercel_dir,'vercel.json'),'w',encoding='utf8',newline='\n') as config:
  json.dump({'$schema':'https://openapi.vercel.sh/vercel.json','headers':[
    {'source':path,'headers':[{'key':'Cache-Control','value':value}]} for path,value in cache_rules
  ]},config,indent=2)
  config.write('\n')
print(len(man),'files',sum(m['size'] for m in man),'bytes')
