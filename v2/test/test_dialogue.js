// 对话节奏及模态层输入隔离：在 Node 中运行真实游戏逻辑。
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function dialogHarness(){
 let now=1000;
 let modalVisible=false;
 const elements=Object.fromEntries(['dlg','dlgName','dlgText','dlgMore'].map(id=>[id,{
  textContent:'',style:{},classList:{add(){},remove(){}}
 }]));
 elements.exitConfirm={classList:{contains:name=>name==='hidden'?!modalVisible:false}};
 const context={window:{},document:{getElementById:id=>elements[id]},performance:{now:()=>now},
  setInterval:()=>1,clearInterval(){},setTimeout(){},
  Store:{get:()=>0,set(){}},Sfx:{type(){},meow(){},purr(){}},
  Game:{ui:{setAct(){},hint(){}}},Tasks:{hit(){}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/npc.js'),'utf8'),context);
 return {dialog:context.window.Dialog,advance:ms=>{now+=ms},elements,setModal:value=>{modalVisible=value}};
}

test('补全打字后短时间内不能翻页或关闭，稍后可正常继续',()=>{
 const {dialog:d,advance}=dialogHarness();d.start('zhiliao');
 assert.equal(d.typing,true);
 d.next();assert.equal(d.typing,false);assert.equal(d.i,0);
 d.next();assert.equal(d.i,0,'快速第二次输入不应跳过刚补全的句子');
 advance(500);d.next();assert.equal(d.i,1,'短暂间隔后应能翻页');
 d.next();assert.equal(d.typing,false);
 d.next();assert.equal(d.open,true,'快速第二次输入不应关闭对话');
 advance(500);d.next();assert.equal(d.open,false,'间隔后应能正常关闭');
});

test('Dialog.next 自身也会拦截更高层确认面板下的调用',()=>{
 const {dialog:d,setModal}=dialogHarness();d.start('zhiliao');setModal(true);d.next();
 assert.equal(d.typing,true);assert.equal(d.i,0);
 setModal(false);d.next();assert.equal(d.typing,false);
});

function worldHarness(modalVisible){
 const el={classList:{contains:value=>value==='hidden'?!modalVisible:false}};
 let nextCount=0;
 const Dialog={open:true,canAdvance:()=>!modalVisible,next(){nextCount++}};
 const context={Phaser:{Scene:class{},Input:{Keyboard:{JustDown:key=>!!key.pressed}}},
  Mini:{tick(){}},Game:{_coachT:0,ui:{blocked:()=>true,setAct(){}}},Dialog,
  document:{getElementById:()=>el},Math};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/world.js'),'utf8')+'\nglobalThis.TestWorld=WorldScene;',context);
 const w=new context.TestWorld();w.updateSigns=()=>{};w.moved=60;w.keys={SPACE:{pressed:true},E:{},ENTER:{}};
 w.hero={x:100,y:100,setVelocity(){},anims:{play(){}},setDepth(){}};
 w.shadow={setPosition(){return this},setDepth(){}};w.face='down';w.M={};w.hots=[];w.hot=null;
 return {world:w,count:()=>nextCount};
}

test('退出确认遮住对话时按键不会推进对话',()=>{
 const {world,count}=worldHarness(true);world.update(1000,16);
 assert.equal(count(),0,'更高层面板打开时对话不得响应');
});

test('没有其他模态层时仍可通过按键推进对话',()=>{
 const {world,count}=worldHarness(false);world.update(1000,16);
 assert.equal(count(),1);
});
