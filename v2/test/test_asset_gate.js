const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{EventEmitter}=require('node:events');
const sourcePath=path.join(__dirname,'../js/asset-gate.js');
function setup(outcomes={},options={}){
 const source=fs.readFileSync(sourcePath,'utf8'),window={};vm.runInNewContext(source,{window,Promise,Map,Set,JSON,Array,Object,String,queueMicrotask});
 const textures=new Set(),calls=[],construction=[],loader=new EventEmitter(),inflight=new Set();let active=false,starts=0;
 loader.imageLoadType='XHR';loader.maxRetries=2;loader.list=[];
 // Phaser 3.90 accepts files while loading. Cache insertion precedes filecomplete;
 // nextFile removes a failed file from inflight before synchronous loaderror listeners.
 const checkComplete=()=>{if(active&&!loader.list.length&&!inflight.size){active=false;loader.emit('complete')}};
 const complete=(url,ok=true)=>{const item=[...inflight].find(file=>file.url===url);assert(item,`not inflight: ${url}`);inflight.delete(item);
  if(ok===true){textures.add(item.key);loader.emit('filecomplete',item.key,item.type,{})}
  else if(ok!== 'decode')loader.emit('loaderror',item);
  checkComplete();
 };
 const launch=()=>{for(const item of loader.list.splice(0)){inflight.add(item);if(!options.manual)setImmediate(()=>{
  const values=outcomes[item.url]||[];complete(item.url,values.length?values.shift():true);
 })}};
 const tick=()=>{if(active){launch();checkComplete()}};
 const add=item=>{assert(![...loader.list,...inflight].some(file=>file.key===item.key),`duplicate queued key: ${item.key}`);calls.push(item);loader.list.push(item);if(active&&!options.manual)setImmediate(tick)};
 loader.image=(key,url,xhrSettings)=>{construction.push({type:'image',xhrSettings,maxRetries:loader.maxRetries});if(options.throwType==='image')throw Error('image construction failed');add({key,url,mode:loader.imageLoadType,type:'image'})};
 loader.spritesheet=(key,url,config,xhrSettings)=>{construction.push({type:'spritesheet',xhrSettings,maxRetries:loader.maxRetries});if(options.throwType==='spritesheet')throw Error('spritesheet construction failed');add({key,url,config,type:'spritesheet'})};
 loader.isLoading=()=>active;
 loader.start=()=>{assert.equal(active,false,'不得并发启动同一 Loader');starts++;active=true;launch();checkComplete()};
 const events=new EventEmitter(),scene={load:loader,textures:{exists:key=>textures.has(key)},events};
 return {gate:window.AssetGate.create(scene),textures,calls,construction,loader,events,complete,tick,inflight,starts:()=>starts};
}
const image=(key,url,fallback)=>({key,url,type:'image',fallback});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
for(const type of ['image','spritesheet']){
 const descriptor=type==='image'?image('bounded','bounded.png'):{key:'bounded',url:'bounded.png',type,frameConfig:{frameWidth:56,frameHeight:56}};
 test(`${type} 构造时设置单文件 XHR 超时和零重试，随后恢复 Loader 重试设置`,async()=>{
  const t=setup({}, {manual:true});t.loader.maxRetries=7;
  const pending=t.gate.ensure([descriptor]);await flush();
  assert.equal(t.construction[0].xhrSettings?.timeout,30000);
  assert.equal(t.construction[0].maxRetries,0);
  assert.equal(t.loader.maxRetries,7);
  t.complete('bounded.png');assert.equal(await pending,true);
 });
 test(`${type} 构造抛错时返回失败并恢复 Loader 重试设置`,async()=>{
  const t=setup({}, {throwType:type});t.loader.maxRetries=7;
  assert.equal(await t.gate.ensure([descriptor]),false);
  assert.equal(t.loader.maxRetries,7);
  assert.equal(t.construction[0].maxRetries,0);
 });
}
function withGame(t){
 const nodes=new Map(),listeners=new Map(),node=id=>{if(!nodes.has(id)){const classes=new Set(['hidden']);nodes.set(id,{textContent:'',classList:{contains:value=>classes.has(value),add:value=>classes.add(value),remove:value=>classes.delete(value)}})}return nodes.get(id)};
 const document={getElementById:id=>id==='fishRule'?null:node(id),addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}};
 const context={window:{},document,MAPS:{},Look:{choices:[]},FISH:[],Phaser:{Scene:class{}},Promise,setTimeout:()=>{},clearTimeout(){}};
 const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');vm.createContext(context);vm.runInContext(source.slice(0,source.indexOf('window.Game=Game;'))+'\nwindow.Game=Game;',context);
 const G=context.window.Game;G.game={textures:{exists:key=>t.textures.has(key)}};G.assetGate=t.gate;
 return {G,node,listeners};
}
test('已缓存资源不会重复请求，空清单立即成功',async()=>{
 const t=setup();t.textures.add('ready');assert.equal(await t.gate.ensure([image('ready','ready.png')]),true);
 assert.equal(await t.gate.ensure([]),true);assert.equal(t.calls.length,0);
});
test('并发相同 key 合并；不同资源全部就绪',async()=>{
 const t=setup(),a=image('a','a.png'),b=image('b','b.png');
 assert.deepEqual(await Promise.all([t.gate.ensure([a]),t.gate.ensure([a,b]),t.gate.ensure([b])]),[true,true,true]);
 assert.equal(t.calls.filter(x=>x.key==='a').length,1);assert.equal(t.calls.filter(x=>x.key==='b').length,1);
});
test('A 挂起时新 B 加入活跃 Loader，B 完成不必等 A',async()=>{
 const t=setup({}, {manual:true}),a=image('a','a.png'),b=image('b','b.png');
 let aResult,bResult,jointResult;const first=t.gate.ensure([a]).then(value=>{aResult=value});await flush();
 const second=t.gate.ensure([b]).then(value=>{bResult=value}),joint=t.gate.ensure([a,b]).then(value=>{jointResult=value});await flush();
 assert.equal(t.calls.filter(file=>file.key==='b').length,1,'B must join the active Loader while A is held');
 assert.equal(t.starts(),1,'adding B must not restart the active Loader');t.tick();t.complete('b.png');await flush();
 assert.equal(bResult,true);assert.equal(aResult,undefined);assert.equal(jointResult,undefined);
 t.complete('a.png');await Promise.all([first,second,joint]);assert.equal(aResult,true);assert.equal(jointResult,true);
});
test('同批 B 已缓存并发出 filecomplete 时，只结算 B；联合请求继续等 A',async()=>{
 const t=setup({}, {manual:true}),a=image('a','a.png'),b=image('b','b.png');
 let bResult,jointResult;const joint=t.gate.ensure([a,b]).then(value=>{jointResult=value}),second=t.gate.ensure([b]).then(value=>{bResult=value});await flush();
 t.complete('b.png');await flush();assert.equal(t.textures.has('b'),true);assert.equal(t.loader.isLoading(),true);
 assert.equal(bResult,true,'cached B must settle on its own filecomplete');assert.equal(jointResult,undefined);
 t.complete('a.png');await Promise.all([joint,second]);assert.equal(jointResult,true);
});
test('活跃队列内主图失败时同步加入同 key 回退，不等其他挂起资源',async()=>{
 const t=setup({}, {manual:true});let result;
 const held=t.gate.ensure([image('held','held.png')]);await flush();
 const map=t.gate.ensure([image('map','map.webp','map.png')]).then(value=>{result=value});await flush();
 t.tick();assert(t.inflight.size>=2,'map primary must join held load');t.complete('map.webp',false);
 assert(t.loader.list.some(file=>file.url==='map.png'),'fallback must be queued synchronously inside loaderror');
 t.tick();t.complete('map.png');await flush();assert.equal(result,true);assert.equal(t.loader.isLoading(),true);
 t.complete('held.png');await Promise.all([held,map]);
});
test('最后一个主图 loaderror 内同步追加回退，不产生过早 complete',async()=>{
 const t=setup({}, {manual:true}),completions=[];t.loader.on('complete',()=>completions.push('complete'));
 const promise=t.gate.ensure([image('map','map.webp','map.png')]);await flush();t.complete('map.webp',false);
 assert.deepEqual(completions,[],'sync fallback keeps Loader alive after nextFile removes failed primary');
 assert(t.loader.list.some(file=>file.url==='map.png'));t.tick();t.complete('map.png');assert.equal(await promise,true);
 assert.equal(completions.length,1);assert.equal(t.starts(),1);
});
test('没有 loaderror 的解码失败由 complete 兜底回退；普通资源失败可重试',async()=>{
 const t=setup({'map.webp':['decode'],'map.png':[true],'bad.png':['decode',true]});
 assert.equal(await t.gate.ensure([image('map','map.webp','map.png')]),true);
 assert.equal(await t.gate.ensure([image('bad','bad.png')]),false);assert.equal(await t.gate.ensure([image('bad','bad.png')]),true);
});
test('精灵表可在其他资源挂起时完成并保留帧配置',async()=>{
 const t=setup({}, {manual:true}),config={frameWidth:56,frameHeight:56},sheet={key:'sheet',url:'sheet.png',type:'spritesheet',frameConfig:config};let result;
 const held=t.gate.ensure([image('held','held.png')]);await flush();const promise=t.gate.ensure([sheet]).then(value=>{result=value});await flush();
 assert.equal(t.calls.filter(file=>file.key==='sheet').length,1);t.tick();t.complete('sheet.png');await flush();
 assert.equal(result,true);assert.deepEqual(t.calls.find(file=>file.key==='sheet').config,config);t.complete('held.png');await Promise.all([held,promise]);
});
test('真实 gate 与 UI：取消 A 后 B 单独就绪即可进入，A 迟到只保留缓存',async()=>{
 const t=setup({}, {manual:true}),h=withGame(t),a=image('a','a.png'),b=image('b','b.png');let oldEntered=0,newEntered=0;
 h.G.waitForAssets([a],()=>true,()=>oldEntered++);await flush();h.listeners.get('keydown')({type:'keydown',repeat:false});
 assert.equal(h.node('assetStatus').classList.contains('hidden'),true);
 h.G.waitForAssets([b],()=>true,()=>newEntered++);await flush();assert.match(h.node('assetStatus').textContent,/正在准备/);
 assert(t.calls.some(file=>file.key==='b'),'new UI intent must not queue behind cancelled A');t.tick();t.complete('b.png');await flush();
 assert.equal(newEntered,1);assert.equal(oldEntered,0);assert.equal(h.node('assetStatus').classList.contains('hidden'),true);assert.equal(t.loader.isLoading(),true);
 t.complete('a.png');await flush();assert.equal(oldEntered,0);assert.equal(t.textures.has('a'),true);
 h.G.waitForAssets([a],()=>true,()=>newEntered++);assert.equal(newEntered,2);assert.equal(t.calls.filter(file=>file.key==='a').length,1);
});
test('真实 gate 与 UI：取消后超时前重入同 key 共享原请求',async()=>{
 const t=setup({}, {manual:true}),h=withGame(t),a=image('a','a.png');let oldEntered=0,newEntered=0;
 h.G.waitForAssets([a],()=>true,()=>oldEntered++);await flush();h.listeners.get('keydown')({type:'keydown',repeat:false});
 h.G.waitForAssets([a],()=>true,()=>newEntered++);await flush();
 assert.equal(t.calls.filter(file=>file.key==='a').length,1);t.complete('a.png');await flush();
 assert.equal(oldEntered,0);assert.equal(newEntered,1);assert.equal(t.textures.has('a'),true);
});
test('真实 gate 与 UI：同批 A 挂起时 B 缓存结果结束新等待，旧联合意图不恢复',async()=>{
 const t=setup({}, {manual:true}),h=withGame(t),a=image('a','a.png'),b=image('b','b.png');let oldEntered=0,newEntered=0;
 h.G.waitForAssets([a,b],()=>true,()=>oldEntered++);await flush();h.G.waitForAssets([b],()=>true,()=>newEntered++);await flush();
 t.complete('b.png');await flush();assert.equal(newEntered,1);assert.equal(oldEntered,0);assert.equal(h.G._assetWait,null);assert.equal(h.node('assetStatus').classList.contains('hidden'),true);
 t.complete('a.png');await flush();assert.equal(oldEntered,0);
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
test('描述签名冲突和重复描述冲突都不污染有效的共享请求',async()=>{
 const t=setup({}, {manual:true}),map=image('map','map.webp','map.png');const pending=t.gate.ensure([map]);await flush();
 assert.equal(await t.gate.ensure([{...map,fallback:'other.png'}]),false);
 assert.equal(await t.gate.ensure([image('x','x.png'),image('x','other.png')]),false);assert.equal(t.calls.length,1);
 t.complete('map.webp');assert.equal(await pending,true);
});
test('多轮成功失败和回退不增长 Loader 监听，shutdown 清理所有 gate 监听',async()=>{
 const t=setup({'bad.webp':[false,false,false],'bad.png':[false,false,false]});
 for(let round=0;round<3;round++){
  assert.equal(await t.gate.ensure([image('good'+round,'good'+round+'.png')]),true);
  assert.equal(await t.gate.ensure([image('bad','bad.webp','bad.png')]),false);
  for(const event of ['filecomplete','loaderror','complete'])assert(t.loader.listenerCount(event)<=1,event);
 }
 t.events.emit('shutdown');for(const event of ['filecomplete','loaderror','complete'])assert.equal(t.loader.listenerCount(event),0,event);
});
test('shutdown 后迟到的失败不触发回退，迟到的 filecomplete 不改变已失败请求',async()=>{
 const t=setup({}, {manual:true});const pending=t.gate.ensure([image('map','map.webp','map.png')]);await flush();t.events.emit('shutdown');
 assert.equal(await pending,false);t.complete('map.webp',false);t.textures.add('map');t.loader.emit('filecomplete','map','image',{});
 await flush();assert.equal(t.calls.length,1);assert.equal(await t.gate.ensure([image('map','map.webp','map.png')]),false);
 for(const event of ['filecomplete','loaderror','complete'])assert.equal(t.loader.listenerCount(event),0,event);
});
