const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const music=fs.readFileSync(path.join(__dirname,'../js/music.js'),'utf8');
function boot({unlocked=true,deferred=false}={}){
 const media=[],timers=[],events={},notices=[],master={name:'master',gain:{value:1}},nodes=[],qin=[];let timerId=0;
 const param=()=>({value:1,setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v},cancelScheduledValues(){}});
 const node=()=>{const n={links:[],gain:param(),frequency:param(),Q:param(),connect(x){delete this.disconnected;this.links.push(x);return x},disconnect(){this.disconnected=true;this.links=[]},start(){this.started=true},stop(){this.stopped=true}};nodes.push(n);return n};
 const ac={currentTime:0,sampleRate:100,state:'running',createGain:node,createOscillator:node,createBiquadFilter:node,createConvolver:node,createBufferSource:node,createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)}),createMediaElementSource(a){const n=node();a.source=n;return n}};
 let suspended=0;
 class Audio {constructor(){this.paused=true;this.playCount=0;this.srcSetCount=0;this.listeners={};media.push(this)}set src(v){this._src=v;this.srcSetCount++}get src(){return this._src}play(){this.playCount++;const starting=this.paused;this.paused=false;if(deferred)return new Promise((resolve,reject)=>{this.reject=reject;this.resolve=resolve});if(starting)this.onplaying&&this.onplaying();return Promise.resolve()}pause(){this.paused=true}getAttribute(k){return this[k]===undefined?null:this[k]}removeAttribute(k){if(k==='src')delete this._src;else delete this[k]}load(){this.loaded=true;this.loadCount=(this.loadCount||0)+1}}
 const controls={children:[],appendChild(el){el.parent=this;this.children.push(el)}};
 const hud={children:[],appendChild(el){el.parent=this;this.children.push(el)},querySelector(selector){return selector==='.btns'?controls:null}};
 const makeElement=()=>({style:{},listeners:{},setAttribute(k,v){this[k]=v},addEventListener(k,fn){this.listeners[k]=fn},remove(){if(this.parent)this.parent.children=this.parent.children.filter(el=>el!==this);this.parent=null},click(){this.onclick?.({stopPropagation(){}})}});
 const warmRequests=[],created=[],revoked=[];let blobId=0;
 const context={Audio,console,Set,Float32Array,Math,setTimeout(fn,delay){const t={fn,delay,id:++timerId,cancelled:false};timers.push(t);return t.id},clearTimeout(id){const t=timers.find(x=>x.id===id);if(t)t.cancelled=true},document:{hidden:false,addEventListener:(k,fn)=>{events[k]=fn},getElementById:id=>id==='hud'?hud:null,createElement:makeElement},Game:{started:true,ui:{toast:t=>notices.push(t)}}};
 context.AbortController=AbortController;context.fetch=(src,options)=>{warmRequests.push({src,options});return Promise.resolve({ok:true,status:200,type:'basic',blob:()=>Promise.resolve({type:'audio/mpeg',size:3144825})})};context.URL={createObjectURL(){const u='blob:test/'+(++blobId);created.push(u);return u},revokeObjectURL(u){revoked.push(u)}};
 context.window=context;context.addEventListener=(k,fn)=>{events[k]=fn};context.Sfx={ctx:()=>unlocked?ac:null,out:()=>unlocked?master:null,suspend(){suspended++},qin(f,opts){qin.push({f,opts})}};
 vm.createContext(context);vm.runInContext(music,context);
 return {A:context.Sfx,context,warmRequests,created,revoked,settle:()=>new Promise(resolve=>setImmediate(resolve)),media,timers,events,notices,master,ac,nodes,qin,hud,controls,get suspended(){return suspended},flush(){const pending=timers.splice(0);pending.filter(t=>!t.cancelled).forEach(t=>t.fn())},expire(delay){const t=timers.find(x=>x.delay===delay&&!x.cancelled);assert(t);t.cancelled=true;t.fn()}};
}
test('三处新曲互相独立并保留其他录音映射',()=>{
 const b=boot(),expected={home:'home-loop-v1.mp3',copy:'copy-loop-v1.mp3',outer:'outer-loop-v1.mp3',east:'xinjing-trim40-loop-v2.mp3',court:'dabei-loop.mp3',muyu:'dabei-loop.mp3',dao:'kongshan-gui.mp3',jingshi:'kongshan-gui.mp3'};
 for(const [scene,file] of Object.entries(expected)){b.A.music(scene);assert.equal(b.A.recordedMusic?.src,'audio/bgm/'+file);assert.equal(b.media.filter(a=>a.src&&!a.paused).length,1,'切换返回后只能有一条背景录音')}
 assert.equal(b.media.length,6);assert.deepEqual(Array.from(b.A.RECORDED_TRACKS.xinjing.scenes),['east']);
});
test('新曲媒体在首次手势内预解锁并在重入时复用',async()=>{
 const b=boot();b.A.primeMusic();assert.equal(b.media.length,6);await Promise.resolve();
 b.A.music('home');const home=b.media.find(a=>a.src==='audio/bgm/home-loop-v1.mp3');assert(home);
 b.A.music('copy');assert.equal(home.paused,true);b.A.music('outer');b.A.music('home');assert.equal(b.media.length,6);assert.equal(home.paused,false);assert.equal(b.media.filter(a=>a.src&&!a.paused).length,1);
});

