const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{EventEmitter}=require('node:events');
const sourcePath=path.join(__dirname,'../js/asset-gate.js');
function setup(outcomes={}){
 const source=fs.readFileSync(sourcePath,'utf8'),window={};vm.runInNewContext(source,{window,Promise,Map,Set,JSON,Array,Object,String,queueMicrotask});
 const textures=new Set(),calls=[],loader=new EventEmitter();let active=false;
 loader.imageLoadType='XHR';loader.list=[];
 loader.image=(key,url)=>loader.list.push({key,url,mode:loader.imageLoadType,type:'image'});
 loader.spritesheet=(key,url,config)=>loader.list.push({key,url,config,type:'spritesheet'});
 loader.start=()=>{assert.equal(active,false,'不得并发启动同一 Loader');active=true;const batch=loader.list.splice(0);calls.push(...batch);
  setImmediate(()=>{for(const item of batch){const values=outcomes[item.url]||[],ok=values.length?values.shift():true;
   if(ok)textures.add(item.key);else loader.emit('loaderror',{key:item.key,url:item.url});}
   active=false;loader.emit('complete');});};
 const events=new EventEmitter(),scene={load:loader,textures:{exists:key=>textures.has(key)},events};
 return {gate:window.AssetGate.create(scene),textures,calls,loader,events};
}
const image=(key,url,fallback)=>({key,url,type:'image',fallback});
test('已缓存资源不会重复请求，空清单立即成功',async()=>{
 const t=setup();t.textures.add('ready');assert.equal(await t.gate.ensure([image('ready','ready.png')]),true);
 assert.equal(await t.gate.ensure([]),true);assert.equal(t.calls.length,0);
});
test('并发相同 key 合并；不同资源顺序加载且全部就绪',async()=>{
 const t=setup(),a=image('a','a.png'),b=image('b','b.png');
 assert.deepEqual(await Promise.all([t.gate.ensure([a]),t.gate.ensure([a,b]),t.gate.ensure([b])]),[true,true,true]);
 assert.equal(t.calls.filter(x=>x.key==='a').length,1);assert.equal(t.calls.filter(x=>x.key==='b').length,1);
});
test('WebP 失败后使用图片元素加载 PNG；双失败后允许完整重试',async()=>{
 const t=setup({'map.webp':[false,false,true],'map.png':[true,false]});const map=image('map','map.webp','map.png');
 assert.equal(await t.gate.ensure([map]),true);assert.deepEqual(t.calls.map(x=>[x.url,x.mode]),[['map.webp','HTMLImageElement'],['map.png','HTMLImageElement']]);
 t.textures.delete('map');assert.equal(await t.gate.ensure([map]),false);assert.equal(t.textures.has('map'),false);
 assert.equal(await t.gate.ensure([map]),true);assert.equal(t.calls.filter(x=>x.url==='map.webp').length,3);
 assert.equal(t.loader.imageLoadType,'XHR');
});
test('普通失败与成功项目分别返回结果，失败 key 可重试',async()=>{
 const t=setup({'bad.png':[false,true]});const bad=image('bad','bad.png'),good=image('good','good.png');
 assert.deepEqual(await Promise.all([t.gate.ensure([bad]),t.gate.ensure([good])]),[false,true]);
 assert.equal(await t.gate.ensure([bad,good]),true);assert.equal(t.calls.filter(x=>x.key==='good').length,1);
});
test('精灵表保留帧配置，异步请求进行时同 key 冲突不得静默复用',async()=>{
 const t=setup(),sheet={key:'sheet',url:'sheet.png',type:'spritesheet',frameConfig:{frameWidth:56,frameHeight:56}};
 const first=t.gate.ensure([sheet]);const conflict=t.gate.ensure([{...sheet,url:'other.png'}]);
 assert.equal(await conflict,false);assert.equal(await first,true);assert.deepEqual(t.calls[0].config,{frameWidth:56,frameHeight:56});
});
test('场景关闭时未决请求返回失败且清理监听，不再开始加载',async()=>{
 const t=setup();const pending=t.gate.ensure([image('a','a.png')]);t.events.emit('shutdown');
 assert.equal(await pending,false);assert.equal(await t.gate.ensure([image('b','b.png')]),false);
 assert.equal(t.loader.listenerCount('loaderror'),0);assert.equal(t.loader.listenerCount('complete'),0);
});
test('加载中场景关闭会解除等待及监听；迟到的 complete 不复活请求',async()=>{
 const t=setup();const pending=t.gate.ensure([image('a','a.png')]);await Promise.resolve();
 assert.equal(t.loader.listenerCount('complete'),1);t.events.emit('shutdown');
 assert.equal(await pending,false);assert.equal(t.loader.listenerCount('complete'),0);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(await t.gate.ensure([image('b','b.png')]),false);
});
test('失败并发者共享一次请求；后续重试可恢复',async()=>{
 const t=setup({'bad.png':[false,true]});const bad=image('bad','bad.png');
 assert.deepEqual(await Promise.all([t.gate.ensure([bad]),t.gate.ensure([bad])]),[false,false]);
 assert.equal(t.calls.length,1);assert.equal(await t.gate.ensure([bad]),true);assert.equal(t.calls.length,2);
});
