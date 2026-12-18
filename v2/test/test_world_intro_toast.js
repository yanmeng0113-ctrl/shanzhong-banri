// 场景介绍只属于触发它的世界场景；使用虚构 DOM、存档与计时器。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
function setup({started=true}={}){
 const entries=new Map(),timers=new Map();let next=0,active=true;
 function element(id){if(id==='fishRule')return null;if(!entries.has(id)){const classes=new Set(['hidden']);entries.set(id,{style:{},innerHTML:'',textContent:'',offsetWidth:1,focus(){},setAttribute(){},classList:{add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v),toggle:(v,on)=>on?classes.add(v):classes.delete(v)}})}return entries.get(id)}
 const data=new Map([['coach_done',1]]),events={};
 const Store={get:(k,d)=>data.has(k)?data.get(k):d,read:k=>data.has(k)?{ok:true,found:true,value:data.get(k)}:{ok:true,found:false},set:(k,v)=>data.set(k,v),recordLogin:()=>1};
 const w={mapId:'foot',M:{name:'山脚'},hero:{},robe:{apply(){}},events:{once:(name,fn)=>{(events[name]??=[]).push(fn)}},scene:{isActive:()=>active}};
 const c={window:{__world:w,__booted:true},document:{getElementById:element},Phaser:{Scene:class{}},MAPS:{foot:{key:'map_foot'}},FISH:[],Store,Mini:{setWorld(){}},Robe:{cur:{},init(){}},Dialog:{open:false},Sfx:{unlock(){},suspend(){}},Look:{choices:[],current:()=>true},Tasks:{state(){}},Dao:{recoverPending(){}},matchMedia:()=>({matches:false}),
  setTimeout:(fn,ms)=>{const id=++next;timers.set(id,{fn,ms});return id},clearTimeout:id=>timers.delete(id)};
 vm.createContext(c);vm.runInContext(source.slice(0,source.indexOf('window.Game=Game;'))+'\nwindow.Game=Game;',c);
 const G=c.window.Game;G.started=started;if(!started)element('login').classList.remove('hidden');G.game={textures:{exists:()=>true},scene:{getScene:()=>({}),sleep:()=>{active=false},run(){},isActive:()=>false,isSleeping:()=>false,stop(){},start(){}}};G.ui.closeResult=()=>{};G.ui.showLogin=()=>{};G.saveLocation=()=>{};G.renderBag=()=>{};element('nick').value='山中客';
 function fire(ms){const found=[...timers].find(([,t])=>t.ms===ms);assert(found,`找不到 ${ms}ms 定时器`);timers.delete(found[0]);found[1].fn()}
 function shutdown(){for(const fn of events.shutdown||[])fn();events.shutdown=[]}
 return{G,w,el:element,fire,shutdown,setActive:v=>{active=v}};
}
test('世界保持可操作且没有新提示时显示首次地点介绍',()=>{const x=setup();x.G.onWorldReady(x.w);x.fire(1600);assert.match(x.el('toast').innerHTML,/岔路口/)});
test('延迟期间进入小游戏不显示旧场景介绍',()=>{const x=setup();x.G.onWorldReady(x.w);x.G.startMinigame('qin');x.fire(1600);assert.doesNotMatch(x.el('toast').innerHTML,/岔路口/)});
test('已经显示的地点介绍在进入小游戏时消失',()=>{const x=setup();x.G.onWorldReady(x.w);x.fire(1600);assert.equal(x.el('toast').classList.contains('on'),true);x.G.startMinigame('qin');assert.equal(x.el('toast').classList.contains('on'),false)});
test('新提示覆盖介绍后进入小游戏不得清掉新提示',()=>{const x=setup();x.G.onWorldReady(x.w);x.fire(1600);x.G.ui.toast('重要新提示');x.G.startMinigame('qin');assert.equal(x.el('toast').innerHTML,'重要新提示');assert.equal(x.el('toast').classList.contains('on'),true)});
test('延迟期间出现新提示不得被地点介绍覆盖',()=>{const x=setup();x.G.onWorldReady(x.w);x.G.ui.toast('重要新提示');x.fire(1600);assert.equal(x.el('toast').innerHTML,'重要新提示')});
test('弹层遮挡期间不出现地点介绍',()=>{const x=setup();x.G.onWorldReady(x.w);x.el('bag').classList.remove('hidden');x.fire(1600);assert.doesNotMatch(x.el('toast').innerHTML,/岔路口/)});
test('场景关闭清除旧介绍，复用场景对象不能投递上一轮介绍',()=>{const x=setup();x.G.onWorldReady(x.w);x.shutdown();x.w.mapId='outer';x.w.M.name='山门外';x.G.onWorldReady(x.w);x.fire(1600);assert.doesNotMatch(x.el('toast').innerHTML,/山门外/);x.fire(1600);assert.match(x.el('toast').innerHTML,/山门外/)});
test('首次登录不额外弹欢迎提示',()=>{const x=setup({started:false});x.G.enter();assert.doesNotMatch(x.el('toast').innerHTML,/欢迎/);x.G.startMinigame('qin');assert.equal(x.el('toast').classList.contains('on'),false)});
test('首次欢迎被重要提示覆盖后进入小游戏不清除新提示',()=>{const x=setup({started:false});x.G.enter();x.G.ui.toast('重要新提示');x.G.startMinigame('qin');assert.equal(x.el('toast').innerHTML,'重要新提示');assert.equal(x.el('toast').classList.contains('on'),true)});
test('首次登录立即退出重进再进小游戏不残留旧欢迎',()=>{const x=setup({started:false});x.G.enter();x.G.exit();x.G.enter();x.G.startMinigame('qin');assert.equal(x.el('toast').classList.contains('on'),false)});
test('退出时不误清已覆盖欢迎的其他提示',()=>{const x=setup({started:false});x.G.enter();x.G.ui.toast('重要新提示');x.G.exit();assert.equal(x.el('toast').innerHTML,'重要新提示');assert.equal(x.el('toast').classList.contains('on'),true)});
