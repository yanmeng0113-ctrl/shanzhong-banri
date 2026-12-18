const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
const source=fs.readFileSync(path.join(__dirname,'../js/taiji.js'),'utf8');
function setup({rejectWrite=false}={}){
 const messages=[],queue=[],results=[],hits=[];
 let total=3;
 const c={window:{},Phaser:{Scene:class{}},Game:{ui:{mgInfo:t=>messages.push(t),mgBtns(){},result:r=>results.push(r)}},Sfx:{tok(){},qin(){},soft(){}},
  Store:{read:()=>({ok:true,found:true,value:total}),set(_key,n){if(rejectWrite)return false;total=n;return true}},Tasks:{hit:id=>hits.push(id)},console};
 vm.createContext(c);vm.runInContext(source+'\nwindow.TaijiScene=TaijiScene;',c);
 const s=new c.window.TaijiScene();s.MOVES={up:{f:1,name:'两手托天',arr:'↑'},right:{f:2,name:'单手上举',arr:'→'}};s.SEQ=['up','right'];s.BEAT=2600;s.WIN=1800;s.i=-1;s.ok=0;s.log=[];s.state='play';
 s.cue={innerHTML:'',replaceChildren(){this.innerHTML=''},querySelector(){return {style:{width:'100%'}}},remove(){}};s.pad={style:{},remove(){}};
 s.scene={isActive:()=>true};
 s.dao={setFrame(){}};s.hero={setFrame(){}};s.glow=()=>{};s.tweens={add(){}};
 s.time={now:0,delayedCall(delay,fn){
  const event={at:s.time.now+delay,fn,remove(dispatchCallback){
   const index=queue.indexOf(event);
   if(index===-1)return;
   queue.splice(index,1);
   if(dispatchCallback)fn();
  }};
  queue.push(event);
  return event;
 }};
 function advance(ms){
  const end=s.time.now+ms;
  let dispatched=0;
  while(queue.length){
   queue.sort((a,b)=>a.at-b.at);
   if(queue[0].at>end)break;
   const event=queue.shift();
   s.time.now=event.at;
   event.fn();
   dispatched++;
  }
  s.time.now=end;
  return dispatched;
 }
 return{s,advance,messages,results,hits,total:()=>total};
}
function button(direction){return{dataset:{d:direction},handlers:{},addEventListener(type,fn){this.handlers[type]=fn},fire(type,props={}){let stopped=false;const e={detail:0,...props,stopPropagation(){stopped=true}};this.handlers[type]?.(e);return stopped}}}
test('定时器列表未初始化时，开始和下一式都能安排首拍',()=>{
 for(const method of ['begin','next']){
  const {s,advance}=setup();
  delete s._timers;
  s[method]();
  assert.equal(advance(499),0);
  assert.equal(advance(1),1);
  assert.equal(s.cur.d,'up');
 }
});
test('退出会清除准备提示和已开始一拍的后续定时器',()=>{
 for(const leaveAfter of [0,500]){
  const {s,advance,messages}=setup();
  s.begin();
  advance(leaveAfter);
  const messageCount=messages.length;
  s.cleanup();
  assert.equal(s._timers.length,0);
  assert.equal(advance(6000),0);
  assert.equal(messages.length,messageCount);
 }
});

