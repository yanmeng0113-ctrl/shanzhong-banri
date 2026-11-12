import os,sys,json,time,urllib.request,hashlib
# usage: agnes_img.py prompt.txt out.png size [model]
pf,out,size=sys.argv[1],sys.argv[2],sys.argv[3]
model=sys.argv[4] if len(sys.argv)>4 else "agnes-image-2.5-flash"
prompt=open(pf).read().strip()
body=json.dumps({"model":model,"prompt":prompt,"size":size,"n":1}).encode()
req=urllib.request.Request("https://apihub.agnes-ai.com/v1/images/generations",data=body,headers={"Authorization":"Bearer "+os.environ["AGNES_API_KEY"],"Content-Type":"application/json"})
t=time.time()
try:
    r=json.load(urllib.request.urlopen(req,timeout=300))
except urllib.error.HTTPError as e:
    print("HTTP",e.code,e.read()[:500].decode(errors="ignore")); sys.exit(1)
json.dump(r,open(out+".resp.json","w"))
d=r["data"][0]
if d.get("b64_json"):
    import base64; open(out,"wb").write(base64.b64decode(d["b64_json"]))
else:
    open(out,"wb").write(urllib.request.urlopen(d["url"],timeout=120).read())
from PIL import Image
im=Image.open(out)
log={"ts":time.strftime("%Y-%m-%d %H:%M:%S"),"model":model,"size_req":size,"size_got":im.size,"prompt_file":pf,"out":out,"task_id":r.get("task_id"),"sha256":hashlib.sha256(open(out,"rb").read()).hexdigest(),"secs":round(time.time()-t,1)}
open("calls.jsonl","a").write(json.dumps(log)+"\n"); print(json.dumps(log))
