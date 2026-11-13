// 日期兼容镜像写入失败时，用真实 Dao 和 Tasks 验证地图状态。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../js',name),'utf8');
test('库存内的野采日期在镜像和任务记录写入失败后仍能显示地图完成状态',()=>{
 let date='2026-11-12';const records={inv:{herbs:{},goods:{}}};
 const blocked=new Set(['wild_date','activity_marks','daily']);
 const Store={P:{get:k=>k==='date'?date:null},localDate:()=>date,shanghaiHour:()=>10,
  read(k){return Object.hasOwn(records,k)?{ok:true,found:true,value:structuredClone(records[k])}:{ok:true,found:false}},
  get(k,fallback){const r=this.read(k);return r.found?r.value:fallback},
  set(k,v){if(blocked.has(k))return false;records[k]=structuredClone(v);return true}};
 function load(){const window={},c={window,Store,Game:{ui:{toast(){}},renderBag(){},renderTasks(){}},Sfx:{task(){}},
  fetch:async()=>({json:async()=>({lines:[],groups:[]})})};
  vm.createContext(c);vm.runInContext(source('tasks.js'),c);c.Tasks=window.Tasks;
  vm.runInContext(source('dao.js'),c);c.Dao=window.Dao;return c}
 const first=load();assert.equal(first.Dao.wild().ok,true);
 assert.equal(records.inv.wildDate,'2026-11-12');assert.equal(Object.hasOwn(records,'wild_date'),false);
 assert.equal(Object.hasOwn(records,'activity_marks'),false);
 const reloaded=load(),snapshot=reloaded.Tasks.activitySnapshot();
 assert.equal(snapshot.done.wild,undefined);assert.equal(snapshot.wild,true);
 assert.equal(reloaded.Tasks.hotspotDone('foot',{id:'wild',wild:true},snapshot),true);
 date='2026-11-13';assert.equal(reloaded.Tasks.activitySnapshot().wild,false);
 assert.equal(reloaded.Tasks.hotspotDone('foot',{id:'wild',wild:true}),false);
});
