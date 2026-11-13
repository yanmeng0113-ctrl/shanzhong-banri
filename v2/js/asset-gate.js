// 在常驻场景的 Loader 上串行加载纹理；每个 key 的并发请求共享结果。
// 调用方须在场景初始 preload 完成后创建 gate，且不要同时直接使用同一个 Loader。
(function(){
 function create(scene){
  const loader=scene.load,textures=scene.textures,pending=new Map();
  let running=false,scheduled=false,closed=false,cancelBatch=null;
  const exists=key=>textures.exists(key);
  const signature=d=>JSON.stringify([d.url,d.type||'image',d.frameConfig||null,d.fallback||null]);
  function schedule(){if(closed||running||scheduled)return;scheduled=true;Promise.resolve().then(()=>{scheduled=false;pump()})}
  function batch(entries,fallback){
   return new Promise(resolve=>{
    if(closed){resolve();return}
    let finished=false;
    const finish=()=>{if(finished)return;finished=true;loader.off('complete',finish);if(cancelBatch===finish)cancelBatch=null;resolve()};
    cancelBatch=finish;loader.once('complete',finish);
    try{
     for(const e of entries){
      const d=e.descriptor,url=fallback?d.fallback:d.url;
      if((d.type||'image')==='spritesheet')loader.spritesheet(d.key,url,d.frameConfig);
      else{
       const previous=loader.imageLoadType;
       // 地图使用原生图片解码，使不支持 WebP 的浏览器也可触发回退。
       if(d.fallback)loader.imageLoadType='HTMLImageElement';
       try{loader.image(d.key,url)}finally{loader.imageLoadType=previous}
      }
     }
     loader.start();
    }catch(_){finish()}
   });
  }
  async function pump(){
   if(closed||running)return;
   const entries=[...pending.values()].filter(e=>!e.started);
   if(!entries.length)return;
   running=true;entries.forEach(e=>{e.started=true});
   await batch(entries,false);
   if(!closed){const retry=entries.filter(e=>!exists(e.descriptor.key)&&e.descriptor.fallback);if(retry.length)await batch(retry,true)}
   for(const e of entries){if(pending.get(e.descriptor.key)!==e)continue;pending.delete(e.descriptor.key);e.resolve(!closed&&exists(e.descriptor.key))}
   running=false;schedule();
  }
  function ensure(descriptors){
   if(closed||!Array.isArray(descriptors))return Promise.resolve(false);
   const unique=new Map();
   for(const d of descriptors){
    if(!d||typeof d.key!=='string'||!d.key||typeof d.url!=='string'||!d.url||!['image','spritesheet'].includes(d.type||'image')||
      (d.fallback&&typeof d.fallback!=='string')||((d.type||'image')==='spritesheet'&&(!d.frameConfig||d.fallback)))return Promise.resolve(false);
    const prior=unique.get(d.key),entry=pending.get(d.key);
    if((prior&&signature(prior)!==signature(d))||(entry&&entry.signature!==signature(d)))return Promise.resolve(false);
    unique.set(d.key,d);
   }
   const waits=[];
   for(const d of unique.values()){
    if(exists(d.key))continue;
    let entry=pending.get(d.key);
    if(!entry){let resolve;const promise=new Promise(r=>{resolve=r});entry={descriptor:d,signature:signature(d),promise,resolve,started:false};pending.set(d.key,entry)}
    waits.push(entry.promise);
   }
   schedule();return Promise.all(waits).then(results=>results.every(Boolean));
  }
  scene.events.once('shutdown',()=>{
   closed=true;if(cancelBatch)cancelBatch();
   for(const entry of pending.values())entry.resolve(false);pending.clear();
  });
  return {ensure};
 }
 window.AssetGate={create};
})();
