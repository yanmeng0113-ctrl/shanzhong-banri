// 药圃事务必须使用真实 Tasks 模块验证日期与持久化，而非模拟 Tasks.hit 成功。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Farm=require('../js/farm.js'),copy=v=>structuredClone(v),source=fs.readFileSync(require.resolve('../js/tasks.js'),'utf8');
function setup(){let day='2026-11-12',failKeys=new Set(),failReads=new Set(),failClear=false,rollAfterMark=false;
 const plot={herb:'mint',date:'2026-11-11',water:false};
 const s={plots:[plot,null,null],inv:{herbs:{mint:1},goods:{}},herb_starter:1,herb_harvest:0,daily:{date:day,ids:['herb','fish','talk_amo'],done:{}},activity_marks:{date:day,done:{}}};
 const read=k=>failReads.has(k)?{ok:false}:Object.hasOwn(s,k)?{ok:true,found:true,value:copy(s[k])}:{ok:true,found:false};
 const write=(k,v)=>{if(failKeys.has(k)||(k==='herb_txn'&&v===null&&failClear))return false;s[k]=copy(v);if(k==='activity_marks'&&rollAfterMark)day='2026-11-13';return true};
 const Store={P:{get:key=>key==='date'?day:null,has:()=>true},localDate:()=>day,read,get:(k,d)=>Object.hasOwn(s,k)?copy(s[k]):d,set:write};
 function init(){const window={},ctx={window,Store,Game:{ui:{toast:()=>{}},renderTasks:()=>{}},Sfx:{task:()=>{}},Event:class{}};vm.runInNewContext(source,ctx);return window.Tasks}
 function transaction(tasks=init()){return Farm.herbTransactions({read,write,herbs:['mint','ju','ai','jyh'],id:()=> 'tx-task',today:()=>day,onHarvest:(herb,date)=>tasks.hitForDate('herb',date)})}
 return {s,plot,transaction,tasks:init,fail(keys){failKeys=new Set(keys)},failRead(keys){failReads=new Set(keys)},clearFailure(v){failClear=v},nextDay(){day='2026-11-13'},rollAtMark(){rollAfterMark=true}};
}
test('真实 Tasks 当日写入失败应保留药圃事务，恢复后仍保存任务',()=>{const x=setup();x.fail(['activity_marks','daily']);const result=x.transaction().harvest(0,x.plot);
 assert.equal(result.ok,false);assert.ok(x.s.herb_txn);x.fail([]);assert.equal(x.transaction().recover().ok,true);assert.equal(x.s.activity_marks.done.herb,true);assert.equal(x.s.daily.done.herb,true);assert.equal(x.s.inv.herbs.mint,3)});
test('真实 Tasks 隔日恢复旧收获不得将任务记到新日',()=>{const x=setup();x.clearFailure(true);assert.equal(x.transaction().harvest(0,x.plot).ok,false);assert.ok(x.s.herb_txn);x.clearFailure(false);x.nextDay();
 x.s.activity_marks={date:'2026-11-13',done:{bell:true}};x.s.daily={date:'2026-11-13',ids:['herb','bell','talk_amo'],done:{bell:true}};const before=copy({marks:x.s.activity_marks,daily:x.s.daily});
 assert.equal(x.transaction().recover().ok,true);assert.deepEqual(x.s.activity_marks,before.marks);assert.deepEqual(x.s.daily,before.daily);assert.equal(x.s.inv.herbs.mint,3)});

for(const kind of ['read','write'])for(const key of ['activity_marks','daily'])test(`真实 Tasks ${key} 单独${kind}失败后可恢复`,()=>{const x=setup();if(kind==='read')x.failRead([key]);else x.fail([key]);
 assert.equal(x.transaction().harvest(0,x.plot).ok,false);assert.ok(x.s.herb_txn);x.fail([]);x.failRead([]);
 assert.equal(x.transaction().recover().ok,true);assert.equal(x.transaction().recover().ok,true);assert.equal(x.s.inv.herbs.mint,3);assert.equal(x.s.herb_harvest,1);assert.equal(x.s.activity_marks.done.herb,true);assert.equal(x.s.daily.done.herb,true)});

test('草药不在今日三项时仅记录活动，重复恢复不虚构任务',()=>{const x=setup();x.s.daily.ids=['fish','bell','talk_amo'];x.clearFailure(true);
 assert.equal(x.transaction().harvest(0,x.plot).ok,false);assert.equal(x.s.activity_marks.done.herb,true);assert.equal(x.s.daily.done.herb,undefined);
 x.clearFailure(false);assert.equal(x.transaction().recover().ok,true);assert.equal(x.transaction().recover().ok,true);assert.equal(x.s.daily.done.herb,undefined);assert.equal(x.s.inv.herbs.mint,3)});

test('北京换日发生在活动写入后时不覆盖新一日任务',()=>{const x=setup();x.rollAtMark();assert.equal(x.transaction().harvest(0,x.plot).ok,true);
 assert.equal(x.s.activity_marks.date,'2026-11-12');assert.equal(x.s.daily.date,'2026-11-12');assert.equal(x.s.daily.done.herb,undefined);assert.equal(x.s.inv.herbs.mint,3)});

test('恢复事务时保留读取失败期间其他活动的待确认进度',()=>{const x=setup(),tasks=x.tasks();x.failRead(['daily']);tasks.hit('fish',{quiet:true});assert.equal(tasks.dailyNeedsVerification(),true);
 x.failRead([]);assert.equal(x.transaction(tasks).harvest(0,x.plot).ok,true);assert.equal(x.s.daily.done.fish,true);assert.equal(x.s.daily.done.herb,true);assert.equal(tasks.dailyNeedsVerification(),false)});
