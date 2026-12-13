const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const music=fs.readFileSync(path.join(__dirname,'../js/music.js'),'utf8');
function boot({unlocked=true,deferred=false}={}){
 const media=[],timers=[],events={},notices=[],master={name:'master'},nodes=[],qin=[];let timerId=0;
 const param=()=>({value:1,setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v},cancelScheduledValues(){}});
 const node=()=>{const n={links:[],gain:param(),frequency:param(),Q:param(),connect(x){delete this.disconnected;this.links.push(x);return x},disconnect(){this.disconnected=true;this.links=[]},start(){this.started=true},stop(){this.stopped=true}};nodes.push(n);return n};
 const ac={currentTime:0,sampleRate:100,state:'running',createGain:node,createOscillator:node,createBiquadFilter:node,createConvolver:node,createBufferSource:node,createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)}),createMediaElementSource(a){const n=node();a.source=n;return n}};
 let suspended=0;
 class Audio {constructor(){this.paused=true;this.playCount=0;this.srcSetCount=0;this.loadCount=0;this.listeners={};media.push(this)}set src(v){this._src=v;this.srcSetCount++}get src(){return this._src}play(){this.playCount++;const starting=this.paused;this.paused=false;if(deferred)return new Promise((resolve,reject)=>{this.reject=reject;this.resolve=resolve});if(starting)this.onplaying&&this.onplaying();return Promise.resolve()}pause(){this.paused=true}removeAttribute(k){if(k==='src')delete this._src;else delete this[k]}load(){this.loaded=true;this.loadCount++}}
 const controls={children:[],appendChild(el){el.parent=this;this.children.push(el)}};
 const hud={children:[],appendChild(el){el.parent=this;this.children.push(el)},querySelector(selector){return selector==='.btns'?controls:null}};
 const makeElement=()=>({style:{},listeners:{},setAttribute(k,v){this[k]=v},addEventListener(k,fn){this.listeners[k]=fn},remove(){if(this.parent)this.parent.children=this.parent.children.filter(el=>el!==this);this.parent=null},click(){this.onclick?.({stopPropagation(){}})}});
 const context={Audio,console,Set,Float32Array,Math,setTimeout(fn,delay){const t={fn,delay,id:++timerId,cancelled:false};timers.push(t);return t.id},clearTimeout(id){const t=timers.find(x=>x.id===id);if(t)t.cancelled=true},document:{hidden:false,addEventListener:(k,fn)=>{events[k]=fn},getElementById:id=>id==='hud'?hud:null,createElement:makeElement},Game:{started:true,ui:{toast:t=>notices.push(t)}}};
 context.window=context;context.addEventListener=(k,fn)=>{events[k]=fn};context.Sfx={canScheduleAmbient:()=>unlocked&&!context.document.hidden&&ac.state==='running',ctx:()=>unlocked?ac:null,out:()=>unlocked?master:null,suspend(){suspended++},qin(f,opts){qin.push({f,opts})}};
 vm.createContext(context);vm.runInContext(music,context);
 return {A:context.Sfx,context,media,timers,events,notices,master,ac,nodes,qin,hud,controls,get suspended(){return suspended},flush(){const pending=timers.splice(0);pending.filter(t=>!t.cancelled).forEach(t=>t.fn())},expire(delay){const t=timers.find(x=>x.delay===delay&&!x.cancelled);assert(t);t.cancelled=true;t.fn()}};
}
test('东院和抄经堂共享媒体，往返切换保持播放进度',()=>{
 const b=boot();b.A.music('east');const a=b.media[0];assert.equal(a.src,'audio/bgm/copy-loop-v1.mp3');a.currentTime=73;
 const counts=[a.srcSetCount,a.loadCount,a.playCount];for(const id of ['copy','east']){b.A.music(id);assert.equal(b.media.length,1);assert.equal(b.media[0],a);assert.equal(a.currentTime,73);assert.equal(a.paused,false);assert.equal(b.A.recordedMusic.id,id);assert.deepEqual([a.srcSetCount,a.loadCount,a.playCount],counts)}
});
test('共享曲目失败后保留原有回退提示并不重复请求',()=>{
 const b=boot();b.A.music('east');const a=b.media[0];a.onerror();assert.equal(b.A.recordedMusic,null);assert.match(b.A.musicError,/程序配乐/);b.A.music('copy');assert.equal(b.media.length,1);assert.equal(b.A.musicId,'copy');
});
test('三处新曲及东院共享曲保留其他录音映射',()=>{
 const b=boot(),expected={home:'home-loop-v1.mp3',copy:'copy-loop-v1.mp3',outer:'outer-loop-v1.mp3',east:'copy-loop-v1.mp3',court:'dabei-loop.mp3',muyu:'dabei-loop.mp3',dao:'kongshan-gui.mp3',jingshi:'kongshan-gui.mp3'};
 for(const [scene,file] of Object.entries(expected)){b.A.music(scene);assert.equal(b.A.recordedMusic?.src,'audio/bgm/'+file);assert.equal(b.media.filter(a=>a.src&&!a.paused).length,1,'切换返回后只能有一条背景录音')}
 assert.equal(b.media.length,5);
});
test('新曲媒体在首次手势内预解锁并在重入时复用',async()=>{
 const b=boot();b.A.primeMusic();assert.equal(b.media.length,5);await Promise.resolve();
 b.A.music('home');const home=b.media.find(a=>a.src==='audio/bgm/home-loop-v1.mp3');assert(home);
 b.A.music('copy');assert.equal(home.paused,true);b.A.music('outer');b.A.music('home');assert.equal(b.media.length,5);assert.equal(home.paused,false);assert.equal(b.media.filter(a=>a.src&&!a.paused).length,1);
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
 const xinjingLufs=-22.44,kongshanLufs=-13.38;
 const difference=(kongshanLufs+20*Math.log10(tracks.dao.volume))-(xinjingLufs+20*Math.log10(.45));
 assert.ok(Math.abs(difference)<.2,`录音增益后的整曲响度相差 ${difference.toFixed(2)} LU`);
 b.A.music('dao');assert.equal(b.media[0].source.links[0].gain.value,tracks.dao.volume);
});
test('首个玩家解锁前不创建媒体，录音经总音量总线且按地图复用',()=>{
 const locked=boot({unlocked:false});locked.A.music('home');assert.equal(locked.media.length,0);
 const b=boot();b.A.music('east');assert.equal(b.media.length,1);const a=b.media[0];assert.equal(a.preload,'none');assert.equal(a.loop,true);assert.equal(a.src,'audio/bgm/copy-loop-v1.mp3');
 assert.equal(a.source.links.length,1);assert(a.source.links[0].links.includes(b.master));assert.equal(b.A.recordedMusic.status,'playing');assert.equal(b.notices.length,0);
 b.A.music('east');assert.equal(b.media.length,1);assert.equal(b.A.musicId,'east');assert.equal(b.notices.length,0);
 b.A.music('fishing');assert.equal(b.A.musicId,'east');assert.equal(a.paused,false);
});
test('家园使用独立曲目，东院与抄经堂共享并可暂停恢复',()=>{
 const b=boot();b.A.music('home');const home=b.media[0];b.A.music('copy');const copy=b.media[1];assert.equal(b.media.length,2);assert.equal(b.A.recordedMusic.id,'copy');assert.equal(home.paused,true);assert.equal(copy.paused,false);
 b.A.music('east');const east=b.media[1];assert.equal(copy.paused,false);assert.equal(b.media.length,2);assert.equal(b.A.recordedMusic.id,'east');
 b.A.pauseMusicRecording(true);assert.equal(east.paused,true);b.A.pauseMusicRecording(false);assert.equal(east.paused,false);b.A.music('home');assert.equal(b.media.length,2);assert.equal(home.paused,false);assert.equal(east.paused,true);
});
test('进入佛堂时同时停止此前正在淡出的录音与合成音乐',()=>{
 const b=boot();b.A.music('east');const a=b.media[0],oldBus=a.source.links[0];b.A.music('zen');assert.equal(a.paused,true);const playing=b.nodes.filter(n=>n.started&&!n.stopped);assert(playing.length>0);
 b.A.music('muyu');assert.equal(oldBus.disconnected,true);assert(playing.every(n=>n.stopped));assert.equal(b.A.musicId,'muyu');assert.equal(b.A.recordedMusic.id,'muyu');assert.equal(b.media.length,2);assert.equal(a.paused,true);assert.equal(b.media[1].source.links.length,1);
});
test('小院与道观之间切换立即关闭旧配乐而不交叠',()=>{
 const b=boot();b.A.music('home');const recording=b.media[0];b.A.music('dao');assert.equal(recording.paused,true);assert.equal(recording.src,undefined);const dao=b.media[1];assert.equal(dao.paused,false);
 b.A.music('home');assert.equal(dao.paused,true);assert.equal(dao.src,undefined);assert.equal(b.media.length,2);assert.equal(b.media[0],recording);assert.equal(recording.paused,false);
});
test('进入本批场景时也停止早先仍在淡出的无关配乐',()=>{
 const b=boot();b.A.music('zen');const old=b.nodes.filter(n=>n.started&&!n.stopped);b.A.music('rain');assert(old.some(n=>!n.stopped));b.A.music('home');assert(old.every(n=>n.stopped));assert.equal(b.media.length,1);assert.equal(b.media[0].source.links.length,1);assert.equal(b.A.recordedMusic.id,'home');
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
 vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/muyu.js'),'utf8')+'\nthis.MuyuScene=MuyuScene;',c);const s=new c.MuyuScene();vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/prayer.js'),'utf8')+'\nthis.testPrayer=Prayer;',c);s.prayer={subject:c.testPrayer.choose('测试亲友','family').p.id,draw(){}};s.bonk=()=>{};s.judge=()=>{};s.strike();assert.deepEqual(calls,['tok']);assert.equal(values.get('muyu_counts').today,1);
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
test('点击内预解锁仅使用零值PCM，五首录音各复用一个媒体实例',async()=>{
 const b=boot();b.A.primeMusic();assert.equal(b.media.length,5);for(const media of b.media){const bytes=Buffer.from(media.src.split(',')[1],'base64');assert.equal(bytes.length,364);assert.equal(bytes.readUInt32LE(40),320);assert(bytes.subarray(44).every(x=>x===0));assert.equal(media.source,undefined,'静音解锁不接入媒体音频源，避免旧 WebKit 在切正式录音时崩溃')}
 await Promise.resolve();assert(b.media.every(m=>m.paused));for(const scene of ['home','copy','outer','east','dao','muyu'])b.A.music(scene);assert.equal(b.media.length,5);
});
test('正式配乐才绑定媒体音频源，跨图返回仍复用一个节点',async()=>{
 const b=boot();b.A.primeMusic();const media=b.media[0];assert.equal(media.source,undefined);assert.equal(media.playCount,1);await Promise.resolve();
 b.A.music('dao');const source=media.source;assert(source);assert.equal(source.links.length,1);assert.equal(media.paused,false);assert.equal(media.src,'audio/bgm/kongshan-gui.mp3');
 b.A.music('foot');assert.equal(media.paused,true);assert.equal(source.links.length,0);b.A.music('dao');assert.equal(media.source,source);assert.equal(source.links.length,1);assert.equal(b.media.length,5);
});
test('首次解锁后同一输入立即播曲，绑定媒体音频源时已切换正式录音',async()=>{
 const b=boot(),create=b.ac.createMediaElementSource,seen=[];b.ac.createMediaElementSource=media=>{seen.push(media.src);return create(media)};
 b.A.primeMusic();b.A.music('outer');assert.deepEqual(seen,['audio/bgm/outer-loop-v1.mp3']);
 await Promise.resolve();const media=b.media.find(m=>m.src==='audio/bgm/outer-loop-v1.mp3');assert(media);assert.equal(media.paused,false);assert.equal(media.loop,true);assert.equal(media.source.links.length,1);assert.equal(b.A.recordedMusic.status,'playing');
});
test('迟到解锁失败和再次入山都不能让已绑定媒体音频源重播静音解锁音',async()=>{
 const b=boot({deferred:true});b.A.primeMusic();const media=b.media[0],rejectPrimer=media.reject;
 b.A.music('dao');const source=media.source;rejectPrimer(Object.assign(Error('old primer rejected'),{name:'AbortError'}));await Promise.resolve();
 b.A.music('foot');const sets=media.srcSetCount,plays=media.playCount;b.A.primeMusic();assert.equal(media.srcSetCount,sets);assert.equal(media.playCount,plays);assert.equal(media.source,source);assert.equal(media.paused,true);
 b.A.music('dao');assert.equal(media.source,source);assert.equal(media.src,'audio/bgm/kongshan-gui.mp3');assert.equal(media.paused,false);
});
test('预解锁成功后媒体音频源创建失败可重试，沿用同一媒体实例',async()=>{
 const b=boot();b.A.primeMusic();await Promise.resolve();const media=b.media[1],create=b.ac.createMediaElementSource;
 b.ac.createMediaElementSource=()=>{throw Error('source unavailable')};b.A.music('muyu');assert.equal(b.A.recordedMusic.status,'error');assert.equal(media.paused,true);
 b.ac.createMediaElementSource=create;b.A.retryMusic(true);assert.equal(b.A.recordedMusic.status,'playing');assert.equal(b.media.length,5);assert.equal(b.media[1],media);assert.equal(media.source.links.length,1);
});
test('预解锁的迟到回调不能暂停已经进入的场景音乐',async()=>{
 const b=boot();b.A.primeMusic();b.A.music('muyu');await Promise.resolve();assert.equal(b.A.recordedMusic.status,'playing');assert.equal(b.media[1].paused,false);assert.equal(b.media[1].source.links.length,1);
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

 test('东院切往非录音场景即时停旧音，与抄经堂一致',()=>{
 for(const id of ['east','copy']){const b=boot();b.A.music(id);const a=b.media[0],source=a.source,bus=source.links[0];b.A.music('zen');assert.equal(a.paused,true,id);assert.equal(source.links.length,0,id);assert.equal(bus.disconnected,true,id)}
});
 test('东院共享录音跨道观家园切换不叠音，返回复用媒体',()=>{
 const b=boot();b.A.music('east');const copy=b.media[0],source=copy.source;copy.currentTime=73;b.A.music('copy');assert.equal(copy.currentTime,73);assert.equal(copy.source,source);
 for(const id of ['dao','east','home','copy']){const old=b.media.find(a=>a.src&&!a.paused);b.A.music(id);assert.equal(old.paused,true,id);assert.equal(old.source.links.length,0,id);assert.equal(b.media.filter(a=>a.src&&!a.paused).length,1,id)}
 assert.equal(b.media.find(a=>a.src==='audio/bgm/copy-loop-v1.mp3'),copy);assert.equal(copy.source,source);
});
 test('东院与抄经共享失败缓存，显式重试复用媒体且清理兜底',()=>{
 const b=boot();b.A.music('east');const a=b.media[0],source=a.source;a.onerror();assert.equal(a.paused,true);assert.equal(source.links.length,0);b.A.music('copy');assert.equal(b.media.length,1);assert.equal(a.paused,true);const old=b.nodes.filter(n=>n.started&&!n.stopped);assert(old.length);b.A.retryMusic(true);assert.equal(b.media.length,1);assert.equal(b.media[0],a);assert.equal(a.source,source);assert.equal(a.paused,false);assert(old.every(n=>n.stopped));assert.equal(b.media.filter(x=>x.src&&!x.paused).length,1);assert.equal(b.A.recordedMusic.id,'copy');
});
 test('预解锁和公开曲目不包含退出运行的心经，独立目录按来源去重',()=>{
 const b=boot();b.A.primeMusic();assert.equal(b.media.length,5);assert.equal(b.A.RECORDED_MUSIC,undefined);assert.equal(b.A.RECORDED_TRACKS.xinjing,undefined);assert.equal(b.A.RECORDED_CATALOG.length,5);assert.equal(new Set(Array.from(b.A.RECORDED_CATALOG,x=>x.src)).size,5);const copy=b.A.RECORDED_CATALOG.find(x=>x.src.endsWith('/copy-loop-v1.mp3'));assert.deepEqual(Array.from(copy.scenes).sort(),['copy','east']);
});

test('系统暂停当前录音后提示轻触，手势恢复原进度且不重载媒体',()=>{
 const b=boot();b.A.music('court');const track=b.media[0];track.currentTime=51;track.pause();track.onpause();
 assert.equal(b.A.recordedMusic.status,'awaiting-gesture');assert.equal(track.playCount,1);
 b.A.muted=true;b.A.retryMusic(true);assert.equal(track.paused,true);
 b.A.muted=false;b.A.retryMusic(true);b.A.retryMusic();
 assert.equal(b.A.recordedMusic.status,'playing');assert.equal(track.paused,false);assert.equal(track.currentTime,51);
 assert.equal(track.srcSetCount,1);assert.equal(track.playCount,2);
 // 暂停事件仍在队列中时，先到达的手势也能恢复，忽略迟到的暂停。
 track.pause();b.A.retryMusic();track.onpause();assert.equal(track.playCount,3);assert.equal(b.A.recordedMusic.status,'playing');
});
test('主动暂停、隐藏页面和已切走的旧录音都不得被手势抢先恢复',()=>{
 const b=boot();b.A.music('dao');const old=b.media[0],stale=old.onpause;
 b.A.pauseMusicRecording(true);old.onpause();b.A.retryMusic();assert.equal(b.A.recordedMusic.status,'paused-for-practice');
 b.A.pauseMusicRecording(false);b.context.document.hidden=true;b.events.visibilitychange();old.onpause();b.A.retryMusic();
 assert.equal(old.paused,true);b.context.document.hidden=false;b.events.visibilitychange();assert.equal(old.paused,false);
 b.A.music('home');assert.equal(old.onpause,null);stale();b.A.retryMusic();
 assert.equal(old.paused,true);assert.equal(b.A.recordedMusic.id,'home');assert.equal(b.A.recordedMusic.status,'playing');
});
test('录音启动期间被系统暂停不记为坏文件，重试中的第二个手势不重复播放',async()=>{
 const b=boot({deferred:true});b.A.music('muyu');const track=b.media[0];track.pause();
 track.reject(Object.assign(Error('pause'),{name:'AbortError'}));await Promise.resolve();
 assert.equal(b.A.recordedMusic.status,'awaiting-gesture');assert.equal(track.src,'audio/bgm/dabei-loop.mp3');
 b.A.retryMusic();b.A.retryMusic();assert.equal(track.playCount,2);
 track.resolve();await Promise.resolve();assert.equal(b.A.recordedMusic.status,'playing');
});
