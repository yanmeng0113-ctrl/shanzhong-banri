// 当日活动标记与每日任务独立：真实成功、北京日期切换与旧档兼容。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function setup(){
 let date='2026-11-12',sounds=0;const data={};
 const Store={P:{get:k=>k==='date'?date:null},localDate:()=>date,
  get:(k,d)=>k in data?structuredClone(data[k]):d,set:(k,v)=>{data[k]=structuredClone(v)}};
 const c={window:{},Store,Math,Sfx:{task(){sounds++}},Game:{ui:{toast(){}},renderTasks(){}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/tasks.js'),'utf8'),c);
 return {Tasks:c.window.Tasks,data,date:d=>date=d,sounds:()=>sounds};
}
test('未抽中活动成功后仍记当天，但不修改每日三件小事或播放任务音',()=>{
 const {Tasks,data,sounds}=setup();data.daily={date:'2026-11-12',ids:['fish','bell','gift'],done:{}};
 assert.equal(Tasks.hit('sweep',{quiet:true}),false);
 assert.equal(Tasks.activityDone('sweep'),true);
 assert.deepEqual(data.daily.done,{});assert.equal(sounds(),0);
});
test('所选活动按原规则记任务，重复完成不重复提醒，换日不沿用旧活动',()=>{
 const {Tasks,data,date,sounds}=setup();data.daily={date:'2026-11-12',ids:['fish','bell','gift'],done:{}};
 assert.equal(Tasks.hit('fish',{quiet:true}),true);assert.equal(Tasks.activityDone('fish'),true);
 assert.equal(Tasks.hit('fish',{quiet:true}),false);assert.equal(sounds(),1);
 date('2026-11-13');assert.equal(Tasks.activityDone('fish'),false);
 assert.equal(data.daily.done.fish,true,'读取新日活动状态不得改写旧任务记录');
});
test('旧档累计不等于今日完成；琴亭映射任一真实琴活动',()=>{
 const {Tasks,data}=setup();data.fishbook={ji:{n:9}};data.sweep_clean=8;data.qin_copied=12;
 assert.equal(Tasks.hotspotDone('court',{id:'pond',game:'fishing'}),false);
 assert.equal(Tasks.hotspotDone('dao',{id:'qin',game:'qin'}),false);
 Tasks.hit('qin_free',{quiet:true});assert.equal(Tasks.hotspotDone('dao',{id:'qin',game:'qin'}),true);
});
test('打开祈愿亭或点烛均不标记送纸，成功送纸后才记录当日活动',()=>{
 let hits=0,config;class CopyScene{constructor(){this.events={once(){}}}}
 const c={document:{getElementById:()=>({classList:{add(){},remove(){}}})},CopyScene,Sfx:{ambient(){},music(){}},Tasks:{hit:id=>{if(id==='qin_free')hits++}},PrayerPanel:{open(c){config=c;return {close(){}}}},Game:{ui:{mgOpen(){},blocked:()=>false}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/qin.js'),'utf8')+'\nthis.Scene=QinScene;',c);const scene=new c.Scene();Object.assign(scene,{add:{image:()=>({setOrigin(){}})},fit(){},scale:{on(){}},cameras:{main:{fadeIn(){}}}});scene.create();assert.equal(hits,0);assert.equal(config.paper,true);assert.equal(config.onCandle,undefined);config.onPaper();assert.equal(hits,1);
});
test('23 条每日任务均映射到现有场景及热点或人物',()=>{
 const {Tasks}=setup(),c={window:{},document:{},MAPS:null};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/maps.js'),'utf8'),c);c.MAPS=c.window.MAPS;
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/minimap.js'),'utf8'),c);
 const routes=c.window.Mini.TASK;assert.equal(Tasks.POOL.length,23);
 for(const task of Tasks.POOL){const route=routes[task.id];assert.ok(route,task.id+' 缺少映射');
  const [id,key]=route,map=c.MAPS[id];assert.ok(map,task.id+' 场景不存在');
  if(!key)continue;if(key.startsWith('npc:'))assert.ok(map.npcs.some(n=>n.id===key.slice(4)),task.id+' 人物不存在');
  else assert.ok(map.hotspots.some(h=>h.id===key),task.id+' 热点不存在');
 }
});
test('旧存档当日求签、今日一句和野采只按日期事实显示',()=>{
 const {Tasks,data,date}=setup();data.qian={date:'2026-11-12'};data.wild_date='2026-11-12';
 assert.equal(Tasks.hotspotDone('dao',{id:'qian',qian:true}),true);
 assert.equal(Tasks.hotspotDone('foot',{id:'wild',wild:true}),true);
 date('2026-11-13');assert.equal(Tasks.hotspotDone('dao',{id:'qian',qian:true}),false);
 assert.equal(Tasks.hotspotDone('foot',{id:'wild',wild:true}),false);
});
