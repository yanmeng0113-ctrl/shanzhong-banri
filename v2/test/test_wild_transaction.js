// 真实野采数据层与场景分支：注入存储失败，无需浏览器。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup(saved){
 const data=saved?structuredClone(saved):{inv:{herbs:{mint:2},goods:{},giftbook:{'master:tea_ju':'2026-11-10'}}},errors={read:new Set(),write:new Set()},hits=[],toasts=[],sounds=[];
 let day='2026-11-12';
 const Store={P:{get:k=>k==='date'?day:null},localDate:()=>day,shanghaiHour:()=>10,
  read(k){if(errors.read.has(k))return {ok:false};return k in data?{ok:true,found:true,value:structuredClone(data[k])}:{ok:true,found:false}},
  get(k,d){const r=this.read(k);return r.ok&&r.found?r.value:d},
  set(k,v){if(errors.write.has(k))return false;data[k]=structuredClone(v);return true}};
 const ctx={window:{},Store,Phaser:{Scene:class{}},Game:{ui:{toast:s=>toasts.push(s)},renderBag(){}},
  Tasks:{hit:id=>hits.push(id)},Sfx:{rustle:()=>sounds.push('rustle')},fetch:async()=>({json:async()=>({lines:[],groups:[]})})};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('v2/js/dao.js','utf8'),ctx);ctx.Dao=ctx.window.Dao;
 vm.runInContext(fs.readFileSync('v2/js/world.js','utf8')+'\nthis.WorldScene=WorldScene;',ctx);
 return {data,errors,hits,toasts,sounds,Dao:ctx.Dao,trigger:()=>new ctx.WorldScene().trigger({wild:true}),date:v=>day=v};
}
test('数据层单次提交野采日期和药材，日期镜像失败后新实例仍防重',()=>{
 const x=setup(),before=structuredClone(x.data);x.errors.write.add('inv');
 assert.equal(x.Dao.wild().ok,false);assert.deepEqual(x.data,before);
 x.errors.write.delete('inv');x.errors.write.add('wild_date');assert.equal(x.Dao.wild().ok,true);
 assert.equal(x.data.inv.wildDate,'2026-11-12');assert.equal(Object.values(x.data.inv.herbs).reduce((a,b)=>a+b,0),3);
 const reloaded=setup(x.data);assert.equal(reloaded.Dao.wildDoneToday(),true);assert.equal(reloaded.Dao.wild().reason,'done');assert.deepEqual(reloaded.data,x.data);
});
test('库存写入失败不得消耗机会、虚报成功或记任务，恢复后可重试',()=>{
 const x=setup(),before=structuredClone(x.data.inv);x.errors.write.add('inv');x.trigger();
 assert.deepEqual(x.data.inv,before);assert.notEqual(x.data.wild_date,'2026-11-12');assert.deepEqual(x.hits,[]);assert.deepEqual(x.sounds,[]);
 assert.ok(!x.toasts.join('').includes('采到'));x.errors.write.delete('inv');x.trigger();
 assert.equal(x.hits.length,1);assert.equal(x.sounds.length,1);assert.equal(Object.values(x.data.inv.herbs).reduce((a,b)=>a+b,0),3);
});
test('旧日期不可读、库存不可读或坏档时不能写入与记任务',()=>{
 for(const mode of ['wild_date','inv','bad']){const x=setup();if(mode==='bad')x.data.inv.herbs=null;else x.errors.read.add(mode);
  const before=structuredClone(x.data);x.trigger();assert.deepEqual(x.data,before);assert.deepEqual(x.hits,[]);assert.deepEqual(x.sounds,[]);assert.ok(!x.toasts.join('').includes('采到'));
 }
});
test('仅日期兼容镜像失败时，刷新后权威库存日期阻止重复采集',()=>{
 const x=setup();x.errors.write.add('wild_date');x.trigger();assert.equal(x.hits.length,1);
 assert.equal(x.Dao.canWild(),false);const saved=structuredClone(x.data.inv);x.trigger();assert.deepEqual(x.data.inv,saved);assert.equal(x.hits.length,1);
 const reloaded=setup(x.data);reloaded.trigger();assert.deepEqual(reloaded.data.inv,saved);assert.deepEqual(reloaded.hits,[]);
 x.date('2026-11-13');assert.equal(x.Dao.canWild(),true);x.trigger();assert.equal(x.hits.length,2);
});
test('旧档当天已采集保持限制；存档其他字段不丢失',()=>{
 const x=setup();x.data.wild_date='2026-11-12';assert.equal(x.Dao.wildDoneToday(),true);x.trigger();assert.deepEqual(x.hits,[]);
 x.date('2026-11-13');x.trigger();assert.equal(x.hits.length,1);assert.equal(x.data.inv.giftbook['master:tea_ju'],'2026-11-10');
});
