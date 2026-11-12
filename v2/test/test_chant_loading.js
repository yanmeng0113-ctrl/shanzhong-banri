const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../js/'+name),'utf8');
const valid=()=>({segments:[{src:'seg01.mp3',text:'山中',duration:2,charTimes:[0,.5],beats:[0,.5]}]});
const response=man=>({ok:true,status:200,json:async()=>man});
const settle=async()=>{for(let i=0;i<10;i++)await Promise.resolve()};
function boot(fetchImpl){
 const timers=new Map(),ui={info:'',buttons:[],onMgBtn:null},sub={innerHTML:'',textContent:''},audios=[];let nextTimer=0;
 const c={console,AbortController,fetch:fetchImpl,setTimeout(fn,ms){const id=++nextTimer;timers.set(id,{fn,ms});return id},clearTimeout:id=>timers.delete(id),requestAnimationFrame(){return 1},cancelAnimationFrame(){},Phaser:{Scene:class{},BlendModes:{ADD:1}},Sfx:{muted:false,pauseMusicRecording(){}},Tasks:{today:()=> '2026-11-12'},document:{getElementById:()=>sub},Game:{ui:{mgInfo:v=>ui.info=v,mgBtns:v=>ui.buttons=v,mgOpen(title,info,buttons){ui.info=info;ui.buttons=buttons}}},Audio:class{constructor(){audios.push(this)}pause(){}play(){return Promise.resolve()}}};
 c.window=c;vm.createContext(c);vm.runInContext(source('chant.js'),c);vm.runInContext(source('muyu.js')+'\nthis.MuyuScene=MuyuScene;',c);
 const scene=new c.MuyuScene(),node=new Proxy({},{get:(o,k)=>k==='then'?undefined:()=>node});
 scene.add={image:()=>node,circle:()=>node,text:()=>node};scene.tweens={add(){}};scene.scale={on(){},off(){}};scene.events={once(){}};scene.cameras={main:{fadeIn(){}}};scene.input={on(){},keyboard:{on(){}}};scene.fit=()=>{};scene.makeTong=()=>{};c.Sfx.ambient=()=>{};c.Sfx.music=()=>{};
 return{c,scene,ui,sub,audios,timers,expire(){for(const [id,t]of [...timers]){timers.delete(id);t.fn()}}};
}
test('清单慢加载时显示进度且不提供无效的开始按钮，成功后才可开始',async()=>{
 let resolve;const b=boot(()=>new Promise(r=>resolve=r));b.scene.create();
 assert.match(b.ui.info,/加载/);assert(!b.ui.buttons.some(x=>x.id==='start'));assert.equal(b.scene.man,null);
 resolve(response(valid()));await settle();assert(b.ui.buttons.some(x=>x.id==='start'));assert.equal(b.scene.man.segments[0].text,'山中');
 b.scene.begin();assert.equal(b.scene.running,true);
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
