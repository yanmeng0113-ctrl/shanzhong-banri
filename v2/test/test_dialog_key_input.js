// 对话键盘：复现 Phaser JustDown 短按丢帧，并覆盖 DOM 按键推进（250ms 锁、不连跳、不劫持输入框）。
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const PHASER=fs.readFileSync(path.join(__dirname,'../lib/phaser.min.js'),'utf8');

function phaserKey(){
 return{
  isDown:false,isUp:true,_justDown:false,_justUp:false,
  onDown(){this.isDown=true;this.isUp=false;this._justDown=true;this._justUp=false},
  onUp(){this.isDown=false;this.isUp=true;this._justDown=false;this._justUp=true}
 };
}
function justDown(key){return!!key._justDown&&(key._justDown=false,true)}

test('项目 Phaser 3 的 Key.onUp 会清掉 _justDown，且 window 冒泡监听会忽略已被 preventDefault 的 keydown',()=>{
 assert.match(PHASER,/onUp:function\(t\)\{this\.originalEvent=t,this\.enabled&&\(this\.isDown=!1,this\.isUp=!0,this\.timeUp=t\.timeStamp,this\.duration=this\.timeUp-this\.timeDown,this\.repeats=0,this\._justDown=!1/);
 assert.match(PHASER,/return!!t\._justDown&&\(t\._justDown=!1,!0\)/);
 assert.match(PHASER,/e\.addEventListener\("keydown",this\.onKeyDown,!1\)/);
 assert.match(PHASER,/if\(!e\.defaultPrevented&&t\.enabled&&t\.manager\)\{t\.queue\.push\(e\)/);
});

test('短按在同一帧 down+up 后 JustDown 丢失；按住到下一帧可读到',()=>{
 const missed=phaserKey();
 missed.onDown();missed.onUp();
 assert.equal(justDown(missed),false,'瞬时按下抬起后 update 读不到 JustDown');

 const held=phaserKey();
 held.onDown();
 assert.equal(justDown(held),true,'keydown 后、keyup 前的那一帧应读到 JustDown');
 assert.equal(justDown(held),false,'JustDown 只触发一次');
 held.onUp();
 assert.equal(justDown(held),false);
});

function dialogHarness(){
 let now=1000;
 let modalVisible=false;
 const listeners={};
 const elements=Object.fromEntries(['dlg','dlgName','dlgText','dlgMore'].map(id=>[id,{
  textContent:'',style:{},classList:{add(){},remove(){}}
 }]));
 elements.exitConfirm={classList:{contains:name=>name==='hidden'?!modalVisible:false}};
 function dispatch(e){
  if(e.defaultPrevented==null)e.defaultPrevented=false;
  e.preventDefault=()=>{e.defaultPrevented=true};
  e.repeat=!!e.repeat;
  if(!e.target)e.target={tagName:'BODY'};
  for(const fn of listeners[e.type]||[])fn(e);
  return e;
 }
 const document={
  getElementById:id=>elements[id],
  addEventListener(type,fn){(listeners[type]||(listeners[type]=[])).push(fn)},
  dispatchEvent(e){dispatch(e);return !e.defaultPrevented}
 };
 const context={window:{},document,performance:{now:()=>now},
  setInterval:()=>1,clearInterval(){},setTimeout(){},
  Store:{get:()=>0,set(){}},Sfx:{type(){},meow(){},purr(){}},
  Game:{ui:{setAct(){},hint(){}}},Tasks:{hit(){}}};
 context.window=context.window;
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/npc.js'),'utf8'),context);
 return {dialog:context.window.Dialog,advance:ms=>{now+=ms},elements,setModal:v=>{modalVisible=v},dispatch,listeners};
}

function keyEvent(key,extra={}){
 return {type:'keydown',key,repeat:false,defaultPrevented:false,...extra};
}

test('仅走 Phaser JustDown 时，短按不会推进对话，按住到帧内会推进',()=>{
 const {dialog:d,advance}=dialogHarness();
 d.start('zhiliao');d.next();advance(500);
 const missed=phaserKey();
 missed.onDown();missed.onUp();
 if(justDown(missed)&&d.canAdvance())d.next();
 assert.equal(d.i,0,'短按丢失时仍停在当前句');

 const held=phaserKey();
 held.onDown();
 if(justDown(held)&&d.canAdvance())d.next();
 held.onUp();
 assert.equal(d.i,1,'正常按住到 update 应翻到下一句');
});

test('中间句：Space/Enter 在打字完成且超过 250ms 后经 keydown 推进，短于锁定期不翻页',()=>{
 const {dialog:d,advance,dispatch,elements}=dialogHarness();
 d.start('zhiliao');
 d.next();
 assert.equal(d.typing,false);
 assert.equal(elements.dlgMore.textContent,'▼');
 const early=dispatch(keyEvent(' '));
 assert.equal(d.i,0,'锁定期内 Space 不得翻页');
 assert.equal(early.defaultPrevented,true,'仍应 preventDefault 以免页面滚动');
 advance(500);
 const space=dispatch(keyEvent(' '));
 assert.equal(d.i,1,'锁定期后 Space 应进入下一句');
 assert.equal(space.defaultPrevented,true);
 assert.equal(d.typing,true);
 d.next();
 advance(500);
 const enter=dispatch(keyEvent('Enter'));
 assert.equal(d.open,false,'末句锁定期后 Enter 应关闭对话');
 assert.equal(enter.defaultPrevented,true);
});

test('按住产生的 repeat 不得连跳多句',()=>{
 const {dialog:d,advance,dispatch}=dialogHarness();
 d.start('zhiliao');d.next();advance(500);
 dispatch(keyEvent(' '));
 assert.equal(d.i,1);
 const before=d.i;
 dispatch(keyEvent(' ',{repeat:true}));
 dispatch(keyEvent(' ',{repeat:true}));
 assert.equal(d.i,before,'repeat 不得再次 next');
 assert.equal(d.typing,true);
});

test('输入框和按钮获得焦点时不劫持、不推进对话',()=>{
 const {dialog:d,advance,dispatch}=dialogHarness();
 d.start('zhiliao');d.next();advance(500);
 const typed=dispatch(keyEvent(' ',{target:{tagName:'INPUT'}}));
 assert.equal(d.i,0);
 assert.equal(typed.defaultPrevented,false);
 const area=dispatch(keyEvent('Enter',{target:{tagName:'TEXTAREA'}}));
 assert.equal(d.i,0);
 assert.equal(area.defaultPrevented,false);
 const edit=dispatch(keyEvent(' ',{target:{tagName:'DIV',isContentEditable:true}}));
 assert.equal(d.i,0);
 assert.equal(edit.defaultPrevented,false);
 const btn=dispatch(keyEvent('Enter',{target:{tagName:'BUTTON'}}));
 assert.equal(d.i,0);
 assert.equal(btn.defaultPrevented,false);
});

test('keydown 已 preventDefault 时，同一帧 Phaser JustDown 不得再次 next（无双触发）',()=>{
 const {dialog:d,advance,dispatch}=dialogHarness();
 d.start('zhiliao');d.next();advance(500);
 const ev=dispatch(keyEvent(' '));
 assert.equal(d.i,1);
 assert.equal(ev.defaultPrevented,true);
 const key=phaserKey();
 if(!ev.defaultPrevented)key.onDown();
 if(justDown(key)&&d.canAdvance())d.next();
 assert.equal(d.i,1,'若 Phaser 遵守 defaultPrevented，不得把下一句打字直接补完或再翻页');
 assert.equal(d.typing,true);
});

test('鼠标点对话框与键盘共用 Dialog.next，Esc 关闭路径不在本模块改写',()=>{
 const {dialog:d,advance}=dialogHarness();
 d.start('zhiliao');d.next();advance(500);
 d.next();
 assert.equal(d.i,1);
 assert.equal(fs.readFileSync(path.join(__dirname,'../js/dismiss.js'),'utf8').includes("e.key!=='Escape'"),true);
});