test('成功后隐藏旧方向，等待下一式，下一拍正常出现',()=>{const {s,advance}=setup();s.next();advance(500);assert.match(s.cue.innerHTML,/↑/);s.input_('up','pad');assert.equal(s.ok,1);assert.doesNotMatch(s.cue.innerHTML,/↑|两手托天/);assert.match(s.cue.innerHTML,/下一/);advance(2600);assert.match(s.cue.innerHTML,/→|单手上举/)});
test('超时后也明确等待，保留原有判负与节拍',()=>{const {s,advance}=setup();s.next();advance(500+1800);assert.equal(s.ok,0);assert.deepEqual([...s.log],[0]);assert.doesNotMatch(s.cue.innerHTML,/↑|两手托天/);assert.match(s.cue.innerHTML,/下一/);advance(800);assert.match(s.cue.innerHTML,/→|单手上举/)});
test('方向按钮使用指针按下，后续指针 click 不重复计分或穿透',()=>{const {s,advance}=setup(),b=button('up');s.pad={querySelectorAll:()=>[b]};s.bindPad();s.next();advance(500);assert.equal(b.fire('pointerdown',{detail:1}),true);assert.equal(s.ok,1);assert.equal(b.fire('click',{detail:1}),true);assert.equal(s.ok,1);assert.deepEqual([...s.log],[1])});
test('长按跨过下一拍再松开，旧指针 click 不会替新一拍计分',()=>{const {s,advance}=setup(),b=button('up');s.SEQ=['up','up'];s.pad={querySelectorAll:()=>[b]};s.bindPad();s.next();advance(500);b.fire('pointerdown',{detail:1});advance(2600);assert.equal(s.cur.done,false);b.fire('click',{detail:1});assert.equal(s.ok,1);assert.equal(s.cur.done,false);assert.deepEqual([...s.log],[1])});
test('键盘和辅助技术触发的零 detail click 能激活按钮',()=>{const {s,advance}=setup(),b=button('up');s.pad={querySelectorAll:()=>[b]};s.bindPad();s.next();advance(500);assert.equal(b.fire('click',{detail:0}),true);assert.equal(s.ok,1);assert.deepEqual([...s.log],[1])});

test('准备期输入有反馈，且重复按键不触发判定',()=>{const {s,advance,messages}=setup();s.next();s.input_('up','key');assert.match(messages.at(-1),/准备|等待/);advance(500);s.input_('up','key',{repeat:true});assert.equal(s.ok,0);s.input_('up','key',{repeat:false});assert.equal(s.ok,1)});
test('错方向反馈明确显示正确方向且允许当拍重试',()=>{const {s,advance,messages}=setup();s.next();advance(500);s.input_('right','pad');assert.match(messages.at(-1),/↑/);assert.equal(s.cur.done,false);s.input_('up','pad');assert.equal(s.ok,1)});

test('八拍依次收到正确方向时逐拍记分并正常结束',()=>{const {s,advance}=setup();s.MOVES.down={f:3,name:'马步冲拳',arr:'↓'};s.MOVES.left={f:4,name:'合掌收势',arr:'←'};s.SEQ=['up','right','down','left','up','down','right','left'];let finished=false;s.finish=()=>{finished=true;s.state='done'};s.next();for(const d of s.SEQ){advance(500);assert.equal(s.cur.d,d);s.input_(d,'key',{repeat:false});advance(2100)}assert.equal(finished,true);assert.equal(s.ok,8);assert.deepEqual([...s.log],Array(8).fill(1))});

test('下一拍出现时清除上一拍超时提示并告知当前可输入',()=>{const {s,advance,messages}=setup();s.next();advance(2300);assert.match(messages.at(-1),/时间到/);advance(800);assert.match(messages.at(-1),/→/);assert.match(messages.at(-1),/按/)});

test('八段锦累计只写一次，写失败给明确提示并保留五拍的活动规则',()=>{
 for(const rejectWrite of [true,false]){
  const {s,messages,results,hits,total}=setup({rejectWrite});
  s.SEQ=['up','right','down','left','up','down','right','left'];
  s.ok=5;
  s.finish();s.finish();
  assert.equal(results.length,1);
  assert.equal(results[0].ok,true);
  assert.equal(/本轮累计未保存/.test(messages.at(-1)),rejectWrite);
  assert.equal(/本轮累计未保存/.test(results[0].why),rejectWrite);
  assert.equal(total(),rejectWrite?3:4);
  assert.deepEqual(hits,['taiji']);
 }
});
