const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/taiji.js'),'utf8');
function setup(){
 const messages=[],queue=[],c={window:{},Phaser:{Scene:class{}},Game:{ui:{mgInfo:t=>messages.push(t),mgBtns(){},result(){}}},Sfx:{tok(){},qin(){},soft(){}},Store:{get:()=>0,set(){}},Tasks:{hit(){}},console};
 vm.createContext(c);vm.runInContext(source+'\nwindow.TaijiScene=TaijiScene;',c);
 const s=new c.window.TaijiScene();s.MOVES={up:{f:1,name:'两手托天',arr:'↑'},right:{f:2,name:'单手上举',arr:'→'}};s.SEQ=['up','right'];s.BEAT=2600;s.WIN=1800;s.i=-1;s.ok=0;s.log=[];s.state='play';
 s.cue={innerHTML:'',querySelector(){return {style:{width:'100%'}}}};s.dao={setFrame(){}};s.hero={setFrame(){}};s.glow=()=>{};s.tweens={add(){}};
 s.time={now:0,delayedCall(delay,fn){queue.push({at:s.time.now+delay,fn})}};
 function advance(ms){const end=s.time.now+ms;while(true){queue.sort((a,b)=>a.at-b.at);if(!queue.length||queue[0].at>end)break;const e=queue.shift();s.time.now=e.at;e.fn()}s.time.now=end}
 return{s,advance,messages};
}
function button(direction){return{dataset:{d:direction},handlers:{},addEventListener(type,fn){this.handlers[type]=fn},fire(type,props={}){let stopped=false;const e={detail:0,...props,stopPropagation(){stopped=true}};this.handlers[type]?.(e);return stopped}}}
test('成功后隐藏旧方向，等待下一式，下一拍正常出现',()=>{const {s,advance}=setup();s.next();advance(500);assert.match(s.cue.innerHTML,/↑/);s.input_('up','pad');assert.equal(s.ok,1);assert.doesNotMatch(s.cue.innerHTML,/↑|两手托天/);assert.match(s.cue.innerHTML,/下一/);advance(2600);assert.match(s.cue.innerHTML,/→|单手上举/)});
test('超时后也明确等待，保留原有判负与节拍',()=>{const {s,advance}=setup();s.next();advance(500+1800);assert.equal(s.ok,0);assert.deepEqual([...s.log],[0]);assert.doesNotMatch(s.cue.innerHTML,/↑|两手托天/);assert.match(s.cue.innerHTML,/下一/);advance(800);assert.match(s.cue.innerHTML,/→|单手上举/)});
test('方向按钮使用指针按下，后续指针 click 不重复计分或穿透',()=>{const {s,advance}=setup(),b=button('up');s.pad={querySelectorAll:()=>[b]};s.bindPad();s.next();advance(500);assert.equal(b.fire('pointerdown',{detail:1}),true);assert.equal(s.ok,1);assert.equal(b.fire('click',{detail:1}),true);assert.equal(s.ok,1);assert.deepEqual([...s.log],[1])});
test('长按跨过下一拍再松开，旧指针 click 不会替新一拍计分',()=>{const {s,advance}=setup(),b=button('up');s.SEQ=['up','up'];s.pad={querySelectorAll:()=>[b]};s.bindPad();s.next();advance(500);b.fire('pointerdown',{detail:1});advance(2600);assert.equal(s.cur.done,false);b.fire('click',{detail:1});assert.equal(s.ok,1);assert.equal(s.cur.done,false);assert.deepEqual([...s.log],[1])});
test('键盘和辅助技术触发的零 detail click 能激活按钮',()=>{const {s,advance}=setup(),b=button('up');s.pad={querySelectorAll:()=>[b]};s.bindPad();s.next();advance(500);assert.equal(b.fire('click',{detail:0}),true);assert.equal(s.ok,1);assert.deepEqual([...s.log],[1])});
