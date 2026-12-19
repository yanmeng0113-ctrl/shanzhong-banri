// 延迟资源请求只在意图仍有效时触发进入；取消、失败后可再次尝试。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
function setup(){
 const listeners=new Map(),nodes=new Map(),toasts=[],calls=[],pending=[],timers=[];let loaded=false;
 const node=id=>{if(!nodes.has(id)){const classes=new Set(['hidden']);nodes.set(id,{textContent:'',classList:{contains:v=>classes.has(v),add:v=>classes.add(v),remove:v=>classes.delete(v)}})}return nodes.get(id)};
 const document={getElementById:id=>id==='fishRule'?null:node(id),addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}};
 const MAPS=Object.fromEntries(['foot','outer','court','east','dao','home'].map(id=>[id,{key:'map_'+id}]));
 const c={window:{},document,MAPS,Dialog:{open:false},Panorama:{open(){},draw(){}},requestAnimationFrame(){},setTimeout:(fn,ms)=>{const t={fn,ms};timers.push(t);return t},clearTimeout:t=>{if(t)t.cancelled=true},Store:{get:()=>['foot','outer','court','east','dao']},Sfx:{door(){}},Look:{choices:['m_short','m_band','f_buns','f_long'].map(id=>({id}))},FISH:['jil','jin','ji','qing','mo'].map(id=>({id})),Phaser:{Scene:class{}},Promise};vm.createContext(c);
 vm.runInContext(source.slice(0,source.indexOf('window.Game=Game;'))+'\nwindow.Game=Game;',c);
 const G=c.window.Game;G.game={textures:{exists:()=>loaded}};
 G.assetGate={ensure(files){calls.push(files);return new Promise((resolve,reject)=>pending.push({resolve,reject}))}};
 G.ui.toast=(s,ms,scope)=>toasts.push({text:s,ms,scope});G.ui.clearToast=()=>{};
 return {G,c,node,listeners,toasts,calls,pending,timers,setLoaded:v=>loaded=v};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const files=[{key:'map_court',url:'assets/map_court.webp'}];