test('首输入后仅完整预取大悲咒，不在预取期间播放或连总线',async()=>{
 const b=boot();b.A.primeMusic();await b.settle();assert.equal(b.warmRequests.length,1);assert.equal(b.warmRequests[0].src,'audio/bgm/dabei-loop.mp3');assert.equal(b.created.length,1);
 assert(b.media.every(m=>m.paused&&m.getAttribute('src')===null&&m.playCount===1&&m.source.links.length===0));assert.equal(b.A.recordedMusic,undefined);assert.equal(b.A.audioState().players[2].warmState,'ready');
});

test('完整预取交由原播放器，逻辑曲目不变且小院佛堂共享Blob进度',async()=>{
 const b=boot();b.A.primeMusic();await b.settle();const hall=b.media[2],url=b.created[0];b.A.music('court');assert.equal(hall.src,url);assert.equal(b.A.recordedMusic.src,'audio/bgm/dabei-loop.mp3');assert.equal(b.A.audioState().players[2].mediaSrc,url);
 hall.currentTime=31;const assignments=hall.srcSetCount;b.A.music('muyu');assert.equal(hall.currentTime,31);assert.equal(hall.srcSetCount,assignments);assert.equal(b.media.length,6);assert.equal(hall.source.links.length,1);
 b.A.music('dao');assert.deepEqual(b.revoked,[url]);assert.equal(hall.getAttribute('src'),null);
});

test('预取未完成就进院时取消预取并走原生，不因迟到成功重新播放',async()=>{
 const b=boot();let resolveFetch,signal;b.context.fetch=(_,o)=>{signal=o.signal;return new Promise(r=>resolveFetch=r)};b.A.primeMusic();await b.settle();b.A.music('court');assert(signal.aborted);const hall=b.media[2],count=hall.playCount;assert.equal(hall.src,'audio/bgm/dabei-loop.mp3');
 resolveFetch({ok:true,status:200,type:'basic',blob:()=>Promise.resolve({type:'audio/mpeg',size:3144825})});await b.settle();assert.equal(b.created.length,0);assert.equal(hall.playCount,count);assert.equal(b.A.recordedMusic.status,'playing');
});

test('读取Blob期间进院同样隔离迟到结果',async()=>{
 const b=boot();let resolveBody,signal;b.context.fetch=(_,o)=>{signal=o.signal;return Promise.resolve({ok:true,status:200,type:'basic',blob:()=>new Promise(r=>resolveBody=r)})};b.A.primeMusic();await b.settle();b.A.music('court');assert(signal.aborted);const count=b.media[2].playCount;
 resolveBody({type:'audio/mpeg',size:3144825});await b.settle();assert.equal(b.created.length,0);assert.equal(b.media[2].playCount,count);assert.equal(b.media[2].src,'audio/bgm/dabei-loop.mp3');
});

test('离开及pagehide取消未完成预取并释放未采用URL',async()=>{
 for(const action of ['suspend','pagehide']){
  const b=boot();b.A.primeMusic();await b.settle();const url=b.created[0];if(action==='suspend')b.A.suspend();else b.events.pagehide();assert.deepEqual(b.revoked,[url]);assert(b.media.every(m=>m.getAttribute('src')===null));
  const c=boot();let resolveFetch,signal;c.context.fetch=(_,o)=>{signal=o.signal;return new Promise(r=>resolveFetch=r)};c.A.primeMusic();await c.settle();if(action==='suspend')c.A.suspend();else c.events.pagehide();assert(signal.aborted);resolveFetch({ok:true,status:200,type:'basic',blob:()=>Promise.resolve({type:'audio/mpeg',size:3144825})});await c.settle();assert.equal(c.created.length,0);
 }
});

test('旧预取迟到不得覆盖重新授权后的新URL',async()=>{
 const b=boot();let oldResolve;b.context.fetch=()=>new Promise(r=>oldResolve=r);b.A.primeMusic();await b.settle();b.A.suspend();b.context.fetch=()=>Promise.resolve({ok:true,status:200,type:'basic',blob:()=>Promise.resolve({type:'audio/mpeg',size:3144825})});b.A.primeMusic();await b.settle();const newest=b.created[0];
 oldResolve({ok:true,status:200,type:'basic',blob:()=>Promise.resolve({type:'audio/mpeg',size:3144825})});await b.settle();assert.equal(b.created.length,1);b.A.music('court');assert.equal(b.media[2].src,newest);
});

test('URL创建重入取消时立即释放，不能在离开后安装',async()=>{
 const b=boot(),create=b.context.URL.createObjectURL;b.context.URL.createObjectURL=function(){const u=create();b.A.suspend();return u};b.A.primeMusic();await b.settle();assert.equal(b.created.length,1);assert.deepEqual(b.revoked,b.created);assert(b.media.every(m=>m.getAttribute('src')===null));
});

test('预取各失败不禁用原曲，仍按原生按需播放',async()=>{
 const responses=[()=>Promise.reject(Error('network')),()=>Promise.resolve({ok:false,status:503}),()=>Promise.resolve({ok:true,status:200,type:'opaque'}),()=>Promise.resolve({ok:true,status:206,blob:()=>Promise.resolve({type:'audio/mpeg',size:2})}),()=>Promise.resolve({ok:true,status:200,type:'basic',blob:()=>Promise.resolve({type:'audio/mpeg',size:0})}),()=>Promise.resolve({ok:true,status:200,type:'basic',blob:()=>Promise.resolve({type:'text/html',size:100})}),()=>Promise.resolve({ok:true,status:200,type:'basic',blob:()=>Promise.reject(Error('body'))})];
 for(const fetch of responses){const b=boot();b.context.fetch=fetch;b.A.primeMusic();await b.settle();assert.equal(b.created.length,0);b.A.music('court');assert.equal(b.media[2].src,'audio/bgm/dabei-loop.mp3');assert.equal(b.A.recordedMusic.status,'playing')}
 const b=boot();b.context.URL.createObjectURL=()=>{throw Error('url')};b.A.primeMusic();await b.settle();b.A.music('court');assert.equal(b.media[2].src,'audio/bgm/dabei-loop.mp3');assert.equal(b.A.recordedMusic.status,'playing');
});

