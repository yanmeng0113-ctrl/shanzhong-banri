const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../js/'+name),'utf8');
const valid=()=>({segments:[{src:'seg01.mp3',text:'山中',duration:2,charTimes:[0,.5],beats:[0,.5]}]});
const response=man=>({ok:true,status:200,json:async()=>man});
const settle=async()=>{for(let i=0;i<10;i++)await Promise.resolve()};
function boot(fetchImpl){
 const timers=new Map(),ui={info:'',buttons:[],onMgBtn:null},sub={innerHTML:'',textContent:'',querySelectorAll:()=>[]},audios=[],sounds=[];let nextTimer=0,now=0,frame=null;
 const c={console,AbortController,fetch:fetchImpl,performance:{now:()=>now},setTimeout(fn,ms){const id=++nextTimer;timers.set(id,{fn,ms});return id},clearTimeout:id=>timers.delete(id),requestAnimationFrame(fn){frame=fn;return 1},cancelAnimationFrame(){frame=null},Phaser:{Scene:class{},BlendModes:{ADD:1}},Sfx:{muted:false,pauseMusicRecording(){}},Tasks:{today:()=> '2026-11-12'},document:{getElementById:()=>sub},Game:{ui:{mgInfo:v=>ui.info=v,mgBtns:v=>ui.buttons=v,mgOpen(title,info,buttons){ui.info=info;ui.buttons=buttons}}},Audio:class{constructor(){audios.push(this)}pause(){}play(){return Promise.resolve()}}};
 c.window=c;vm.createContext(c);vm.runInContext(source('chant.js'),c);vm.runInContext(source('muyu.js')+'\nthis.MuyuScene=MuyuScene;',c);
 const scene=new c.MuyuScene(),node=new Proxy({},{get:(o,k)=>k==='then'?undefined:()=>node});
 scene.add={image:()=>node,circle:()=>node,text:()=>node};scene.tweens={add(){}};scene.scale={on(){},off(){}};scene.events={once(){}};scene.cameras={main:{fadeIn(){}}};scene.input={on(){},keyboard:{on(){}}};scene.fit=()=>{};scene.makeTong=()=>{};c.Sfx.ambient=kind=>sounds.push('ambient:'+kind);c.Sfx.stopAmbient=()=>sounds.push('stopAmbient');c.Sfx.music=id=>sounds.push('music:'+id);c.Sfx.setMuyuOnly=value=>sounds.push('muyuOnly:'+value);
 return{c,scene,ui,sub,audios,sounds,timers,step(ms){now+=ms;const cb=frame;frame=null;if(cb)cb(now)},expire(){for(const [id,t]of [...timers]){timers.delete(id);t.fn()}}};
}
test('无声节奏不依赖音频播放，按清单时间推进并正常结束',async()=>{
 const b=boot(()=>Promise.resolve(response(valid())));b.scene.create();await settle();let ended=0;
 b.scene.chant.onEnd=()=>ended++;b.scene.chant.play();assert.equal(b.audios.length,0,'无声练习不创建或播放音频');b.step(600);assert.ok(Math.abs(b.scene.chant.time()-.6)<.001);b.step(1500);assert.equal(ended,1);assert.equal(b.scene.chant.seg,-1);
});
test('无声节奏查看地图或确认离开时暂停，恢复后不跳拍',async()=>{
 const b=boot(()=>Promise.resolve(response(valid())));b.scene.create();await settle();const p=b.scene.chant;p.play();b.step(400);assert.equal(p.time(),.4);
 assert.equal(p.pauseClock(),true);b.step(4000);assert.equal(p.time(),.4);assert.equal(p.seg,0);p.resumeClock();b.step(500);assert.equal(p.time(),.9);
});
test('清单慢加载时显示进度且不提供无效的开始按钮，成功后才可开始',async()=>{
 let resolve;const b=boot(()=>new Promise(r=>resolve=r));b.scene.create();
 assert.deepEqual(b.sounds,['muyuOnly:true','stopAmbient','music:muyu']);
 assert.match(b.ui.info,/加载/);assert(!b.ui.buttons.some(x=>x.id==='start'));assert.equal(b.scene.man,null);
 resolve(response(valid()));await settle();assert(b.ui.buttons.some(x=>x.id==='start'));assert.equal(b.scene.man.segments[0].text,'山中');
 b.scene.begin();assert.equal(b.scene.running,true);b.scene.cleanup();assert.equal(b.sounds.at(-1),'muyuOnly:false');
});
test('佛堂节奏始终静音且切段和全局静音切换不影响时钟',async()=>{
 const man={segments:[...valid().segments,...valid().segments]},b=boot(()=>Promise.resolve(response(man)));b.scene.create();await settle();b.scene.begin();
 assert.equal(b.scene.chant.audio,null);b.step(400);assert.equal(b.scene.chant.time(),.4);assert.equal(b.scene.beatsNow().t,.4);
 b.scene.chant.setMuted(true);b.c.Sfx.muted=true;b.scene.chant.setMuted(false);b.c.Sfx.muted=false;assert.equal(b.scene.chant.audio,null);
 b.scene.chant.playSeg(1);b.step(600);assert.equal(b.scene.chant.audio,null);assert.equal(b.scene.beatsNow().t,.6);assert.equal(b.scene.running,true);
});
test('佛堂字幕加载和切段均说明无声节奏，不显示唱诵音频提示',async()=>{
 const man={...valid(),placeholder:true},b=boot(()=>Promise.resolve(response(man)));b.sub.querySelectorAll=()=>[];b.scene.create();await settle();
 assert.match(b.sub.innerHTML,/无声节奏练习/);assert.doesNotMatch(b.sub.innerHTML,/唱诵音频制作中/);
 b.scene.chant.onChar(0,0);assert.match(b.sub.innerHTML,/无声节奏练习/);assert.doesNotMatch(b.sub.innerHTML,/唱诵音频制作中/);
});
test('未启用佛堂无声模式的唱诵仍跟随全局静音',async()=>{
 const b=boot(()=>Promise.resolve(response(valid()))),p=new b.c.Chant.ChantPlayer('audio/chant/xinjing/');await p.load();b.c.Sfx.muted=false;p.play(0);assert.equal(p.audio.muted,false);p.setMuted(true);assert.equal(p.audio.muted,true);p.setMuted(false);assert.equal(p.audio.muted,false);
});
test('HTTP失败可重试且不会留在没有反馈的开始按钮',async()=>{
 let count=0;const b=boot(async()=>++count===1?{ok:false,status:503,json:async()=>valid()}:response(valid()));b.scene.create();await settle();
 assert.match(b.ui.info,/未能加载/);assert(b.ui.buttons.some(x=>x.id==='retry'));assert(!b.ui.buttons.some(x=>x.id==='start'));
 b.c.Game.ui.onMgBtn('retry');await settle();assert.equal(count,2);assert(b.ui.buttons.some(x=>x.id==='start'));
});
test('请求超时会取消并显示重试，迟到响应不能回填',async()=>{
 let resolve,signal;const b=boot((url,options)=>{signal=options?.signal;return new Promise(r=>resolve=r)});b.scene.create();b.expire();await settle();
 assert.equal(signal?.aborted,true);assert.match(b.ui.info,/未能加载/);assert(b.ui.buttons.some(x=>x.id==='retry'));
 resolve(response(valid()));await settle();assert.equal(b.scene.man,null);assert(!b.ui.buttons.some(x=>x.id==='start'));
});
test('响应体一直未完成也会超时，迟到JSON不会生成播放器',async()=>{
 let resolve;const b=boot(async()=>({ok:true,status:200,json:()=>new Promise(r=>resolve=r)}));b.scene.create();await settle();b.expire();await settle();
 assert.match(b.ui.info,/未能加载/);resolve(valid());await settle();assert.equal(b.scene.man,null);assert.equal(b.audios.length,0);
});
test('JSON解析拒绝会显示重试而不产生未处理拒绝',async()=>{
 const b=boot(async()=>({ok:true,status:200,json:async()=>{throw new SyntaxError('bad JSON')}}));b.scene.create();await settle();assert.match(b.ui.info,/未能加载/);assert(b.ui.buttons.some(x=>x.id==='retry'));assert.equal(b.scene.man,null);
});
test('退出时取消请求，旧响应不能改动共用界面',async()=>{
 let resolve,signal;const b=boot((url,options)=>{signal=options?.signal;return new Promise(r=>resolve=r)});b.scene.create();b.scene.cleanup();b.ui.info='另一个场景';
 resolve(response(valid()));await settle();assert.equal(signal?.aborted,true);assert.equal(b.ui.info,'另一个场景');assert.equal(b.scene.man,null);assert.equal(b.sub.innerHTML,'');
});
test('同一场景再次create时清空旧清单，旧请求不会替换新清单',async()=>{
 const pending=[];const b=boot(()=>new Promise(resolve=>pending.push(resolve)));b.scene.create();pending[0](response(valid()));await settle();b.scene.cleanup();
 b.scene.create();assert.equal(b.scene.man,null);assert(!b.ui.buttons.some(x=>x.id==='start'));b.scene.begin();assert.equal(b.scene.running,false);
 const fresh=valid();fresh.segments[0].text='山下';pending[1](response(fresh));await settle();assert.equal(b.scene.man.segments[0].text,'山下');
});
test('再次加载时只采用最新一次请求，先前请求不会回填',async()=>{
 const pending=[];const b=boot(()=>new Promise(resolve=>pending.push(resolve)));b.scene.create();
 assert.equal(typeof b.scene.loadChant,'function');b.scene.loadChant();const fresh=valid();fresh.segments[0].text='山下';pending[1](response(fresh));await settle();pending[0](response(valid()));await settle();
 assert.equal(b.scene.man.segments[0].text,'山下');
});
for(const [label,man] of [['空段落',{segments:[]}],['无效时间',{segments:[{src:'seg01.mp3',text:'山中',duration:2,charTimes:[0,3],beats:[0]}]}],['无效JSON',null]]){
 test(label+'不会显示开始按钮且可重试',async()=>{const b=boot(async()=>response(man));b.scene.create();await settle();assert.match(b.ui.info,/未能加载/);assert(b.ui.buttons.some(x=>x.id==='retry'));assert.equal(b.scene.man,null)});
}
test('现有三个清单仍可解析',async()=>{
 for(const name of ['xinjing','wangsheng','qingjing']){
  const man=JSON.parse(fs.readFileSync(path.join(__dirname,'../audio/chant',name,'manifest.json'),'utf8')),b=boot(async()=>response(man));
  const player=new b.c.Chant.ChantPlayer('audio/chant/'+name+'/');await player.load();assert.equal(player.man.id,name);
 }
});
