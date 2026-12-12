// 唱诵播放器仍供禅堂等场景使用；佛堂自由敲击不再依赖它。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const valid=()=>({segments:[{src:'seg01.mp3',text:'山中',duration:2,charTimes:[0,.5],beats:[0,.5]}]});
const response=man=>({ok:true,status:200,json:async()=>man});
const settle=async()=>{for(let i=0;i<10;i++)await Promise.resolve()};
function boot(fetchImpl){
 const timers=new Map(),audios=[];let id=0,now=0,frame;
 const c={console,AbortController,fetch:fetchImpl,performance:{now:()=>now},setTimeout(fn){timers.set(++id,fn);return id},clearTimeout:i=>timers.delete(i),requestAnimationFrame(fn){frame=fn;return 1},cancelAnimationFrame(){frame=null},Sfx:{muted:false},Audio:class{constructor(){audios.push(this)}pause(){}play(){return Promise.resolve()}}};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/chant.js'),'utf8'),c);
 return{c,audios,player(silent=false){return new c.Chant.ChantPlayer('audio/chant/xinjing/',{silent})},step(ms){now+=ms;const fn=frame;frame=null;fn?.(now)},expire(){for(const [i,fn] of [...timers]){timers.delete(i);fn()}}};
}
test('无声播放器按清单计时并结束，不创建音频',async()=>{const b=boot(async()=>response(valid())),p=b.player(true);await p.load();let ended=0;p.onEnd=()=>ended++;p.play();b.step(600);assert.equal(p.time(),.6);b.step(1500);assert.equal(ended,1);assert.equal(b.audios.length,0)});
test('无声时钟暂停恢复不跳拍',async()=>{const b=boot(async()=>response(valid())),p=b.player(true);await p.load();p.play();b.step(400);p.pauseClock();b.step(4000);assert.equal(p.time(),.4);p.resumeClock();b.step(500);assert.equal(p.time(),.9)});
test('正常唱诵跟随全局静音',async()=>{const b=boot(async()=>response(valid())),p=b.player();await p.load();p.play();assert.equal(p.audio.muted,false);p.setMuted(true);assert.equal(p.audio.muted,true);p.setMuted(false);assert.equal(p.audio.muted,false)});
test('HTTP失败拒绝，重试同一播放器可恢复',async()=>{let n=0;const b=boot(async()=>++n===1?{ok:false,status:503}:response(valid())),p=b.player();await assert.rejects(p.load(),/HTTP 503/);assert.equal(p.man,null);await p.load();assert.equal(n,2);assert.equal(p.man.segments.length,1)});
test('网络超时取消请求，迟到响应不回填',async()=>{let resolve,signal;const b=boot((u,o)=>{signal=o.signal;return new Promise(r=>resolve=r)}),p=b.player(),pending=p.load({timeoutMs:20});b.expire();await assert.rejects(pending,/timed out/);assert.equal(signal.aborted,true);resolve(response(valid()));await settle();assert.equal(p.man,null);assert.equal(b.audios.length,0)});
test('JSON迟到或拒绝不生成播放器',async()=>{let resolve;const b=boot(async()=>({ok:true,json:()=>new Promise(r=>resolve=r)})),p=b.player(),pending=p.load({timeoutMs:20});await settle();b.expire();await assert.rejects(pending,/timed out/);resolve(valid());await settle();assert.equal(p.man,null);const c=boot(async()=>({ok:true,json:async()=>{throw SyntaxError('bad JSON')}}));await assert.rejects(c.player().load(),/bad JSON/)});
test('外部取消拒绝并保留空清单',async()=>{const b=boot(()=>new Promise(()=>{})),p=b.player(),controller=new AbortController(),pending=p.load({signal:controller.signal});controller.abort();await assert.rejects(pending,/cancelled/);assert.equal(p.man,null)});
for(const [label,man] of [['空段落',{segments:[]}],['无效时间',{segments:[{src:'seg01.mp3',text:'山中',duration:2,charTimes:[0,3],beats:[0]}]}],['无效JSON',null]])test(label+'会拒绝',async()=>{const b=boot(async()=>response(man));await assert.rejects(b.player().load(),/Invalid chant/);assert.equal(b.audios.length,0)});
test('现有三个清单仍可解析',async()=>{for(const name of ['xinjing','wangsheng','qingjing']){const man=JSON.parse(fs.readFileSync(path.join(__dirname,'../audio/chant',name,'manifest.json'),'utf8')),b=boot(async()=>response(man)),p=b.player();await p.load();assert.equal(p.man.id,name)}});
test('心经静读完整经过五段 52 字，段落均无需音频文件',async()=>{
 const man=JSON.parse(fs.readFileSync(path.join(__dirname,'../audio/chant/xinjing/manifest.json'),'utf8'));
 const b=boot(async()=>response(man)),p=b.player(),shown=[];
 assert.equal(man.audioMode,'silent');
 assert(man.segments.every(s=>s.src==null));
 assert.equal(man.segments.map(s=>s.text).join(''),'观自在菩萨行深般若波罗蜜多时照见五蕴皆空度一切苦厄舍利子色不异空空不异色色即是空空即是色受想行识亦复如是');
 await p.load();
 p.onChar=(i,k)=>{if(k<0)shown.push(i)};
 p.play();
 for(const s of man.segments)b.step(Math.ceil(s.duration*1000));
 assert.deepEqual(shown,[0,1,2,3,4]);
 assert.equal(p.seg,-1);
 assert.equal(b.audios.length,0);
 assert.match(b.c.Chant.audioNote(man),/^静读/);
});
test('晚课静读逐段推进，不创建媒体，也不尝试载入相邻经文音频',async()=>{
 const man=JSON.parse(fs.readFileSync(path.join(__dirname,'../audio/chant/wangsheng/manifest.json'),'utf8'));
 const b=boot(async()=>response(man)),p=b.player(),shown=[];
 await p.load();p.onChar=(segment,letter)=>shown.push([segment,letter]);p.play();
 assert.match(b.c.Chant.audioNote(man),/^静读/);
 assert.deepEqual(shown,[[0,-1]]);
 b.step(400);assert.deepEqual(shown.at(-1),[0,0]);
 assert(p.pauseClock());b.step(5000);assert.equal(p.time(),.4);p.resumeClock();
 b.step(6000);assert.deepEqual(shown.at(-1),[1,-1]);
 assert.equal(b.audios.length,0);
 assert(man.segments.every(segment=>!segment.src));
 const wrong=boot(async()=>response({...man,segments:[{...man.segments[0],src:'../xinjing/seg01.mp3'}]}));
 await assert.rejects(wrong.player().load(),/Invalid chant audio/);
});