test('Blob播放失败只退回原曲一次，不无限重试或永久禁用',async()=>{
 const b=boot();b.A.primeMusic();await b.settle();b.A.music('court');const hall=b.media[2],url=b.created[0];hall.onerror();assert.equal(hall.src,'audio/bgm/dabei-loop.mp3');assert.equal(b.A.recordedMusic.status,'playing');assert.deepEqual(b.revoked,[url]);const count=hall.playCount;
 hall.onerror();assert.equal(b.A.recordedMusic.status,'error');assert.equal(hall.playCount,count);b.A.retryMusic(true);assert.equal(b.A.recordedMusic.status,'playing');assert.equal(b.media.length,6);
});

test('Blob手势限制保留URL给重试，并遵守用户静音',async()=>{
 const b=boot();b.A.primeMusic();await b.settle();const hall=b.media[2],play=hall.play;hall.play=function(){this.paused=true;return Promise.reject(Object.assign(Error('gesture'),{name:'NotAllowedError'}))};b.A.music('court');await b.settle();assert.equal(b.A.recordedMusic.status,'awaiting-gesture');assert.equal(hall.src,b.created[0]);assert.equal(b.revoked.length,0);
 b.A.muted=true;b.A.retryMusic(true);assert.equal(b.revoked.length,0);b.A.muted=false;hall.play=play;b.A.retryMusic(true);assert.equal(b.A.recordedMusic.status,'playing');
});

test('重复解锁、暂停和页面恢复遵守Blob所有权',async()=>{
 const b=boot();b.A.primeMusic();await b.settle();b.A.primeMusic();await b.settle();assert.equal(b.warmRequests.length,1);b.A.music('court');const url=b.created[0];b.A.primeMusic();await b.settle();assert.equal(b.warmRequests.length,1);b.A.pauseMusicRecording(true);assert.equal(b.revoked.length,0);
 b.events.pagehide();assert.deepEqual(b.revoked,[url]);b.events.pageshow({persisted:true});assert.equal(b.A.recordedMusic.status,'paused-for-practice');assert.equal(b.media[2].src,'audio/bgm/dabei-loop.mp3');b.A.pauseMusicRecording(false);assert.equal(b.A.recordedMusic.status,'playing');assert.equal(b.media.length,6);
});

test('上下文未解锁、隐藏或不支持Blob时不预取',async()=>{
 const locked=boot({unlocked:false});locked.A.primeMusic();await locked.settle();assert.equal(locked.media.length,0);assert.equal(locked.warmRequests.length,0);
 const hidden=boot();hidden.context.document.hidden=true;hidden.A.primeMusic();await hidden.settle();assert.equal(hidden.warmRequests.length,0);
 const unsupported=boot();delete unsupported.context.URL;unsupported.A.primeMusic();await unsupported.settle();assert.equal(unsupported.warmRequests.length,0);unsupported.A.music('court');assert.equal(unsupported.A.recordedMusic.status,'playing');
});

test('缓存页保留已采用URL并交回同一播放器，显式离开释放缓存所有权',async()=>{
 const b=boot();b.A.primeMusic();await b.settle();b.A.music('court');const url=b.created[0];b.A.pauseMusicRecording(true);b.events.pagehide({persisted:true});assert.equal(b.revoked.length,0);assert.equal(b.media[2].getAttribute('src'),null);
 b.events.pageshow({persisted:true});assert.equal(b.media[2].src,url);assert.equal(b.A.recordedMusic.status,'paused-for-practice');b.A.pauseMusicRecording(false);assert.equal(b.A.recordedMusic.status,'playing');b.A.musicOff(0);assert.deepEqual(b.revoked,[url]);
 const c=boot();c.A.primeMusic();await c.settle();c.A.music('court');c.events.pagehide({persisted:true});c.A.suspend();c.events.pageshow({persisted:true});assert.deepEqual(c.revoked,c.created);assert.equal(c.media[2].getAttribute('src'),null);
});

test('完整预取体积不符及同步异常安全回原生，预取超时可取消',async()=>{
 for(const fetch of [()=>{throw Error('sync')},()=>Promise.resolve({ok:true,status:200,type:'basic',headers:{get:()=>100},blob:()=>Promise.resolve({type:'audio/mpeg',size:99})})]){
  const b=boot();b.context.fetch=fetch;b.A.primeMusic();await b.settle();b.A.music('court');assert.equal(b.media[2].src,'audio/bgm/dabei-loop.mp3');assert.equal(b.A.recordedMusic.status,'playing');assert.equal(b.created.length,0);
 }
 const b=boot();let signal;b.context.fetch=(_,o)=>{signal=o.signal;return new Promise(()=>{})};b.A.primeMusic();await b.settle();b.expire(20000);assert(signal.aborted);assert.equal(b.A.audioState().players[2].warmState,null);b.A.music('court');assert.equal(b.A.recordedMusic.status,'playing');
});

