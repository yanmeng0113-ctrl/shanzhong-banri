import os,sys,json,time,base64,urllib.request,hashlib
from PIL import Image
pf,out,size,ref=sys.argv[1:5]
prompt=open(pf).read().strip()
b=base64.b64encode(open(ref,'rb').read()).decode()
body=json.dumps({"model":"agnes-image-2.5-flash","prompt":prompt,"size":size,"n":1,"image":["data:image/png;base64,"+b]}).encode()
req=urllib.request.Request("https://apihub.agnes-ai.com/v1/images/generations",data=body,headers={"Authorization":"Bearer "+os.environ["AGNES_API_KEY"],"Content-Type":"application/json"})
t=time.time()
try: r=json.load(urllib.request.urlopen(req,timeout=300))
except urllib.error.HTTPError as e: print("HTTP",e.code,e.read()[:300]); sys.exit(1)
open(out,"wb").write(urllib.request.urlopen(r["data"][0]["url"],timeout=120).read())
im=Image.open(out)
log={"ts":time.strftime("%Y-%m-%d %H:%M:%S"),"model":"agnes-image-2.5-flash","mode":"i2i","ref":ref,"size_req":size,"size_got":im.size,"prompt_file":pf,"out":out,"task_id":r.get("task_id"),"sha256":hashlib.sha256(open(out,'rb').read()).hexdigest(),"secs":round(time.time()-t,1)}
open("calls.jsonl","a").write(json.dumps(log)+"\n"); print(json.dumps(log))