test('素材齐备但场景不存在时保留可玩的世界',()=>{
 const h=setup(),events=[];
 h.G.started=true;
 h.setLoaded(true);
 h.G.game.scene={getScene:()=>null,sleep:()=>events.push('sleep'),run:()=>events.push('run')};
 h.G.startMinigame('fishing');
 assert.equal(h.G.mg,null);
 assert.deepEqual(events,[]);
 assert.match(h.toasts.at(-1).text,/再试一次/);
});
test('已缓存资源同步进入，不重复请求',()=>{const h=setup();h.setLoaded(true);let entered=0;h.G.waitForAssets(files,()=>true,()=>entered++);assert.equal(entered,1);assert.equal(h.calls.length,0)});
test('加载成功且意图有效才进入，移除临时监听',async()=>{const h=setup();let entered=0;h.G.waitForAssets(files,()=>true,()=>entered++);await flush();assert.equal(h.calls.length,1);assert.equal(entered,0);h.pending[0].resolve(true);await flush();assert.equal(entered,1);assert.equal(h.listeners.size,0)});
test('后台带路期间资源就绪等待前台，取消后旧意图不恢复',async()=>{for(const cancel of [false,true]){const h=setup();let entered=0;h.G._hiddenGuidePause={};h.c.document.hidden=true;h.G.waitForAssets(files,()=>true,()=>entered++);await flush();h.pending[0].resolve(true);await flush();assert.equal(entered,0);assert(h.listeners.has('visibilitychange'));if(cancel)h.G.cancelAssetWait();h.c.document.hidden=false;h.listeners.get('visibilitychange')?.();assert.equal(entered,cancel?0:1);assert.equal(h.listeners.size,0)}});
test('取消后的玩法脚本在后台到达，也不会添加监听或启动场景',async()=>{
 const h=setup();let entered=0;
 const script=Promise.withResolvers();
 h.G.waitForAssets(files,()=>true,()=>entered++,{loadScene:()=>script.promise});
 await flush();
 h.G.cancelAssetWait();h.c.document.hidden=true;
 h.pending[0].resolve(true);script.resolve(true);
 await flush();
 assert.equal(h.listeners.size,0);
 assert.equal(entered,0);
});
test('用户按键或点击后旧请求完成不会进入',async()=>{for(const event of ['keydown','pointerdown']){const h=setup();let entered=0,cancelled=0;h.G.waitForAssets(files,()=>true,()=>entered++,{cancel:()=>cancelled++});await flush();h.listeners.get(event)({type:event,repeat:false});h.pending[0].resolve(true);await flush();assert.equal(entered,0,event);assert.equal(cancelled,1,event);assert.equal(h.listeners.size,0,event)}});
test('长按方向键的重复 keydown 不取消门口等待，新按键仍可取消',async()=>{const h=setup();let entered=0,cancelled=0;h.G.waitForAssets(files,()=>true,()=>entered++,{cancel:()=>cancelled++});await flush();h.listeners.get('keydown')({type:'keydown',repeat:true});assert.equal(cancelled,0);assert.equal(h.listeners.size,2);h.pending[0].resolve(true);await flush();assert.equal(entered,1)});
test('等待时记录尚未启动的已按住摇杆，以识别后续拖动',async()=>{const h=setup(),world={joy:{on:false}};h.G.waitForAssets(files,()=>true,()=>{},{world});assert.equal(h.G._assetWait.joy.vx,0);assert.equal(h.G._assetWait.joy.vy,0);h.G.cancelAssetWait();await flush()});
test('独立加载状态持续到完成，普通提示不覆盖状态且结束时不清普通提示',async()=>{const h=setup(),cleared=[];h.G.ui.clearToast=scope=>cleared.push(scope);h.G.waitForAssets(files,()=>true,()=>{});await flush();assert.equal(h.node('assetStatus').classList.contains('hidden'),false);assert.match(h.node('assetStatus').textContent,/正在准备场景/);h.G.ui.toast('解锁新袍色');assert.equal(h.node('assetStatus').classList.contains('hidden'),false);h.pending[0].resolve(true);await flush();assert.equal(h.node('assetStatus').classList.contains('hidden'),true);assert.equal(h.toasts.at(-1).text,'解锁新袍色');assert.deepEqual(cleared,[])});
test('旧请求结束不清除新请求的加载状态，失败提示独立且不会覆盖其他提示',async()=>{const h=setup();h.G.waitForAssets(files,()=>true,()=>{});await flush();h.G.waitForAssets(files,()=>true,()=>{});await flush();h.pending[0].resolve(true);await flush();assert.equal(h.node('assetStatus').classList.contains('hidden'),false);h.G.cancelAssetWait();assert.equal(h.node('assetStatus').classList.contains('hidden'),true);h.G.waitForAssets(files,()=>true,()=>{});await flush();h.G.ui.toast('解锁新袍色');h.pending[2].resolve(false);await flush();assert.equal(h.node('assetStatus').classList.contains('hidden'),false);assert.match(h.node('assetStatus').textContent,/再试一次/);assert.equal(h.toasts.at(-1).text,'解锁新袍色');assert.equal(h.timers.at(-1).ms,3200);h.timers.at(-1).fn();assert.equal(h.node('assetStatus').classList.contains('hidden'),true)});
test('旧失败定时器即使迟到也不清除新加载及新失败状态',async()=>{const h=setup();h.G.waitForAssets(files,()=>true,()=>{});await flush();h.pending[0].resolve(false);await flush();const old=h.timers.at(-1);h.G.waitForAssets(files,()=>true,()=>{});await flush();old.fn();assert.match(h.node('assetStatus').textContent,/正在准备/);assert.equal(h.node('assetStatus').classList.contains('hidden'),false);h.pending[1].resolve(false);await flush();const current=h.timers.at(-1);old.fn();assert.match(h.node('assetStatus').textContent,/再试一次/);assert.equal(h.node('assetStatus').classList.contains('hidden'),false);current.fn();assert.equal(h.node('assetStatus').classList.contains('hidden'),true)});
test('登录加载提示仍在昵称区域，取消和失败后可重试',async()=>{const h=setup();h.G.waitForAssets(files,()=>true,()=>{},{login:true});await flush();assert.match(h.node('nickErr').textContent,/正在准备/);assert.equal(h.node('assetStatus').classList.contains('hidden'),true);h.G.cancelAssetWait();assert.equal(h.node('nickErr').textContent,'');h.G.waitForAssets(files,()=>true,()=>{},{login:true});await flush();h.pending[1].resolve(false);await flush();assert.match(h.node('nickErr').textContent,/再试一次/)});
test('加载状态提供屏幕阅读器提示且不拦截鼠标触摸',()=>{const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../css/style.css'),'utf8');assert.match(html,/<div id="assetStatus"[^>]*role="status"[^>]*aria-live="polite"/);assert.match(html,/<div class="err" id="nickErr"[^>]*role="status"[^>]*aria-live="polite"/);assert.match(css,/#assetStatus\{[^}]*pointer-events:none/)});
test('更新的请求取代旧请求，旧结果不能覆盖新的意图',async()=>{const h=setup();let first=0,second=0;h.G.waitForAssets(files,()=>true,()=>first++);await flush();h.G.waitForAssets(files,()=>true,()=>second++);await flush();h.pending[0].resolve(true);await flush();assert.equal(first,0);assert.equal(second,0);h.pending[1].resolve(true);await flush();assert.equal(second,1)});
test('新操作所需资源已缓存时，立即进入并取消旧等待',async()=>{const h=setup();let first=0,second=0;h.G.waitForAssets(files,()=>true,()=>first++);await flush();h.setLoaded(true);h.G.waitForAssets(files,()=>true,()=>second++);assert.equal(second,1);h.pending[0].resolve(true);await flush();assert.equal(first,0);assert.equal(h.listeners.size,0)});
test('失败或异常提示后可重试且不污染启动错误',async()=>{for(const reject of [false,true]){const h=setup();let entered=0,failed=0;h.G.waitForAssets(files,()=>true,()=>entered++,{fail:()=>failed++});await flush();if(reject)h.pending[0].reject(new Error('network'));else h.pending[0].resolve(false);await flush();assert.equal(entered,0);assert.equal(failed,1);assert.match(h.node('assetStatus').textContent,/再试一次/);assert.equal(h.G._assetWait,null);h.G.waitForAssets(files,()=>true,()=>entered++);await flush();h.pending[1].resolve(true);await flush();assert.equal(entered,1)}});
test('资源成功但场景意图已失效时清理状态，不启动旧操作',async()=>{const h=setup();let entered=0,cancelled=0;h.G.waitForAssets(files,()=>false,()=>entered++,{cancel:()=>cancelled++});await flush();h.pending[0].resolve(true);await flush();assert.equal(entered,0);assert.equal(cancelled,1);assert.equal(h.listeners.size,0)});
test('观星资源失败不阻止无关钓鱼活动；所用资源失败可稍后重试',async()=>{
 const h=setup(),loaded=new Set(),requests=[],w={hero:{x:10,y:20,setVelocity(){}},scene:{isActive:()=>true},mapId:'foot'};
 h.c.window.__world=w;h.G.started=true;h.G.ui.blocked=()=>false;h.G.ui.setAct=()=>{};h.G.ui.closeResult=()=>{};h.G.game={textures:{exists:k=>loaded.has(k)},scene:{getScene:()=>({}),sleep(){},run(){}}};
 let starFails=true;h.G.assetGate={ensure:async list=>{requests.push([...list].map(d=>d.key));if(starFails&&list.some(d=>d.key==='bg_star'))return false;list.forEach(d=>loaded.add(d.key));return true}};
 h.G.startMinigame('star');await flush();assert.equal(h.G.mg,null);assert.match(h.node('assetStatus').textContent,/再试一次/);
 h.G.startMinigame('fishing');await flush();assert.equal(h.G.mg,'fishing');assert(requests[1].includes('fish_ji'));assert(!requests[1].includes('bg_star'));h.G.mg=null;
 starFails=false;h.G.startMinigame('star');await flush();assert.equal(h.G.mg,'star');assert(requests[2].includes('bg_star'));
});
test('活动等待停止旧导航和到达惯性，精灵帧末同步不误判为主动走开',async()=>{
 const h=setup(),loaded=new Set(),velocity=[],hero={x:163.6,y:677.1,body:{position:{x:158,y:667}},setVelocity:(x,y)=>velocity.push([x,y])},w={hero,target:{x:100,y:100},_navProgress:{x:1,y:1},scene:{isActive:()=>true},mapId:'court'};
 h.c.window.__world=w;h.G.started=true;h.G.ui.blocked=()=>false;h.G.ui.setAct=()=>{};h.G.ui.closeResult=()=>{};h.G.game={textures:{exists:k=>loaded.has(k)},scene:{getScene:()=>({}),sleep(){},run(){}}};
 let finish;h.G.assetGate={ensure:list=>new Promise(resolve=>{finish=()=>{list.forEach(d=>loaded.add(d.key));resolve(true)}})};
 h.G.startMinigame('fishing');assert.deepEqual(velocity,[[0,0]]);assert.equal(w.target,null);assert.equal(w._navProgress,null);assert.equal(h.G._assetWait.world,w);await flush();hero.x=165.2;hero.y=672.6;finish();await flush();assert.equal(h.G.mg,'fishing');
});
test('活动资源已缓存时保留原来的同步进入路径',()=>{
 const h=setup(),hero={x:100,y:100,setVelocity(){throw Error('cached path must not stop movement')}},w={hero,target:{x:1,y:2},scene:{isActive:()=>true},mapId:'court'};
 h.c.window.__world=w;h.G.started=true;h.setLoaded(true);h.G.ui.setAct=()=>{};h.G.ui.closeResult=()=>{};h.G.game.scene={getScene:()=>({}),sleep(){},run(){}};
 h.G.startMinigame('fishing');assert.equal(h.G.mg,'fishing');assert.deepEqual(w.target,{x:1,y:2});
});
test('活动等待期间碰撞体真实移动时不启动过期活动',async()=>{
 const h=setup(),loaded=new Set(),hero={x:100,y:100,body:{position:{x:93,y:92}},setVelocity(){}},w={hero,scene:{isActive:()=>true},mapId:'court'};
 h.c.window.__world=w;h.G.started=true;h.G.ui.blocked=()=>false;h.G.ui.setAct=()=>{};h.G.ui.closeResult=()=>{};h.G.game={textures:{exists:k=>loaded.has(k)},scene:{getScene:()=>({}),sleep(){},run(){}}};
 let finish;h.G.assetGate={ensure:list=>new Promise(resolve=>{finish=()=>{list.forEach(d=>loaded.add(d.key));resolve(true)}})};
 h.G.startMinigame('fishing');await flush();hero.body.position.x+=4;finish();await flush();assert.equal(h.G.mg,null);
});
test('地图带路等待先停止旧导航，精灵帧末同步不误判为走开',async()=>{
 const h=setup(),velocity=[],fades=[],timers=[],hero={x:163.6,y:677.1,body:{position:{x:158,y:667}},setVelocity:(x,y)=>velocity.push([x,y])};
 const w={hero,target:{x:5,y:6},_navProgress:{x:1,y:2},mapId:'foot',scene:{isActive:()=>true,restart:d=>fades.push(d)},cameras:{main:{fadeOut:()=>fades.push('out'),fadeIn:()=>fades.push('in')}},time:{delayedCall:(ms,fn)=>timers.push(fn)}};
 h.c.window.__world=w;h.G.started=true;h.G.ui.blocked=()=>false;h.G.travel('court');assert.equal(w.target,null);assert.equal(w._navProgress,null);assert.deepEqual(velocity,[[0,0]]);assert.equal(h.G._assetWait.world,w);await flush();
 hero.x=165.2;hero.y=672.6;h.pending[0].resolve(true);await flush();assert.deepEqual(fades,['out']);timers[0]();assert.equal(fades[1].map,'court');
});
test('地图等待中的新输入取消旧目的地，失败仍可重试',async()=>{
 const h=setup(),fades=[],hero={x:100,y:100,body:{position:{x:93,y:92}},setVelocity(){}},w={hero,mapId:'foot',target:{},scene:{isActive:()=>true,restart(){}},cameras:{main:{fadeOut:()=>fades.push('out'),fadeIn(){}}},time:{delayedCall(){}}};
 h.c.window.__world=w;h.G.started=true;h.G.ui.blocked=()=>false;h.G.travel('court');await flush();h.listeners.get('keydown')({type:'keydown',repeat:false});h.pending[0].resolve(true);await flush();assert.deepEqual(fades,[]);
 h.G.travel('court');await flush();h.pending[1].resolve(false);await flush();assert.match(h.node('assetStatus').textContent,/再试一次/);assert.deepEqual(fades,[]);
 h.G.travel('court');await flush();h.pending[2].resolve(true);await flush();assert.deepEqual(fades,['out']);
});
test('地图资源已缓存时保持同步切图且不清理旧导航',()=>{
 const h=setup(),fades=[],hero={x:10,y:20,setVelocity(){throw Error('cached travel must not stop movement')}},target={x:1,y:2};
 const w={hero,target,mapId:'foot',scene:{isActive:()=>true,restart(){}},cameras:{main:{fadeOut:()=>fades.push('out'),fadeIn(){}}},time:{delayedCall(){}}};
 h.c.window.__world=w;h.G.started=true;h.setLoaded(true);h.G.travel('court');assert.deepEqual(fades,['out']);assert.equal(w.target,target);assert.equal(h.calls.length,0);
});
function mapSetup(mg=null){
 const h=setup(),events=[],w={hero:{x:10,y:20,setVelocity(x,y){events.push(['velocity',x,y])}},scene:{isActive:()=>true},mapId:'foot'};
 const scene={scene:{isActive:()=>true,pause:()=>events.push(['pause'])}};
 h.c.window.__world=w;h.G.started=true;h.G.mg=mg;h.G.game.scene={getScene:()=>scene,resume:name=>events.push(['resume',name])};
 h.G.renderMap=()=>events.push(['render']);h.c.Panorama.open=()=>events.push(['open']);return {...h,w,events};
}
test('失败后进入缓存的全景地图会清理旧失败状态并保留普通提示',async()=>{
 const h=mapSetup();h.G.waitForAssets(files,()=>true,()=>{});await flush();h.pending[0].resolve(false);await flush();const old=h.timers.at(-1);assert.match(h.node('assetStatus').textContent,/再试一次/);
 h.G.ui.toast('解锁新袍色');h.setLoaded(true);h.G.openMap();assert.equal(h.node('assetStatus').classList.contains('hidden'),true);assert.equal(h.toasts.at(-1).text,'解锁新袍色');old.fn();assert.equal(h.node('map').classList.contains('hidden'),false);
});
test('失败后进入缓存活动会清理旧失败状态并保留普通提示',async()=>{
 const h=setup(),w={hero:{x:10,y:20},scene:{isActive:()=>true},mapId:'foot'};h.c.window.__world=w;h.G.started=true;h.G.ui.setAct=()=>{};h.G.ui.closeResult=()=>{};h.G.game.scene={getScene:()=>({}),sleep(){},run(){}};
 h.G.waitForAssets(files,()=>true,()=>{});await flush();h.pending[0].resolve(false);await flush();const old=h.timers.at(-1);h.G.ui.toast('解锁新袍色');h.setLoaded(true);h.G.startMinigame('fishing');assert.equal(h.G.mg,'fishing');assert.equal(h.node('assetStatus').classList.contains('hidden'),true);assert.equal(h.toasts.at(-1).text,'解锁新袍色');old.fn();assert.equal(h.G.mg,'fishing');
});
test('退出游戏时清理旧失败状态，不清普通提示',async()=>{
 const h=setup();h.G.started=true;h.G.waitForAssets(files,()=>true,()=>{});await flush();h.pending[0].resolve(false);await flush();const old=h.timers.at(-1);h.G.ui.toast('解锁新袍色');
 h.G.cancelTaskGuide=()=>{};h.G.saveLocation=()=>{};h.G.ui.setAct=()=>{};h.G.ui.showLogin=()=>{};h.G.game.scene={isActive:()=>false};h.c.Sfx.suspend=()=>{};h.node('enter').focus=()=>{};
 h.G.exit();assert.equal(h.node('assetStatus').classList.contains('hidden'),true);assert.equal(h.toasts.at(-1).text,'解锁新袍色');assert.equal(h.G.started,false);old.fn();
});
function journalSetup(){
 const h=mapSetup();let shown=0;h.c.Journal={pending:()=>shown===0,snapshot:()=>({date:'2026-11-12'}),markShown:()=>{shown++;return true}};
 h.c.setTimeout=setTimeout;h.G.game.scene.isActive=()=>true;h.G.ui.blocked=()=>!h.node('map').classList.contains('hidden')||!h.node('bag').classList.contains('hidden');
 h.G.renderJournal=()=>{};h.node('journalClose').focus=()=>{};return {...h,shown:()=>shown};
}
test('全景显示时不标记札记，关闭后原队列可恢复',async()=>{
 const h=journalSetup();h.G.openMap();await flush();h.G.tryJournal();assert.equal(h.shown(),0);assert.equal(h.node('journal').classList.contains('hidden'),true);
 h.G.closeMap();
 h.G.queueJournal();await new Promise(resolve=>setTimeout(resolve,10));assert.equal(h.shown(),1);assert.equal(h.node('journal').classList.contains('hidden'),false);
});
test('全景成功或出现新弹层及离开游戏时，札记仍遵守原显示条件',async()=>{
 const h=journalSetup();h.G.openMap();await flush();h.pending[0].resolve(true);await flush();h.G.tryJournal();assert.equal(h.shown(),0);
 h.G.closeMap();h.node('bag').classList.remove('hidden');h.G.tryJournal();assert.equal(h.shown(),0);
 h.node('bag').classList.add('hidden');h.G.started=false;h.G.tryJournal();assert.equal(h.shown(),0);
 h.G.started=true;h.G.queueJournal();await new Promise(resolve=>setTimeout(resolve,10));assert.equal(h.shown(),1);
});
test('全景目录同步可用：六张图独立请求，失败不阻塞，重开仅补缺图',async()=>{
 const h=mapSetup(),loaded=new Set();let draws=0;
 h.G.game.textures.exists=key=>loaded.has(key);h.c.Panorama.draw=()=>draws++;
 h.G.openMap();assert.equal(h.node('map').classList.contains('hidden'),false);assert.equal(h.calls.length,6);
 assert(h.calls.every(a=>a.length===1));const list=h.calls.flat();
 assert.deepEqual(list.map(d=>d.key).sort(),['map_court','map_dao','map_east','map_foot','map_home','map_outer']);
 assert(list.every(d=>d.url.endsWith('.webp')&&d.fallback.endsWith('.png')));
 h.pending.forEach((p,i)=>{if(i)loaded.add(list[i].key);p.resolve(i!==0)});await flush();
 assert.equal(draws,5);assert(h.G._assetWait==null);
 assert.equal(h.node('map').classList.contains('hidden'),false);assert(h.node('assetStatus').classList.contains('hidden'));
 h.G.closeMap();h.G.openMap();assert.equal(h.calls.length,7);assert.equal(h.calls[6][0].key,list[0].key);
 h.pending[6].resolve(true);await flush();assert.equal(draws,6);assert.equal(h.events.filter(e=>e[0]==='open').length,2);
});
test('活动中全景立即暂停，真实 Esc 关闭全景且只恢复一次，迟到的缩略图不能重开',async()=>{
 const h=mapSetup('fishing');h.G.openMap();await flush();
 assert.deepEqual(h.events,[['pause'],['render'],['open']]);assert.equal(h.G._mapPausedMg,'fishing');
 h.node('map').querySelector=selector=>selector==='[data-close="map"]'?{click:()=>h.G.closeMap()}:null;
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/dismiss.js'),'utf8'),h.c);
 let prevented=false;h.listeners.get('keydown')({type:'keydown',key:'Escape',repeat:false,preventDefault(){prevented=true}});
 assert(prevented);assert(h.G._assetWait==null);assert.deepEqual(h.events.at(-1),['resume','Fishing']);
 h.pending.forEach(p=>p.resolve(true));await flush();assert.equal(h.node('map').classList.contains('hidden'),true);
 assert.equal(h.events.filter(e=>e[0]==='open').length,1);assert.equal(h.events.filter(e=>e[0]==='resume').length,1);
});
test('缩略图失败不自行关闭地图或恢复游戏；离开旧活动后不得恢复旧场景',async()=>{
 const first=mapSetup('fishing');first.G.openMap();await flush();first.pending[0].resolve(false);await flush();
 assert.deepEqual(first.events,[['pause'],['render'],['open']]);assert(!first.node('map').classList.contains('hidden'));
 first.G.closeMap();assert.deepEqual(first.events.at(-1),['resume','Fishing']);
 const second=mapSetup('fishing');second.G.openMap();await flush();second.G.mg=null;second.G.closeMap();second.pending[0].resolve(true);await flush();
 assert.deepEqual(second.events,[['pause'],['render'],['open']]);assert.equal(second.node('map').classList.contains('hidden'),true);assert.equal(second.G._mapPausedMg,null);
});
test('六张地图已缓存时立即打开，关闭后恢复活动',()=>{
 const h=mapSetup('fishing');h.setLoaded(true);h.G.openMap();assert.deepEqual(h.events,[['pause'],['render'],['open']]);assert.equal(h.calls.length,0);assert.equal(h.node('map').classList.contains('hidden'),false);
 h.G.closeMap();assert.deepEqual(h.events.at(-1),['resume','Fishing']);assert.equal(h.node('map').classList.contains('hidden'),true);
});

test('首次操作提示自行消失不取消正在加载的地图',async()=>{
 const h=mapSetup();
 h.node('coach').classList.remove('hidden');h.G.openMap();await flush();
 h.node('coach').classList.add('hidden');h.pending[0].resolve(true);await flush();
 assert.equal(h.node('map').classList.contains('hidden'),false);
});