test('抄经堂仅播放配乐并停止原合成环境层，其他抄写场景沿用原环境',()=>{
 const calls=[],c={Phaser:{Scene:class{}},Sfx:{ambient:id=>calls.push(['ambient',id]),stopAmbient:()=>calls.push(['stopAmbient']),music:id=>calls.push(['music',id])},Game:{ui:{mgOpen(){}}},document:{createElement:()=>({}),getElementById:()=>({appendChild(){}})}};
 c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/copy.js'),'utf8')+'\nthis.CopyScene=CopyScene;',c);
 const create=cfg=>{const s=new c.CopyScene();if(cfg)s.cfg={...s.cfg,...cfg};Object.assign(s,{add:{image:()=>({setOrigin(){}})},fit(){},scale:{on(){}},events:{once(){}},cameras:{main:{fadeIn(){}}},loadData(){}});s.create();};
 create();assert.deepEqual(calls,[['stopAmbient'],['music','copy']]);calls.length=0;
 create({task:'qingjing',amb:'forest'});assert.deepEqual(calls,[['ambient','forest'],['music','qingjing']]);
});
test('佛堂独立大悲咒循环，静室延续空山归，抄经堂使用新曲',()=>{
 const b=boot();b.A.music('home');const x=b.media[0];b.A.music('muyu');assert.equal(b.A.recordedMusic.src,'audio/bgm/dabei-loop.mp3');const hall=b.media.at(-1);assert.equal(hall.loop,true);assert.equal(x.paused,true);
 b.A.music('copy');assert.equal(b.A.recordedMusic.src,'audio/bgm/copy-loop-v1.mp3');assert.equal(hall.paused,true);
 b.A.music('dao');const dao=b.media.at(-1);b.A.music('jingshi');assert.equal(b.A.recordedMusic.src,'audio/bgm/kongshan-gui.mp3');assert.equal(b.media.at(-1),dao);assert.equal(dao.paused,false);
});

test('佛堂录音失败、超时与失败缓存只显示错误，不换成程序音乐',async()=>{
 for(const timedOut of [false,true]){const b=boot({deferred:timedOut});b.A.music('muyu');if(timedOut)b.expire(20000);else b.media[0].onerror();assert.equal(b.A.recordedMusic?.status,'error');assert.equal(b.A.musicId,'muyu');assert.equal(b.nodes.filter(n=>n.started&&!n.stopped).length,0);b.A.music('muyu');assert.equal(b.A.recordedMusic?.status,'error');b.A.retryMusic(true);if(timedOut){b.media[0].resolve();await Promise.resolve()}assert.equal(b.A.recordedMusic.status,'playing');assert.equal(b.A.recordedMusic.src,'audio/bgm/dabei-loop.mp3')}
});
test('佛堂播放器创建失败可重试，暂停和BFCache恢复不绕过失败状态',()=>{
 const b=boot(),create=b.ac.createMediaElementSource;b.ac.createMediaElementSource=()=>{throw Error('source failed')};b.A.music('muyu');assert.equal(b.A.recordedMusic?.status,'error');assert.equal(b.nodes.filter(n=>n.started&&!n.stopped).length,0);b.ac.createMediaElementSource=create;b.A.retryMusic(true);assert.equal(b.A.recordedMusic.status,'playing');
 const c=boot();c.A.music('muyu');c.A.pauseMusicRecording(true);c.media[0].onerror();c.A.retryMusic(true);assert.equal(c.media[0].paused,true);c.events.pagehide();c.events.pageshow({persisted:true});assert.equal(c.A.recordedMusic?.status,'error');assert.equal(c.media[0].paused,true);c.A.pauseMusicRecording(false);c.A.retryMusic(true);assert.equal(c.A.recordedMusic.status,'playing');
});

