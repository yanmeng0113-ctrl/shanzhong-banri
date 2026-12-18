// 独立测试 HutScene.create 的解锁闸门，不依赖浏览器或 Phaser 运行时。
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx={window:{},Robe:{days:2},Store:{read:()=>({ok:true,found:false}),get:(_,d)=>d,set:()=>true},Phaser:{Scene:class{}},console};
vm.createContext(ctx);
for(const file of ['hut','hut-scene'])vm.runInContext(fs.readFileSync('v2/js/'+file+'.js','utf8'),ctx);
async function scenario(days,mg,sleeping=false){
 ctx.Robe.days=days;let stopped=0,ended=0,worldAwake=false,toast='',opened=0,closed=0;
 const scene=new ctx.window.HutScene();
 scene.scene={stop(){stopped++}};
 scene.add={graphics:()=>({})};scene.scale={on(){},off(){}};scene.events={once(){}};scene.input={on(){}};
 scene.fit=()=>{};scene.refresh=()=>{};
 ctx.Game={mg,game:{scene:{isSleeping:key=>key==='World'&&sleeping,wake:key=>{if(key==='World')worldAwake=true}}},ui:{toast:s=>{toast=s},mgOpen:()=>opened++,mgClose:()=>closed++},endMinigame(){if(!this.mg)return;ended++;this.mg=null;worldAwake=true;stopped++}};
 scene.create();await Promise.resolve();return{stopped,ended,worldAwake,toast,opened,closed,scene,mg:ctx.Game.mg};
}
(async()=>{
const direct=await scenario(2,null);
assert.equal(direct.stopped,1,'直接启动未解锁场景也必须停止');
assert.equal(direct.ended,0);assert.equal(direct.closed,0);assert.match(direct.toast,/再登录 1 天/);
const asleep=await scenario(2,null,true);
assert.equal(asleep.stopped,1);assert.equal(asleep.ended,0);assert.equal(asleep.worldAwake,true,'无活动且世界休眠时必须恢复世界');assert.equal(asleep.closed,1,'恢复世界时必须关闭活动界面');
const normal=await scenario(2,'hut');
assert.equal(normal.stopped,1);assert.equal(normal.ended,1);assert.equal(normal.worldAwake,true);assert.equal(normal.mg,null);assert.match(normal.toast,/再登录 1 天/);
const other=await scenario(2,'field',true);
assert.equal(other.stopped,1);assert.equal(other.ended,0,'不能结束其他小游戏');assert.equal(other.mg,'field');assert.equal(other.worldAwake,false);assert.equal(other.closed,0);
const unlocked=await scenario(3,'hut');
assert.equal(unlocked.stopped,0);assert.equal(unlocked.ended,0);assert.equal(unlocked.opened,1);assert.equal(ctx.window.__hut,unlocked.scene);
console.log('hut scene gate: all checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
