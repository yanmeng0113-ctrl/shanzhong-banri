// Phaser 3.90 sets RUNNING after create returns. Exercise both locked scenes
// against that lifecycle; browser acceptance remains the authoritative check.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

async function check(file,name,days,mg){
 const ctx={window:{},Robe:{days},console,Promise,Store:{read:()=>({ok:true,found:false}),get:(_,d)=>d,set:()=>true},
  Phaser:{Scene:class{}},Farm:{fieldTransactions:()=>({}),unlocked:(d,n)=>Number(d)>=n},Dao:{HERBS:{}}};
 vm.createContext(ctx);
 vm.runInContext(fs.readFileSync(file+'.js','utf8'),ctx);
 vm.runInContext(fs.readFileSync(file+'-scene.js','utf8'),ctx);
 const scene=new ctx.window[name+'Scene']();let status='CREATING',sleeping=true,closed=0;
 const ops=[];
 const manager={stop:()=>{status='SHUTDOWN'},isSleeping:()=>sleeping,wake:()=>{sleeping=false}};
 scene.scene={stop:()=>ops.push(()=>manager.stop())};
 ctx.Game={mg,game:{scene:manager},ui:{toast:()=>{},mgClose:()=>closed++,closeResult:()=>{}},
  endMinigame(){if(!this.mg)return;manager.stop();this.mg=null;this.ui.mgClose();manager.wake()}};
 scene.create();
 // This assignment mirrors Phaser's SceneManager.create after create() returns.
 status='RUNNING';
 await Promise.resolve();
 for(const op of ops)op();
 assert.equal(status,'SHUTDOWN',`${name} must remain stopped after create`);
 if(mg===name.toLowerCase()){
  assert.equal(ctx.Game.mg,null);assert.equal(sleeping,false);assert.equal(closed,1);
 }else if(!mg){assert.equal(sleeping,false);assert.equal(closed,1)}
 else{assert.equal(ctx.Game.mg,mg);assert.equal(sleeping,true);assert.equal(closed,0)}
}
(async()=>{
 for(const [file,name,days] of [['v2/js/hut','Hut',2],['v2/js/field','Field',6]]){
  await check(file,name,days,name.toLowerCase());
  await check(file,name,days,null);
  await check(file,name,days,'other');
 }
 console.log('home scene lifecycle: all checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
