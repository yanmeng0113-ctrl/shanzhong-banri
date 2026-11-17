// 使用真实 FishingScene.bite/hook，手动推进最小定时器替身；不模拟真人手感。
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function setup(){
 let now=0,scheduled=null,missed=0;const messages=[];
 const ctx={Phaser:{Scene:class {}},Math,
  Sfx:{bite(){},splash(){}},Game:{ui:{mgInfo(text){messages.push(text)},mgBtns(){}}}};
 vm.createContext(ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/fishing.js'),'utf8')+'\nglobalThis.FishingScene=FishingScene;',ctx);
 const s=new ctx.FishingScene();s.state='wait';s.nibble={remove(){}};
 s.bob={x:10,y:20};s.ripple=()=>{};s.showRule=()=>{};
 s.tweens={add(){}};s.add={text(){return {setOrigin(){return this},setDepth(){return this},destroy(){}}}};
 s.time={delayedCall(ms,fn){scheduled={at:now+ms,fn,cancelled:false,remove(){this.cancelled=true}};return scheduled}};
 s.miss=()=>{missed++;s.state='idle'};
 s.bar={style:{}};s.prog={style:{}};s.reelLabel={style:{}};s.layoutReel=()=>{};
 return {s,messages,advance(ms){now+=ms;if(scheduled&&!scheduled.cancelled&&now>=scheduled.at){scheduled.cancelled=true;scheduled.fn()}},get missed(){return missed},get timerCancelled(){return scheduled.cancelled}};
}

test('咬钩保持六秒，随后未操作才失败',()=>{
 const t=setup();t.s.bite();t.advance(5999);
 assert.equal(t.s.state,'bite');assert.equal(t.missed,0);
 t.advance(1);assert.equal(t.s.state,'idle');assert.equal(t.missed,1);
});

test('5 秒时起竿仍进入收线，旧计时器不会触发失败',()=>{
 const t=setup();t.s.bite();t.advance(5000);t.s.hook();
 assert.equal(t.s.state,'reel');assert.equal(t.timerCancelled,true,'成功起竿必须取消旧咬钩计时器');t.advance(1000);
 assert.equal(t.s.state,'reel');assert.equal(t.missed,0);
});

test('咬钩前有明确预告，仍需等待下沉才能起竿',()=>{
 const t=setup(), timers=[];t.s.hero={setFrame(){}};t.s.time={addEvent(){return {remove(){}}},delayedCall(ms,fn){timers.push({ms,fn});return {remove(){}}}};
 t.s.tweens={add(){}};t.s.ripple=()=>{};t.s.bite=function(){this.state='bite'};
 // 捕获真实场景的 UI 更新。
 t.s.wait();assert.ok(timers.length>=2,'需要独立的预告和咬钩计时器');timers.sort((a,b)=>a.ms-b.ms);assert.ok(timers[0].ms<timers.at(-1).ms);timers[0].fn();assert.match(t.messages.at(-1),/晃.*下沉/);t.s.hook();assert.equal(t.s.state,'wait');
});
