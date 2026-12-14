// 听雨：不限时或未满目标时长起身，应给出中性真实反馈，不用负面失败评价，也不伪造每日任务奖励。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
function titleOf(o){return o.title||(o.ok?'完成了':'还差一点')}
function loadRain(){
 const results=[],hits=[],sit={total:0};
 const c={
  window:{},
  document:{getElementById:()=>({textContent:'',classList:{add(){},remove(){},contains:()=>true},style:{}}),createElement:()=>({style:{},appendChild(){}})},
  Phaser:{Scene:class{},BlendModes:{MULTIPLY:0}},
  Store:{P:new Map(),get:(k,d)=>d,set(){return true},read:()=>({ok:true,found:false})},
  Robe:{RobeTex:class{constructor(){}apply(){}},cur:{}},
  Sfx:{musicOff(){},ambient(){},soft(){},bowl(){},stopAmbient(){},rainStatus:null},
  Breath:{cycle:()=>({e:0})},
  Sit:{
   beginSession(s){s._sitDay={date:'2026-11-20',elapsed:0,saved:0}},
   commitSession(s){const add=Math.floor((s.elapsed||0)-(s.saved||0)+1e-8);if(add>0){sit.total+=add;s.saved+=add}},
   checkMinute(s,id,quiet){if(s.elapsed>=60)c.Tasks.hit(id,{quiet})},
   total(){return sit.total},
   fmt(sec){sec=Math.round(sec);const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return (h?h+' 小时 ':'')+(h||m?m+' 分 ':'')+s+' 秒'},
   clock(sec){sec=Math.max(0,Math.round(sec));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
  },
  Tasks:{hit(id,opt){hits.push({id,opt})}},
  Game:{ui:{mgOpen(){},mgBtns(){},mgInfo(){},onMgBtn:null,toast(){},result(o){results.push({...o})}}},
  console
 };
 vm.createContext(c);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/rain.js'),'utf8')+'\nthis.RainScene=RainScene;',c);
 return {RainScene:c.RainScene,results,hits,sit};
}
function makeScene(extra){
 const {RainScene,results,hits,sit}=loadRain();
 const scene=Object.create(RainScene.prototype);
 Object.assign(scene,{mins:0,state:'sitting',elapsed:0,saved:0,fast:false,time:{delayedCall(){}},soundButtons(b){return b},soundNote(){return ''}},extra);
 return {scene,results,hits,sit};
}
test('不限时听雨 4 秒起身标题不是还差一点，并写出实际时长',()=>{
 const {scene,results,hits}=makeScene({elapsed:4,saved:0,mins:0,target:0});
 scene.end(false);
 assert.equal(results.length,1);
 const o=results[0];
 assert.notEqual(titleOf(o),'还差一点');
 assert.match(titleOf(o),/起身/);
 assert.match(o.why||'',/起身/);
 assert.match(o.why||'',/4 秒/);
 assert.equal(!!o.ok,false);
 assert.equal(!!o.leave,true,'起身结果关闭后应离开听雨');
 assert.equal(hits.some(h=>h.id==='rain'),false);
});
test('不限时听雨不足一分钟起身不把每日任务打勾',()=>{
 const {scene,hits}=makeScene({elapsed:4,saved:0,mins:0,target:0});
 scene.end(false);
 assert.equal(hits.some(h=>h.id==='rain'),false);
});
test('听雨满一分钟后起身保留真实时长且可完成每日任务',()=>{
 const {scene,results,hits}=makeScene({elapsed:60,saved:0,mins:0,target:0});
 scene.end(false);
 assert.equal(results.length,1);
 assert.notEqual(titleOf(results[0]),'还差一点');
 assert.match(results[0].why||'',/1 分 0 秒/);
 assert.equal(!!results[0].ok,true);
 assert.equal(hits.some(h=>h.id==='rain'),true);
});
test('定时听雨到时是中性结束而不是失败评价',()=>{
 const {scene,results}=makeScene({elapsed:300,saved:0,mins:5,target:300});
 scene.end(true);
 assert.notEqual(titleOf(results[0]),'还差一点');
 assert.match(results[0].why||'',/时间到了/);
 assert.match(results[0].why||'',/5 分 0 秒/);
});

test('结果卡尊重听雨自定义标题，关闭后离开活动',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');
 const nodes=new Map();
  const element=id=>{if(!nodes.has(id)){const classes=new Set(['hidden']);nodes.set(id,{textContent:'',innerHTML:'',replaceChildren(){this.innerHTML=''},classList:{add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v)}})}return nodes.get(id)};
 const c={window:{},document:{getElementById:element,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}},Phaser:{Scene:class{}},MAPS:{},FISH:[],Store:{get:(k,d)=>d,set(){},read:()=>({ok:true,found:false})},Mini:{},Robe:{cur:{}},Dialog:{open:false},Sfx:{},Look:{current:()=>true},Tasks:{today:()=>'2026-11-20',dailyView:()=>({verified:true,tasks:[]}),state(){}},Dao:{},matchMedia:()=>({matches:false}),setTimeout:()=>0,clearTimeout(){},console};
 vm.createContext(c);
 vm.runInContext(source.slice(0,source.indexOf('window.Game=Game;'))+'\nwindow.Game=Game;',c);
 const G=c.window.Game;let ended=0;G.mg='rain';G.MG={rain:'Rain'};G.endMinigame=function(){ended++;this.mg=null};G.renderBag=()=>{};G.renderTasks=()=>{};
 G.ui.result({ok:false,title:'起身了',why:'起身了 · 本次 4 秒',got:['累计静坐 4 秒'],taskId:'rain',leave:true});
 assert.equal(element('resTitle').textContent,'起身了');
 assert.equal(element('resWhy').textContent,'起身了 · 本次 4 秒');
 assert.equal(element('result').classList.contains('hidden'),false);
 const leave=G._resultLeave;G.ui.closeResult();if(leave)G.endMinigame();
 assert.equal(element('result').classList.contains('hidden'),true);
 assert.equal(ended,1);
 assert.equal(G.mg,null);
});
