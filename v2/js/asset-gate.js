// 在常驻场景的 Loader 上按 key 加载纹理；每个 key 的并发请求共享结果。
// 调用方须在场景初始 preload 完成后创建 gate，且不要同时直接使用同一个 Loader。
(function(){
 // 仅限制 XHR 网络阶段；HTMLImageElement 回退和解码不受该时限覆盖。
 const REQUEST_TIMEOUT_MS=30000;
 function create(scene){
  const loader=scene.load,textures=scene.textures,pending=new Map();
  let scheduled=false,closed=false;
  const exists=key=>textures.exists(key);
  const signature=d=>JSON.stringify([d.url,d.type||'image',d.frameConfig||null,d.fallback||null]);
  function schedule(){if(closed||scheduled)return;scheduled=true;Promise.resolve().then(()=>{scheduled=false;pump()})}
  function settle(e,ok){
   if(pending.get(e.descriptor.key)!==e)return;
   pending.delete(e.descriptor.key);e.resolve(!closed&&ok);
  }
  function enqueue(e){
   const d=e.descriptor,url=e.fallbackStarted?d.fallback:d.url,previousRetries=loader.maxRetries;e.started=true;
   try{
    // 不叠加 Phaser 默认自动重试；原生终止后由调用方显式重新请求。
    loader.maxRetries=0;
    if((d.type||'image')==='spritesheet')loader.spritesheet(d.key,url,d.frameConfig,{timeout:REQUEST_TIMEOUT_MS});
    else{
     const previous=loader.imageLoadType;
     // 地图使用原生图片解码，使不支持 WebP 的浏览器也可触发回退。
     if(d.fallback)loader.imageLoadType='HTMLImageElement';
     try{loader.image(d.key,url,{timeout:REQUEST_TIMEOUT_MS})}finally{loader.imageLoadType=previous}
    }
    return true;
   }catch(_){settle(e,false);return false}finally{loader.maxRetries=previousRetries}
  }
  function pump(){
   if(closed)return;
   let queued=false;
   for(const e of [...pending.values()])if(!e.started)queued=enqueue(e)||queued;
   // Phaser accepts additions during a load; only an idle Loader needs start().
   if(queued&&!loader.isLoading())try{loader.start()}catch(_){for(const e of [...pending.values()])if(e.started)settle(e,false)}
  }
  function onFileComplete(key){
   const e=pending.get(key);if(!closed&&e&&e.started&&exists(key))settle(e,true);
  }
  function onLoadError(file){
   const e=pending.get(file.key);if(closed||!e||!e.started)return;
   if(e.descriptor.fallback&&!e.fallbackStarted){
    // nextFile has removed the failed primary. Add its fallback synchronously
    // so Phaser sees a nonempty queue before checking whether loading is done.
    e.fallbackStarted=true;enqueue(e);
   }else settle(e,false);
  }
  function onComplete(){
   if(closed)return;
   for(const e of [...pending.values()]){
    if(!e.started)continue;
    if(exists(e.descriptor.key))settle(e,true);
    else if(e.descriptor.fallback&&!e.fallbackStarted){e.fallbackStarted=true;e.started=false;schedule()}
    else settle(e,false);
   }
  }
  loader.on('filecomplete',onFileComplete);loader.on('loaderror',onLoadError);loader.on('complete',onComplete);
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
    if(!entry){let resolve;const promise=new Promise(r=>{resolve=r});entry={descriptor:d,signature:signature(d),promise,resolve,started:false,fallbackStarted:false};pending.set(d.key,entry)}
    waits.push(entry.promise);
   }
   schedule();return Promise.all(waits).then(results=>results.every(Boolean));
  }
  scene.events.once('shutdown',()=>{
   closed=true;loader.off('filecomplete',onFileComplete);loader.off('loaderror',onLoadError);loader.off('complete',onComplete);
   for(const entry of pending.values())entry.resolve(false);pending.clear();
  });
  return {ensure};
 }
 window.AssetGate={create};
})();
