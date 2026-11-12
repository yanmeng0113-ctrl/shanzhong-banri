const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function setup(){
 let date='2026-11-12';const data={};
 const Store={P:{get:k=>k==='date'?date:null},localDate:()=>date,get:(k,d)=>k in data?data[k]:d,set:(k,v)=>{data[k]=structuredClone(v)}};
 const context={window:{},Store,Game:{renderTasks(){}},Sfx:{task(){}},Math};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/tasks.js'),'utf8'),context);
 return {data,Tasks:context.window.Tasks,Sit:context.window.Sit,date:d=>date=d};
}
test('daily fishing and sitting counts increment independently of lifetime data',()=>{
 const {data,Tasks,Sit}=setup();data.sit_total=125;data.fishbook={carp:{n:8}};
 Sit.add(12,'zen');Tasks.trackActivity('fish',1);Tasks.trackActivity('fish',1);
 const s=Tasks.activityToday();assert.equal(s.sitSeconds,12);assert.equal(s.fish,2);assert.equal(data.sit_total,137);assert.equal(data.fishbook.carp.n,8);
});
test('a new Beijing calendar date resets only daily counts',()=>{
 const {data,Tasks,Sit,date}=setup();Sit.add(5,'rain');Tasks.trackActivity('fish',1);date('2026-11-13');
 assert.equal(Tasks.activityToday().sitSeconds,0);assert.equal(Tasks.activityToday().fish,0);assert.equal(data.sit_total,5);
 Sit.add(3,'zen');assert.equal(Tasks.activityToday().sitSeconds,3);
});
