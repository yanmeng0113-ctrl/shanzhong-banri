// 玩法脚本首次进入时加载。常驻的地图、存档和任务代码可直接使用原有模型。
(() => {
 const files=JSON.parse(document.getElementById('activityScripts').textContent);
 const constructors={
  dan:()=>DanScene,star:()=>StarScene,qin:()=>QinScene,herb:()=>HerbScene,
  field:()=>window.FieldScene,hut:()=>window.HutScene,jingshi:()=>JingshiScene,
  taiji:()=>TaijiScene,trail:()=>window.TrailScene
 };
 const pending=new Map();
 const failures=new Map();
 const scriptTimeout=14000;
 function readScene(id){
  // 经典脚本中的 class 不在 window 上，且在首次执行前可能未定义。
  try{return constructors[id]()}catch{return null}
 }
 function loadScript(id){
  return new Promise(resolve=>{
   const script=document.createElement('script');
   script.dataset.activityScript=id;
   let settled=false;
   const finish=scene=>{
    if(settled)return;
    settled=true;
    clearTimeout(timer);
    script.onload=script.onerror=null;
    if(scene)failures.delete(id);
    else{
     // A detached script can still execute once its network request completes.
     script.dataset.activityScriptExpired='true';
     failures.set(id,(failures.get(id)||0)+1);
    }
    script.remove();
    resolve(scene);
   };
   const timer=setTimeout(()=>finish(null),scriptTimeout);
   script.onload=()=>finish(readScene(id));
   script.onerror=()=>finish(null);
   const retry=failures.get(id);
   try{
    script.src=files[id]+(retry?'?retry='+retry:'');
    document.head.append(script);
   }catch{finish(null)}
  });
 }
 function load(id,scenes,key){
  if(!Object.hasOwn(files,id))return Promise.resolve(false);
  if(pending.has(id))return pending.get(id);
  const defined=readScene(id);
  const job=(defined?Promise.resolve(defined):loadScript(id))
   // 注册不启动场景。是否仍要进入由 Game 的导航意图检查决定。
   .then(Scene=>{
    if(typeof Scene!=='function')return false;
    if(!scenes.getScene(key))scenes.add(key,Scene);
    return !!scenes.getScene(key);
   })
   .catch(()=>false).finally(()=>pending.delete(id));
  pending.set(id,job);
  return job;
 }
 window.ActivityScripts={
  has:id=>Object.hasOwn(files,id),
  isExpired:()=>document.currentScript?.dataset.activityScriptExpired==='true',
  load
 };
})();