test('沿用未剪辑心经的原有增益与历史整曲响度匹配',()=>{
 const b=boot(),tracks=b.A.RECORDED_TRACKS;
 assert.equal(tracks.xinjing.volume,.45);
 const xinjingLufs=-22.44,kongshanLufs=-13.38;
 const difference=(kongshanLufs+20*Math.log10(tracks.dao.volume))-(xinjingLufs+20*Math.log10(tracks.xinjing.volume));
 assert.ok(Math.abs(difference)<.2,`录音增益后的整曲响度相差 ${difference.toFixed(2)} LU`);
 b.A.music('dao');assert.equal(b.media[0].source.links[0].gain.value,tracks.dao.volume);
});
test('首个玩家解锁前不创建媒体，录音经总音量总线且按地图复用',()=>{
 const locked=boot({unlocked:false});locked.A.music('home');assert.equal(locked.media.length,0);
 const b=boot();b.A.music('east');assert.equal(b.media.length,1);const a=b.media[0];assert.equal(a.preload,'none');assert.equal(a.loop,true);assert.equal(a.src,'audio/bgm/xinjing-trim40-loop-v2.mp3');
 assert.equal(a.source.links.length,1);assert(a.source.links[0].links.includes(b.master));assert.equal(b.A.recordedMusic.status,'playing');assert.match(b.notices[0],/背景唱诵.*心经.*非同步跟唱/);
 b.A.music('east');assert.equal(b.media.length,1);assert.equal(b.A.musicId,'east');assert.equal(b.notices.length,1);
 b.A.music('fishing');assert.equal(b.A.musicId,'east');assert.equal(a.paused,false);
});
test('家园抄经堂与东院各用独立曲目，界面暂停后可恢复',()=>{
 const b=boot();b.A.music('home');const home=b.media[0];b.A.music('copy');const copy=b.media[1];assert.equal(b.media.length,2);assert.equal(b.A.recordedMusic.id,'copy');assert.equal(home.paused,true);assert.equal(copy.paused,false);
 b.A.music('east');const east=b.media[2];assert.equal(copy.paused,true);assert.equal(b.media.length,3);assert.equal(b.A.recordedMusic.id,'east');
 b.A.pauseMusicRecording(true);assert.equal(east.paused,true);b.A.pauseMusicRecording(false);assert.equal(east.paused,false);b.A.music('home');assert.equal(b.media.length,3);assert.equal(home.paused,false);assert.equal(east.paused,true);
});
test('进入佛堂时同时停止此前正在淡出的录音与合成音乐',()=>{
 const b=boot();b.A.music('east');const a=b.media[0],oldBus=a.source.links[0];b.A.music('zen');assert.equal(a.paused,false);const playing=b.nodes.filter(n=>n.started&&!n.stopped);assert(playing.length>0);
 b.A.music('muyu');assert.equal(oldBus.disconnected,true);assert(playing.every(n=>n.stopped));assert.equal(b.A.musicId,'muyu');assert.equal(b.A.recordedMusic.id,'muyu');assert.equal(b.media.length,2);assert.equal(a.paused,true);assert.equal(b.media[1].source.links.length,1);
});
test('小院与道观之间切换立即关闭旧配乐而不交叠',()=>{
 const b=boot();b.A.music('home');const recording=b.media[0];b.A.music('dao');assert.equal(recording.paused,true);assert.equal(recording.src,undefined);const dao=b.media[1];assert.equal(dao.paused,false);
 b.A.music('home');assert.equal(dao.paused,true);assert.equal(dao.src,undefined);assert.equal(b.media.length,2);assert.equal(b.media[0],recording);assert.equal(recording.paused,false);
});
test('进入本批场景时也停止早先仍在淡出的无关配乐',()=>{
 const b=boot();b.A.music('east');const a=b.media[0],oldBus=a.source.links[0];b.A.music('zen');assert.equal(a.paused,false);b.A.music('copy');assert.equal(oldBus.disconnected,true);assert.equal(a.paused,true);assert.equal(b.media.length,2);assert.equal(b.media[1].source.links.length,1);assert.equal(b.A.recordedMusic.id,'copy');
});
test('佛堂无声练习后旧播放拒绝不得禁用背景录音',async()=>{
 const b=boot({deferred:true});b.A.music('home');const reject=b.media[0].reject;b.A.music('muyu');b.A.pauseMusicRecording(true);reject(new Error('AbortError'));await Promise.resolve();assert.equal(b.A.musicId,'muyu');assert.equal(b.A.recordedMusic.status,'paused-for-practice');assert.equal(b.A.musicError,null);b.A.music('home');assert.equal(b.media.length,2);
});
test('其它场景录音失败后的程序背景在界面暂停时停止，结束后恢复',()=>{
 const b=boot();b.A.music('home');b.media[0].onerror();const synth=b.nodes.filter(n=>n.started&&!n.stopped);assert(synth.length>0);
 b.A.pauseMusicRecording(true);assert(synth.every(n=>n.stopped));assert.equal(b.A.musicId,'home');
 b.A.pauseMusicRecording(false);assert(b.nodes.some(n=>n.started&&!n.stopped));assert.equal(b.A.musicId,'home');
});
test('其它场景界面暂停期间录音失败不能启动回退声音',()=>{
 const b=boot();b.A.music('home');b.A.pauseMusicRecording(true);b.media[0].onerror();
 assert.equal(b.A.recordedMusic,null);assert.equal(b.nodes.filter(n=>n.started&&!n.stopped).length,0);
 b.A.pauseMusicRecording(false);assert(b.nodes.some(n=>n.started&&!n.stopped));
});
test('暂停程序背景后切图或停止不能恢复旧场景',()=>{
 for(const next of ['dao',null]){const b=boot();b.A.music('home');b.media[0].onerror();b.A.pauseMusicRecording(true);
  if(next)b.A.music(next);else b.A.musicOff(0);const count=b.nodes.length;b.A.pauseMusicRecording(false);
  assert.equal(b.nodes.length,count);assert.equal(b.A.musicId,next);
 }
});
test('BFCache恢复仍保持程序背景的界面暂停，结束后才发声',()=>{
 const b=boot();b.A.music('home');b.media[0].onerror();b.A.pauseMusicRecording(true);b.events.pagehide();b.events.pageshow({persisted:true});
 assert.equal(b.nodes.filter(n=>n.started&&!n.stopped).length,0);assert.equal(b.A.musicId,'home');
 b.A.pauseMusicRecording(false);assert(b.nodes.some(n=>n.started&&!n.stopped));
});
test('道观播放指定的空山归录音并在离开时立即停止',()=>{
 const b=boot();b.A.music('home');const a=b.media[0];b.A.music('dao');assert.equal(a.paused,true);assert.equal(a.src,undefined);assert.equal(a.source.disconnected,true);assert.equal(b.media.length,2);assert.equal(b.media[1].src,'audio/bgm/kongshan-gui.mp3');assert.equal(b.A.musicId,'dao');assert.equal(b.A.recordedMusic.src,'audio/bgm/kongshan-gui.mp3');b.A.music('home');assert.equal(b.media[1].paused,true);assert.equal(b.media.length,2);assert.equal(b.media[0],a);
});
test('场景古琴音接入场景总线，进入佛堂立即断开',()=>{
 const b=boot();b.A.music('jingshi');b.flush();assert.equal(b.qin.length,0);b.A.music('dao');b.media[0].onerror();b.flush();assert.equal(b.qin.length,1);const bus=b.qin[0].opts.out;assert(bus&&bus.links.length>0);assert.equal(bus.disconnected,undefined);b.A.music('muyu');assert.equal(bus.disconnected,true);
});
test('两首录音分别失败回退，互不禁用',()=>{
 const a=boot();a.A.music('dao');a.media[0].onerror();assert.equal(a.A.musicId,'dao');assert.equal(a.A.recordedMusic,null);a.A.music('home');assert.equal(a.media[1].src,'audio/bgm/home-loop-v1.mp3');
 const b=boot();b.A.music('home');b.media[0].onerror();assert.equal(b.A.recordedMusic,null);b.A.music('dao');assert.equal(b.media[1].src,'audio/bgm/kongshan-gui.mp3');
});
test('录音播放超时只回退当前音源，旧播放回调不得影响新场景',async()=>{
 const b=boot({deferred:true});b.A.music('dao');const stale=b.media[0].reject;b.A.music('home');assert.equal(b.media[0].paused,true);stale(Error('AbortError'));await Promise.resolve();assert.equal(b.A.recordedMusic.src,'audio/bgm/home-loop-v1.mp3');assert.equal(b.A.musicError,null);b.expire(20000);assert.equal(b.A.musicId,'home');assert.equal(b.A.recordedMusic,null);b.A.music('dao');assert.equal(b.media.length,2);assert.equal(b.media[0].src,'audio/bgm/kongshan-gui.mp3');
});
test('共享大悲咒跨小院佛堂复用不依赖重复playing事件',async()=>{
 const b=boot();b.A.music('court');assert.equal(b.A.recordedMusic.status,'playing');const a=b.media[0];
 b.A.music('muyu');await Promise.resolve();assert.equal(b.media.length,1);assert.equal(a.paused,false);assert.equal(b.A.recordedMusic.id,'muyu');assert.equal(b.A.recordedMusic.status,'playing');
 b.A.music('court');await Promise.resolve();assert.equal(b.A.recordedMusic.id,'court');assert.equal(b.A.recordedMusic.status,'playing');
});
test('录音解码或网络失败回退程序音乐，后续不重复请求坏录音',()=>{
 const b=boot();b.A.music('home');const a=b.media[0];a.onerror();assert.equal(b.A.recordedMusic,null);assert.equal(b.A.musicId,'home');assert.match(b.A.musicError,/程序配乐/);b.A.music('home');assert.equal(b.media.length,1);assert.equal(b.A.musicId,'home');b.flush();assert.equal(a.paused,true);
});
test('暂停或切图导致的旧播放拒绝不错误禁用录音',async()=>{
 const b=boot({deferred:true});b.A.music('home');const a=b.media[0],reject=a.reject;b.A.pauseMusicRecording(true);b.A.pauseMusicRecording(false);reject(new Error('AbortError'));await Promise.resolve();assert.equal(b.A.musicError,null);assert.equal(b.A.musicId,'home');assert.equal(b.media.length,1);
});
test('当前播放失败会安全回退，离开立即停止媒体并释放源',async()=>{
 const b=boot({deferred:true});b.A.music('home');b.media[0].reject(new Error('NotSupportedError'));await Promise.resolve();assert.equal(b.A.recordedMusic,null);assert.match(b.A.musicError,/程序配乐/);
 const c=boot();c.A.music('home');const a=c.media[0];c.A.suspend();assert.equal(c.suspended,1);assert.equal(a.paused,true);assert.equal(a.src,undefined);assert.equal(c.A.musicId,null);
 c.context.document.hidden=false;c.context.Game.started=false;c.events.visibilitychange();assert.equal(a.playCount,1);
});
test('隐藏页面暂停录音，恢复页面不抢占暂停的播放器，pagehide清理',()=>{
 const b=boot();b.A.music('copy');const a=b.media[0];b.context.document.hidden=true;b.events.visibilitychange();assert.equal(a.paused,true);b.context.document.hidden=false;b.events.visibilitychange();assert.equal(a.paused,false);
 b.A.pauseMusicRecording(true);b.context.document.hidden=true;b.events.visibilitychange();b.context.document.hidden=false;b.events.visibilitychange();assert.equal(a.paused,true);b.events.pagehide();assert.equal(a.src,undefined);
});
test('真实木鱼敲击保存次数，同时保持背景播放',()=>{
 const calls=[],values=new Map(),c={Phaser:{Scene:class{}},Store:{read:k=>({ok:true,found:values.has(k),value:values.get(k)}),set(k,v){values.set(k,v);return true}},Sfx:{tok:()=>calls.push('tok'),pauseMusicRecording:()=>calls.push('pause')},Tasks:{today:()=> '2026-11-12'},Game:{ui:{blocked:()=>false,mgBtns(){},mgInfo(){}}}};
 vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/muyu.js'),'utf8')+'\nthis.MuyuScene=MuyuScene;',c);const s=new c.MuyuScene();s.bonk=()=>{};s.judge=()=>{};s.strike();assert.deepEqual(calls,['tok']);assert.equal(values.get('muyu_counts').today,1);
});
test('BFCache返回恢复已解锁场景的录音，沿用静音总线',()=>{
 const b=boot();b.A.music('home');const a=b.media[0];b.master.muted=true;b.events.pagehide();assert.equal(a.paused,true);assert.equal(a.src,undefined);
 b.events.pageshow({persisted:true});assert.equal(b.media.length,1);const next=b.media[0];assert.equal(next,a);assert.equal(next.paused,false);assert.equal(b.A.musicId,'home');assert(next.source.links[0].links.includes(b.master));assert.equal(b.master.muted,true);
});
test('BFCache返回已暂停的录音保持暂停，退出或后选场景取消旧恢复',()=>{
 const b=boot();b.A.music('copy');b.A.pauseMusicRecording(true);const plays=b.media[0].playCount;b.events.pagehide();b.events.pageshow({persisted:true});assert.equal(b.media.length,1);assert.equal(b.media[0].paused,true);assert.equal(b.media[0].playCount,plays);assert.equal(b.A.recordedMusic.status,'paused-for-practice');
 const c=boot();c.A.music('home');c.events.pagehide();c.context.Game.started=false;c.A.suspend();c.events.pageshow({persisted:true});assert.equal(c.media.length,1);assert.equal(c.A.musicId,null);
 const d=boot();d.A.music('home');d.events.pagehide();d.A.music('dao');d.events.pageshow({persisted:true});assert.equal(d.media.length,2);assert.equal(d.A.musicId,'dao');assert.equal(d.media[1].src,'audio/bgm/kongshan-gui.mp3');
});
test('普通导航和从未解锁的页面不能由pageshow自动发声',()=>{
 const b=boot();b.A.music('home');b.events.pagehide();b.events.pageshow({persisted:false});assert.equal(b.media.length,1);assert.equal(b.A.musicId,null);
 const c=boot({unlocked:false});c.events.pagehide();c.events.pageshow({persisted:true});assert.equal(c.media.length,0);assert.equal(c.A.musicId,undefined);
});
test('权限拒绝保留当前媒体，后续手势可重试而非禁用音轨',async()=>{
 const b=boot({deferred:true});b.A.music('muyu');const media=b.media[0];media.paused=true;media.reject(Object.assign(Error('gesture required'),{name:'NotAllowedError'}));await Promise.resolve();
 assert.equal(b.A.recordedMusic.status,'awaiting-gesture');assert.equal(media.src,'audio/bgm/dabei-loop.mp3');b.A.retryMusic();assert.equal(b.media.length,1);media.resolve();await Promise.resolve();assert.equal(b.A.recordedMusic.status,'playing');
});
test('已停止的同一音轨重新进入时复用媒体与来源节点',()=>{
 const b=boot();b.A.music('home');const first=b.media[0],source=first.source;b.A.musicOff(0);b.A.music('home');assert.equal(b.media.length,1);assert.equal(b.media[0],first);assert.equal(first.source,source);assert.equal(first.paused,false);
});
test('点击内预解锁仅使用零值PCM，六首录音各复用一个媒体实例',async()=>{
 const b=boot();b.A.primeMusic();assert.equal(b.media.length,6);for(const media of b.media){const bytes=Buffer.from(media.src.split(',')[1],'base64');assert.equal(bytes.length,364);assert.equal(bytes.readUInt32LE(40),320);assert(bytes.subarray(44).every(x=>x===0));assert.equal(media.source.links.length,0)}
 await Promise.resolve();assert(b.media.every(m=>m.paused));for(const scene of ['home','copy','outer','east','dao','muyu'])b.A.music(scene);assert.equal(b.media.length,6);
});
test('预解锁的迟到回调不能暂停已经进入的场景音乐',async()=>{
 const b=boot();b.A.primeMusic();b.A.music('muyu');await Promise.resolve();assert.equal(b.A.recordedMusic.status,'playing');assert.equal(b.media[2].paused,false);assert.equal(b.media[2].source.links.length,1);
});
test('权限恢复不得绕过用户静音或主动无声练习',async()=>{
 const b=boot({deferred:true});b.A.music('muyu');const media=b.media[0];media.reject(Object.assign(Error('blocked'),{name:'NotAllowedError'}));await Promise.resolve();const count=media.playCount;
 b.A.muted=true;b.A.retryMusic(true);assert.equal(media.playCount,count);b.A.muted=false;b.A.pauseMusicRecording(true);b.A.retryMusic(true);assert.equal(media.playCount,count);assert.equal(media.paused,true);
});
test('明确重试可恢复临时资源失败，仍复用原媒体',()=>{
 const b=boot();b.A.music('dao');const media=b.media[0];media.onerror();assert.equal(b.A.recordedMusic,null);b.A.retryMusic(true);assert.equal(b.media.length,1);assert.equal(b.A.recordedMusic.status,'playing');assert.equal(media.paused,false);
});


