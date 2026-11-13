const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const music=fs.readFileSync(path.join(__dirname,'../js/music.js'),'utf8');
function boot({unlocked=true,deferred=false}={}){
 const media=[],timers=[],events={},notices=[],master={name:'master'},nodes=[];
 const param=()=>({value:1,setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v},cancelScheduledValues(){}});
 const node=()=>{const n={links:[],gain:param(),frequency:param(),Q:param(),connect(x){this.links.push(x);return x},disconnect(){this.disconnected=true},start(){},stop(){}};nodes.push(n);return n};
 const ac={currentTime:0,sampleRate:100,state:'running',createGain:node,createOscillator:node,createBiquadFilter:node,createConvolver:node,createBufferSource:node,createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)}),createMediaElementSource(a){const n=node();a.source=n;return n}};
 let suspended=0;
 class Audio {constructor(){this.paused=true;this.playCount=0;this.listeners={};media.push(this)}play(){this.playCount++;const starting=this.paused;this.paused=false;if(deferred)return new Promise((resolve,reject)=>{this.reject=reject;this.resolve=resolve});if(starting)this.onplaying&&this.onplaying();return Promise.resolve()}pause(){this.paused=true}removeAttribute(k){delete this[k]}load(){this.loaded=true}}
 const context={Audio,console,Set,Float32Array,Math,setTimeout(fn,delay){timers.push({fn,delay});return timers.length},clearTimeout(){},document:{hidden:false,addEventListener:(k,fn)=>{events[k]=fn}},Game:{started:true,ui:{toast:t=>notices.push(t)}}};
 context.window=context;context.addEventListener=(k,fn)=>{events[k]=fn};context.Sfx={ctx:()=>unlocked?ac:null,out:()=>unlocked?master:null,suspend(){suspended++},qin(){}};
 vm.createContext(context);vm.runInContext(music,context);
 return {A:context.Sfx,context,media,timers,events,notices,master,ac,nodes,get suspended(){return suspended},flush(){const pending=timers.splice(0);pending.forEach(t=>t.fn())}};
}
test('首个玩家解锁前不创建媒体，录音经总音量总线且按地图复用',()=>{
 const locked=boot({unlocked:false});locked.A.music('court');assert.equal(locked.media.length,0);
 const b=boot();b.A.music('court');assert.equal(b.media.length,1);const a=b.media[0];assert.equal(a.preload,'none');assert.equal(a.loop,true);assert.equal(a.src,'audio/bgm/xinjing.mp3');
 assert.equal(a.source.links.length,1);assert(a.source.links[0].links.includes(b.master));assert.equal(b.A.recordedMusic.status,'playing');assert.match(b.notices[0],/背景唱诵.*心经.*非同步跟唱/);
 b.A.music('east');assert.equal(b.media.length,1);assert.equal(b.A.musicId,'east');assert.equal(b.notices.length,1);
 b.A.music('fishing');assert.equal(b.A.musicId,'east');assert.equal(a.paused,false);
});
test('佛堂练习同步暂停，练习完成与返世界恢复；道观仍用原程序音乐',()=>{
 const b=boot();b.A.music('muyu');const a=b.media[0];b.A.pauseMusicRecording(true);assert.equal(a.paused,true);assert.equal(b.A.recordedMusic.status,'paused-for-practice');
 b.A.pauseMusicRecording(false);assert.equal(a.paused,false);b.A.pauseMusicRecording(true);b.A.music('court');assert.equal(a.paused,false);assert.equal(b.media.length,1);
 b.A.music('dao');assert.equal(b.A.musicId,'dao');assert.equal(b.A.recordedMusic,null);b.flush();assert.equal(a.paused,true);assert.equal(a.src,undefined);assert.equal(a.source.disconnected,true);assert.equal(b.media.length,1);
});
test('已播放媒体跨地图复用不依赖重复playing事件',async()=>{
 const b=boot();b.A.music('outer');assert.equal(b.A.recordedMusic.status,'playing');const a=b.media[0];
 b.A.music('court');await Promise.resolve();assert.equal(b.media.length,1);assert.equal(a.paused,false);assert.equal(b.A.recordedMusic.id,'court');assert.equal(b.A.recordedMusic.status,'playing');
 b.A.music('east');await Promise.resolve();assert.equal(b.A.recordedMusic.id,'east');assert.equal(b.A.recordedMusic.status,'playing');
});
test('录音解码或网络失败回退程序音乐，后续不重复请求坏录音',()=>{
 const b=boot();b.A.music('court');const a=b.media[0];a.onerror();assert.equal(b.A.recordedMusic,null);assert.equal(b.A.musicId,'court');assert.match(b.A.musicError,/程序配乐/);b.A.music('east');assert.equal(b.media.length,1);assert.equal(b.A.musicId,'east');b.flush();assert.equal(a.paused,true);
});
test('暂停或切图导致的旧播放拒绝不错误禁用录音',async()=>{
 const b=boot({deferred:true});b.A.music('court');const a=b.media[0],reject=a.reject;b.A.pauseMusicRecording(true);b.A.pauseMusicRecording(false);reject(new Error('AbortError'));await Promise.resolve();assert.equal(b.A.musicError,null);assert.equal(b.A.musicId,'court');assert.equal(b.media.length,1);
});
test('当前播放失败会安全回退，离开立即停止媒体并释放源',async()=>{
 const b=boot({deferred:true});b.A.music('court');b.media[0].reject(new Error('NotSupportedError'));await Promise.resolve();assert.equal(b.A.recordedMusic,null);assert.match(b.A.musicError,/程序配乐/);
 const c=boot();c.A.music('court');const a=c.media[0];c.A.suspend();assert.equal(c.suspended,1);assert.equal(a.paused,true);assert.equal(a.src,undefined);assert.equal(c.A.musicId,null);
 c.context.document.hidden=false;c.context.Game.started=false;c.events.visibilitychange();assert.equal(a.playCount,1);
});
test('隐藏页面暂停录音，恢复页面不抢占正式跟唱，pagehide清理',()=>{
 const b=boot();b.A.music('muyu');const a=b.media[0];b.context.document.hidden=true;b.events.visibilitychange();assert.equal(a.paused,true);b.context.document.hidden=false;b.events.visibilitychange();assert.equal(a.paused,false);
 b.A.pauseMusicRecording(true);b.context.document.hidden=true;b.events.visibilitychange();b.context.document.hidden=false;b.events.visibilitychange();assert.equal(a.paused,true);b.events.pagehide();assert.equal(a.src,undefined);
});
test('真实木鱼 begin 方法先暂停背景，再启动分段播放器',()=>{
 const calls=[],c={Phaser:{Scene:class{}},Sfx:{muted:false,pauseMusicRecording:v=>calls.push('pause:'+v)},Tasks:{today:()=> '2026-11-12'},Game:{ui:{mgBtns(){},mgInfo(){}}}};
 vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/muyu.js'),'utf8')+'\nthis.MuyuScene=MuyuScene;',c);const s=new c.MuyuScene();s.man={};s.chant={setMuted(){},play(){calls.push('chant')}};s.begin();assert.deepEqual(calls,['pause:true','chant']);
});
test('BFCache返回恢复已解锁场景的录音，沿用静音总线',()=>{
 const b=boot();b.A.music('court');const a=b.media[0];b.master.muted=true;b.events.pagehide();assert.equal(a.paused,true);assert.equal(a.src,undefined);
 b.events.pageshow({persisted:true});assert.equal(b.media.length,2);const next=b.media[1];assert.equal(next.paused,false);assert.equal(b.A.musicId,'court');assert(next.source.links[0].links.includes(b.master));assert.equal(b.master.muted,true);
});
test('BFCache返回正式练习保持暂停，退出或后选场景取消旧恢复',()=>{
 const b=boot();b.A.music('muyu');b.A.pauseMusicRecording(true);b.events.pagehide();b.events.pageshow({persisted:true});assert.equal(b.media[1].paused,true);assert.equal(b.media[1].playCount,0);assert.equal(b.A.recordedMusic.status,'paused-for-practice');
 const c=boot();c.A.music('court');c.events.pagehide();c.context.Game.started=false;c.A.suspend();c.events.pageshow({persisted:true});assert.equal(c.media.length,1);assert.equal(c.A.musicId,null);
 const d=boot();d.A.music('court');d.events.pagehide();d.A.music('dao');d.events.pageshow({persisted:true});assert.equal(d.media.length,1);assert.equal(d.A.musicId,'dao');
});
test('普通导航和从未解锁的页面不能由pageshow自动发声',()=>{
 const b=boot();b.A.music('court');b.events.pagehide();b.events.pageshow({persisted:false});assert.equal(b.media.length,1);assert.equal(b.A.musicId,null);
 const c=boot({unlocked:false});c.events.pagehide();c.events.pageshow({persisted:true});assert.equal(c.media.length,0);assert.equal(c.A.musicId,undefined);
});
