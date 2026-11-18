// 唱诵 play() 拒绝：过期中止不应告警，当前代次真实错误仍要报告。纯 Node，不启动浏览器。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const valid=()=>({segments:[
 {src:'a.mp3',text:'山',duration:3,charTimes:[0],beats:[0]},
 {src:'b.mp3',text:'水',duration:3,charTimes:[0],beats:[0]}
]});
function boot(){
 const rejects=[];
 const warnings=[];
 const audios=[];
 const c={console:{warn:(...x)=>warnings.push(x)},AbortController,fetch:async()=>({ok:true,status:200,json:async()=>valid()}),
  performance:{now:()=>0},setTimeout(){return 1},clearTimeout(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},
  Sfx:{muted:false},
  Audio:class{constructor(){audios.push(this);this.currentTime=0;this.ended=false;this.muted=false}
   pause(){}
   play(){return new Promise((_,r)=>rejects.push(r))}
  }};
 c.window=c;vm.createContext(c);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/chant.js'),'utf8'),c);
 return {c,rejects,warnings,audios,async player(){const p=new c.Chant.ChantPlayer('audio/chant/test/');await p.load();return p}};
}
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};

test('离场后过期 AbortError 不再告警，当前 NotAllowedError 仍告警',async()=>{
 const b=boot(),p=await b.player();
 p.playSeg(0);p.stop();b.rejects.shift()({name:'AbortError'});await flush();
 assert.equal(b.warnings.length,0,'stop 后的过期拒绝不应警告');
 b.warnings.length=0;p.playSeg(0);b.rejects.shift()({name:'NotAllowedError'});await flush();
 assert.equal(b.warnings.length,1,'当前代次真实播放错误仍应警告');
 assert.match(String(b.warnings[0]),/chant play/);
});

test('换段后旧段 AbortError 不再告警',async()=>{
 const b=boot(),p=await b.player();
 p.playSeg(0);p.playSeg(1);b.rejects.shift()({name:'AbortError'});await flush();
 assert.equal(b.warnings.length,0);
});

test('同一段快速重播时旧拒绝不再告警，当前代次 AbortError 仍告警',async()=>{
 const b=boot(),p=await b.player();
 p.playSeg(0);p.playSeg(0);b.rejects.shift()({name:'AbortError'});await flush();
 assert.equal(b.warnings.length,0,'被顶替的重播拒绝不应警告');
 b.warnings.length=0;b.rejects.length=0;
 p.playSeg(0);b.rejects.shift()({name:'AbortError'});await flush();
 assert.equal(b.warnings.length,1,'当前代次 AbortError 仍应警告');
});