test('小院与佛堂共享同一大悲咒媒体及进度，双向切换不中断',()=>{
 const b=boot();b.A.music('court');const a=b.media[0];assert.equal(a.src,'audio/bgm/dabei-loop.mp3');a.currentTime=73;const plays=a.playCount;
 b.A.music('muyu');assert.equal(b.media.length,1);assert.equal(a.currentTime,73);assert.equal(a.paused,false);assert.equal(b.A.recordedMusic.id,'muyu');
 b.A.music('court');assert.equal(b.media.length,1);assert.equal(a.currentTime,73);assert.equal(a.paused,false);assert.equal(b.A.recordedMusic.id,'court');assert.equal(a.loop,true);assert.equal(a.playCount,plays);
});
test('家园使用独立配乐并保留原小院程序回退',()=>{
 const maps=fs.readFileSync(path.join(__dirname,'../js/maps.js'),'utf8');assert.match(maps,/home:\{[^\n]*music:'home'/);
 const b=boot();b.A.music('home');assert.equal(b.A.recordedMusic.src,'audio/bgm/home-loop-v1.mp3');assert.equal(JSON.stringify(b.A.MUSIC.home).replace('我的家园','云栖小院'),JSON.stringify(b.A.MUSIC.court));
 b.media[0].onerror();assert.equal(b.A.musicId,'home');assert.equal(b.A.recordedMusic,null);assert(b.nodes.some(n=>n.started&&!n.stopped));
});
test('小院大悲咒失败、超时及创建失败安静保留场景，可跨佛堂重试',async()=>{
 for(const failure of ['error','timeout','create']){const b=boot({deferred:failure==='timeout'});const create=b.ac.createMediaElementSource;if(failure==='create')b.ac.createMediaElementSource=()=>{throw Error('source failed')};
  b.A.music('court');if(failure==='error')b.media[0].onerror();if(failure==='timeout')b.expire(20000);
  assert.equal(b.A.musicId,'court');assert.equal(b.A.recordedMusic.id,'court');assert.equal(b.A.recordedMusic.status,'error');assert.equal(b.nodes.filter(n=>n.started&&!n.stopped).length,0);
  b.A.music('muyu');assert.equal(b.A.recordedMusic.id,'muyu');assert.equal(b.A.recordedMusic.status,'error');b.ac.createMediaElementSource=create;b.A.retryMusic(true);if(failure==='timeout'){b.media[0].resolve();await Promise.resolve()}
  assert.equal(b.A.recordedMusic.status,'playing');assert.equal(b.A.recordedMusic.id,'muyu');assert.equal(b.A.recordedMusic.src,'audio/bgm/dabei-loop.mp3');
 }
});
test('小院失败后用户静音时不重试，取消静音后重试该场景',()=>{
 const b=boot();b.A.music('court');b.media[0].onerror();b.A.muted=true;b.A.retryMusic(true);assert.equal(b.A.recordedMusic.status,'error');b.A.muted=false;b.A.retryMusic(true);assert.equal(b.A.recordedMusic.status,'playing');assert.equal(b.A.recordedMusic.id,'court');
});

test('小院录音加载中切入佛堂保留超时与加载状态',()=>{
 const b=boot({deferred:true});b.A.music('court');const a=b.media[0];b.A.music('muyu');assert.equal(b.A.recordedMusic.status,'loading');assert.equal(b.A.recordedMusic.id,'muyu');assert.equal(a.playCount,1);b.expire(20000);assert.equal(b.A.recordedMusic.status,'error');assert.equal(b.A.recordedMusic.id,'muyu');
});


test('小院背景失败显示可点击重试，成功或离场后清理',()=>{
 for(const failure of ['error','timeout','create']){const b=boot({deferred:failure==='timeout'}),create=b.ac.createMediaElementSource;if(failure==='create')b.ac.createMediaElementSource=()=>{throw Error('failed')};
  b.A.music('court');if(failure==='error')b.media[0].onerror();if(failure==='timeout')b.expire(20000);
  assert.equal(b.controls.children.length,1);let button=b.controls.children[0];assert.equal(button.textContent,'背景音乐未能载入 · 重试');assert.equal(button.type,'button');
  b.ac.createMediaElementSource=create;button.click();assert.equal(b.controls.children.length,0);if(failure==='timeout')b.media[0].resolve();
  b.A.music('muyu');assert.equal(b.controls.children.length,0);
 }
});
test('小院重试按钮尊重静音、后台隐藏、重入及离开',()=>{
 const b=boot();b.A.music('court');b.media[0].onerror();b.A.muted=true;const a=b.media[0],plays=a.playCount;b.controls.children[0].click();assert.equal(a.playCount,plays);assert.equal(b.controls.children.length,1);assert.equal(b.A.muted,true);
 b.context.document.hidden=true;b.events.visibilitychange();assert.equal(b.controls.children.length,0);b.context.document.hidden=false;b.events.visibilitychange();assert.equal(b.controls.children.length,1);
 b.A.music('muyu');assert.equal(b.controls.children.length,0);b.A.music('court');assert.equal(b.controls.children.length,1);b.A.musicOff(0);assert.equal(b.controls.children.length,0);
});
test('非小院的大悲咒失败不显示小院重试按钮',()=>{
 const b=boot();b.A.music('muyu');b.media[0].onerror();assert.equal(b.controls.children.length,0);
});

test('小院重试按钮属于现有导航按钮组，继承上层遮罩规则',()=>{
 const main=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../css/style.css'),'utf8');
 assert.match(main,/\$\('hud'\)\.querySelector\('\.btns'\)\.classList\.toggle\('ui-underlay',upper\)/);assert.match(css,/\.ui-underlay\s*\{[^}]*visibility:hidden!important/);
 const b=boot();b.A.music('court');b.media[0].onerror();assert.equal(b.controls.children.length,1);assert.equal(b.controls.children[0].parent,b.controls);assert.equal(b.hud.children.length,0);
});
