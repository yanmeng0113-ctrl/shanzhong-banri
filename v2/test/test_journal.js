// 札记按北京日期记录真实事件；不从旧版累计数猜测当天内容。
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/tasks.js'),'utf8');
function setup({failWrites=false,seed={},explicitStatus=false}={}){
 let day='2026-11-12',notifications=0,writeFails=failWrites,failActivityReadback=false,failNextActivityRead=false,failJournalReadback=false,failNextJournalRead=false,readCount=0,writeCount=0;const data=structuredClone(seed),events=[],listeners={},blockedReads=new Set();
 const read=k=>{readCount++;if(blockedReads.has(k))return {ok:false};if(k==='daily_activity'&&failNextActivityRead){failNextActivityRead=false;return {ok:false}}if(k==='journal_today'&&failNextJournalRead){failNextJournalRead=false;return {ok:false}}return k in data?{ok:true,found:true,value:structuredClone(data[k])}:{ok:true,found:false}};
 const Store={P:{get:k=>k==='date'?day:null,has:k=>k==='date'},localDate:()=>day,
  read,get:(k,d)=>{const r=read(k);return r.ok&&r.found?r.value:d},
  set:(k,v)=>{writeCount++;if(!writeFails){data[k]=structuredClone(v);if(k==='daily_activity'&&failActivityReadback){failActivityReadback=false;failNextActivityRead=true}if(k==='journal_today'&&failJournalReadback){failJournalReadback=false;failNextJournalRead=true}if(explicitStatus)return true}else if(explicitStatus)return false}};
 const window={dispatchEvent:e=>{events.push(e.type);for(const cb of listeners[e.type]||[])cb(e)},
  addEventListener:(type,cb)=>{(listeners[type]||(listeners[type]=[])).push(cb)}};
 const context={window,Store,Math,Event:class{constructor(type){this.type=type}},
  Sfx:{task(){notifications++}},Game:{ui:{toast(){}},renderTasks(){}}};
 vm.runInNewContext(source,context);
 return {data,window,Tasks:window.Tasks,Journal:window.Journal,CopyBook:window.CopyBook,Sit:window.Sit,events,
  counts:()=>({reads:readCount,writes:writeCount}),day:d=>{day=d},writes:enabled=>{writeFails=!enabled},blockReads:(k,on)=>{if(on)blockedReads.add(k);else blockedReads.delete(k)},failNextActivityReadback:()=>{failActivityReadback=true},failNextJournalReadback:()=>{failJournalReadback=true},reload(){vm.runInNewContext(source,context);return window.Journal}};
}
const plain=x=>JSON.parse(JSON.stringify(x));
test('旧档累计数据不伪造成今天的抄句、茶或撞钟',()=>{
 const {Journal}=setup({seed:{copied:20,qin_copied:8,dan_total:12,bell_total:30}});
 const s=plain(Journal.snapshot());
 assert.equal(s.date,'2026-11-12');assert.deepEqual(s.copies,[]);assert.deepEqual(s.goods,[]);assert.equal(s.bell,0);
});
test('真实记录与已有静坐、钓鱼数据合并，换日只显示新一天',()=>{
 const {Journal,Tasks,day}=setup();Tasks.trackActivity('sitSeconds',13);Tasks.trackActivity('fish',2);
 Journal.recordCopy('观自在菩萨','copy');Journal.recordCopy('道可道','qin');Journal.recordGoods('薄荷茶');Journal.recordBell();Journal.recordBell();
 let s=plain(Journal.snapshot({_sitDay:{date:'2026-11-12',elapsed:4,saved:1}}));
 assert.equal(s.sitSeconds,16);assert.equal(s.fish,2);assert.equal(s.bell,2);
 assert.deepEqual(s.copies,[{text:'观自在菩萨',source:'copy'},{text:'道可道',source:'qin'}]);assert.deepEqual(s.goods,['薄荷茶']);
 day('2026-11-13');s=plain(Journal.snapshot());assert.equal(s.sitSeconds,0);assert.equal(s.fish,0);assert.equal(s.bell,0);assert.deepEqual(s.copies,[]);assert.deepEqual(s.goods,[]);
});
test('条目超过上限时保留最近内容和真实总数',()=>{
 const {Journal}=setup();for(let i=0;i<105;i++){Journal.recordCopy('第'+i+'句','copy');Journal.recordGoods('成品'+i)}
 const s=plain(Journal.snapshot());assert.equal(s.copies.length,100);assert.equal(s.goods.length,100);
 assert.equal(s.copiesTotal,105);assert.equal(s.goodsTotal,105);assert.equal(s.copies[0].text,'第5句');assert.equal(s.goods[0],'成品5');
});
test('只在第三项真实完成后排队；显示前后可查询、重载不重复',()=>{
 const {Tasks,Journal,data,events,reload}=setup();data.daily={date:'2026-11-12',ids:['fish','bell','gift'],done:{}};
 assert.equal(Journal.pending(),false);Tasks.hit('fish',{quiet:true});Tasks.hit('bell',{quiet:true});assert.equal(Journal.pending(),false);
 Tasks.hit('gift',{quiet:true});assert.equal(Journal.pending(),true);assert.equal(events.filter(x=>x==='journal-pending').length,1);
 assert.equal(reload().pending(),true,'未展示前刷新仍应等待');reload().markShown();assert.equal(reload().pending(),false,'已经展示后不应再次弹出');
 Tasks.hit('gift',{quiet:true});assert.equal(Journal.pending(),false);
});
test('跨日丢弃旧待展示卡，新日完成可再次排队',()=>{
 const {Tasks,Journal,data,day}=setup();data.daily={date:'2026-11-12',ids:['fish','bell','gift'],done:{fish:true,bell:true}};
 Tasks.hit('gift',{quiet:true});assert.equal(Journal.pending(),true);day('2026-11-13');assert.equal(Journal.pending(),false);
 data.daily={date:'2026-11-13',ids:['fish','bell','gift'],done:{fish:true,bell:true}};Tasks.hit('gift',{quiet:true});assert.equal(Journal.pending(),true);
});
test('存储失败时本次会话仍能保留记录并防止重复展示',()=>{
 const initial={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{fish:true,bell:true}}};
 const {Tasks,Journal}=setup({failWrites:true,seed:initial});
 Journal.recordGoods('薄荷茶');assert.deepEqual(plain(Journal.snapshot().goods),['薄荷茶']);
 Tasks.hit('gift',{quiet:true});assert.equal(Journal.pending(),true);Journal.markShown();assert.equal(Journal.pending(),false);
 Tasks.hit('gift',{quiet:true});assert.equal(Journal.pending(),false);
});

test('写入失败时今日静坐和鱼仍保留，尚未提交的场次时长只算一次',()=>{
 const {Tasks,Journal,Sit,writes,reload}=setup({failWrites:true});
 Tasks.trackActivity('fish',1);Sit.add(12,'zen');
 const scene={_sitDay:{date:'2026-11-12',elapsed:8,saved:5}};
 let s=plain(Journal.snapshot(scene));assert.equal(s.fish,1);assert.equal(s.sitSeconds,15);
 writes(true);s=plain(Journal.snapshot(scene));assert.equal(s.fish,1);assert.equal(s.sitSeconds,15);
 s=plain(reload().snapshot());assert.equal(s.fish,1);assert.equal(s.sitSeconds,12);
});
test('存储恢复后刷新前同步待展示状态，重载仍有待办且展示后不重复',()=>{
 const initial={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{fish:true,bell:true}}};
 const {Tasks,Journal,window,writes,reload}=setup({failWrites:true,seed:initial});
 Tasks.hit('gift',{quiet:true});assert.equal(Journal.pending(),true);
 writes(true);window.dispatchEvent({type:'pagehide'});
 const next=reload();assert.equal(next.pending(),true);assert.equal(next.markShown(),true);assert.equal(reload().pending(),false);
});
test('失败状态下统计随北京日期隔离，恢复后只持久化当天',()=>{
 const {Tasks,Journal,window,day,writes,reload}=setup({failWrites:true});
 Tasks.trackActivity('fish',2);Tasks.trackActivity('sitSeconds',5);day('2026-11-13');
 assert.equal(Journal.snapshot().fish,0);assert.equal(Journal.snapshot().sitSeconds,0);
 Tasks.trackActivity('fish',1);Tasks.trackActivity('sitSeconds',3);writes(true);window.dispatchEvent({type:'pagehide'});
 const s=plain(reload().snapshot());assert.equal(s.fish,1);assert.equal(s.sitSeconds,3);
});
test('写入成功但读回瞬时失败时，恢复后不会把同一活动增量重复计算',()=>{
 const {Tasks,Journal,failNextActivityReadback}=setup();failNextActivityReadback();Tasks.trackActivity('fish',1);
 assert.equal(Journal.snapshot().fish,1);assert.equal(Journal.snapshot().fish,1);
});
test('写入成功后另一标签更新时，即使读回瞬时失败也不重放本次增量',()=>{
 const {Tasks,Journal,data,failNextActivityReadback}=setup({explicitStatus:true});
 failNextActivityReadback();Tasks.trackActivity('fish',1);
 data.daily_activity={date:'2026-11-12',sitSeconds:0,fish:2};
 assert.equal(Journal.snapshot().fish,2);assert.equal(data.daily_activity.fish,2);
});
test('札记写成功但读回失败后，不覆盖另一标签随后加入的记录',()=>{
 const {Journal,data,failNextJournalReadback}=setup({explicitStatus:true});
 failNextJournalReadback();Journal.recordGoods('薄荷茶');
 data.journal_today.goods.push('菊花茶');data.journal_today.goodsTotal++;
 Journal.recordBell();const s=plain(Journal.snapshot());assert.deepEqual(s.goods,['薄荷茶','菊花茶']);assert.equal(s.bell,1);
});
test('札记写失败后另一标签新增内容，恢复时应合并两边真实记录',()=>{
 const seed={journal_today:{date:'2026-11-12',copies:[],goods:[],bell:0,copiesTotal:0,goodsTotal:0}};
 const {Journal,window,data,writes,reload}=setup({seed,failWrites:true,explicitStatus:true});
 Journal.recordGoods('薄荷茶');
 data.journal_today.goods.push('菊花茶');data.journal_today.goodsTotal++;
 writes(true);window.dispatchEvent({type:'pagehide'});
 const s=plain(reload().snapshot());assert.deepEqual(s.goods,['菊花茶','薄荷茶']);assert.equal(s.goodsTotal,2);
});
test('多项待写操作与其他标签的新增内容合并后仅提交一次',()=>{
 const seed={journal_today:{date:'2026-11-12',copies:[],goods:[],bell:0,copiesTotal:0,goodsTotal:0}};
 const {Journal,window,data,writes,reload}=setup({seed,failWrites:true,explicitStatus:true});
 Journal.recordGoods('薄荷茶');Journal.recordGoods('香囊');Journal.recordCopy('道可道','qin');Journal.recordBell();
 data.journal_today.goods.push('菊花茶');data.journal_today.goodsTotal++;
 writes(true);window.dispatchEvent({type:'pagehide'});window.dispatchEvent({type:'pagehide'});
 const s=plain(reload().snapshot());assert.deepEqual(s.goods,['菊花茶','薄荷茶','香囊']);assert.equal(s.goodsTotal,3);
 assert.deepEqual(s.copies,[{text:'道可道',source:'qin'}]);assert.equal(s.bell,1);
});
test('札记读取失败时绝不覆盖原有记录，恢复后合并待写钟声',()=>{
 const seed={journal_today:{date:'2026-11-12',copies:[],goods:['薄荷茶'],bell:0,copiesTotal:0,goodsTotal:1}};
 const {Journal,data,blockReads}=setup({seed,explicitStatus:true});blockReads('journal_today',true);
 Journal.recordBell();assert.deepEqual(data.journal_today.goods,['薄荷茶']);assert.equal(data.journal_today.bell,0);
 blockReads('journal_today',false);const s=plain(Journal.snapshot());assert.deepEqual(s.goods,['薄荷茶']);assert.equal(s.bell,1);
});
test('当日统计读取失败时绝不覆盖旧统计，恢复后合并新钓鱼',()=>{
 const seed={daily_activity:{date:'2026-11-12',sitSeconds:13,fish:2}};
 const {Tasks,Journal,data,blockReads}=setup({seed,explicitStatus:true});blockReads('daily_activity',true);
 Tasks.trackActivity('fish',1);assert.deepEqual(data.daily_activity,seed.daily_activity);
 blockReads('daily_activity',false);const s=plain(Journal.snapshot());assert.equal(s.sitSeconds,13);assert.equal(s.fish,3);
});
test('每日任务读取失败时不覆盖已完成项，恢复后合并本次任务',()=>{
 const seed={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{fish:true}}};
 const {Tasks,data,blockReads}=setup({seed,explicitStatus:true});Tasks.state();blockReads('daily',true);
 assert.equal(Tasks.hit('bell',{quiet:true}),true);assert.deepEqual(data.daily,seed.daily);
 blockReads('daily',false);const state=plain(Tasks.state());assert.equal(state.done.fish,true);assert.equal(state.done.bell,true);
});
test('活动标记读取失败时不覆盖旧标记，恢复后合并新标记',()=>{
 const seed={activity_marks:{date:'2026-11-12',done:{fish:true}}};
 const {Tasks,data,blockReads}=setup({seed,explicitStatus:true});blockReads('activity_marks',true);
 Tasks.markActivity('bell');assert.deepEqual(data.activity_marks,seed.activity_marks);
 blockReads('activity_marks',false);assert.equal(Tasks.activityDone('fish'),true);assert.equal(Tasks.activityDone('bell'),true);
});
test('札记通知读取失败时不覆盖已展示标记',()=>{
 const seed={journal_notice:{date:'2026-11-12',status:'seen'}};
 const {Journal,data,blockReads}=setup({seed,explicitStatus:true});blockReads('journal_notice',true);
 Journal.enqueue();assert.deepEqual(data.journal_notice,seed.journal_notice);
 blockReads('journal_notice',false);assert.equal(Journal.pending(),false);assert.deepEqual(data.journal_notice,seed.journal_notice);
});
test('累计静坐读取失败时不覆盖旧总数和来源，恢复后合并本次时长',()=>{
 const seed={sit_total:120,sit_by:{zen:120}};
 const {Sit,data,blockReads,window}=setup({seed,explicitStatus:true});blockReads('sit_total',true);blockReads('sit_by',true);
 Sit.add(5,'zen');assert.equal(data.sit_total,120);assert.deepEqual(data.sit_by,{zen:120});
 blockReads('sit_total',false);blockReads('sit_by',false);window.dispatchEvent({type:'pagehide'});
 assert.equal(Sit.total(),125);assert.equal(plain(Sit.by()).zen,125);
});
test('损坏 JSON 不当作缺键覆盖，数据修复后合并本会话操作',()=>{
 const data=new Map([['yq2t_journal_today','{'],['yq2t_daily_activity','{']]);
 const storage={getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
 const c={window:{},URLSearchParams,location:{search:'?dev&days=1&date=2026-11-12'},localStorage:storage,Intl,Date,Math,
  Sfx:{task(){}},Game:{ui:{toast(){}},renderTasks(){}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/store.js'),'utf8'),c);c.Store=c.window.Store;
 vm.runInNewContext(source,c);c.window.Journal.recordBell();c.window.Tasks.trackActivity('fish',1);
 assert.equal(data.get('yq2t_journal_today'),'{');assert.equal(data.get('yq2t_daily_activity'),'{');
 data.set('yq2t_journal_today',JSON.stringify({date:'2026-11-12',copies:[],goods:['薄荷茶'],bell:0,copiesTotal:0,goodsTotal:1}));
 data.set('yq2t_daily_activity',JSON.stringify({date:'2026-11-12',sitSeconds:13,fish:2}));
 const s=plain(c.window.Journal.snapshot());assert.deepEqual(s.goods,['薄荷茶']);assert.equal(s.bell,1);assert.equal(s.sitSeconds,13);assert.equal(s.fish,3);
});
test('写入明确失败时，别的标签恰好写入相同计数也不能丢弃本标签增量',()=>{
 const {Tasks,Journal,window,data,writes,reload}=setup({failWrites:true,explicitStatus:true});
 Tasks.trackActivity('fish',1);data.daily_activity={date:'2026-11-12',sitSeconds:0,fish:1};
 assert.equal(Journal.snapshot().fish,2);writes(true);window.dispatchEvent({type:'pagehide'});
 assert.equal(reload().snapshot().fish,2);
});
test('明确返回写入失败时保留会话数据，恢复后正常落盘',()=>{
 const {Tasks,Journal,window,writes,reload}=setup({failWrites:true,explicitStatus:true});
 Tasks.trackActivity('fish',1);Journal.recordGoods('薄荷茶');assert.equal(Journal.snapshot().fish,1);
 writes(true);window.dispatchEvent({type:'pagehide'});const s=plain(reload().snapshot());assert.equal(s.fish,1);assert.deepEqual(s.goods,['薄荷茶']);
});

test('存储持续失败时三次独立完成仍可达 3/3 且只入队一次',()=>{
 const initial={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{}}};
 const {Tasks,Journal,events}=setup({failWrites:true,seed:initial});
 for(const id of ['fish','bell','gift'])assert.equal(Tasks.hit(id,{quiet:true}),true);
 assert.deepEqual(plain(Tasks.state().done),{fish:true,bell:true,gift:true});
 assert.equal(Journal.pending(),true);assert.equal(events.filter(x=>x==='journal-pending').length,1);
 Journal.markShown();assert.equal(Tasks.hit('gift',{quiet:true}),false);assert.equal(Journal.pending(),false);
});
test('写入失败的会话进度不串到次日',()=>{
 const initial={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{}}};
 const {Tasks,Journal,day}=setup({failWrites:true,seed:initial});Tasks.hit('fish',{quiet:true});
 day('2026-11-13');const next=plain(Tasks.state());assert.equal(next.date,'2026-11-13');assert.deepEqual(next.done,{});assert.equal(Journal.pending(),false);
});
test('存储恢复后合并同日其他来源的已完成项，不覆盖较新的进度',()=>{
 const initial={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{gift:false}}};
 const {Tasks,Journal,data,writes}=setup({failWrites:true,seed:initial});Tasks.hit('fish',{quiet:true});
 data.daily={date:'2026-11-12',ids:['fish','bell','gift'],done:{gift:true}};writes(true);
 assert.equal(Tasks.hit('bell',{quiet:true}),true);
 assert.deepEqual(plain(data.daily.done),{fish:true,gift:true,bell:true});assert.equal(Journal.pending(),true);
});
test('未能读取原任务时只把共同任务的真实进度合并回原列表',()=>{
 const seed={daily:{date:'2026-11-12',ids:['jingshi','bell','gift'],done:{}}};
 const {Tasks,Journal,data,blockReads}=setup({seed,explicitStatus:true});blockReads('daily',true);
 assert.deepEqual(plain(Tasks.state().ids),['jingshi','herb','east']);
 for(const id of ['jingshi','herb','east'])assert.equal(Tasks.hit(id,{quiet:true}),true);
 assert.equal(Journal.pending(),false,'任务列表未经读取确认时不可按临时列表发圆满通知');
 blockReads('daily',false);const s=plain(Tasks.state());
 assert.deepEqual(s.ids,['jingshi','bell','gift']);assert.deepEqual(s.done,{jingshi:true});
 assert.deepEqual(plain(data.daily),s);assert.equal(Journal.pending(),false);
});
test('恢复后原任务确实 3/3 时才排队，旧日 seen 不阻止新日',()=>{
 const seed={daily:{date:'2026-11-12',ids:['jingshi','bell','gift'],done:{bell:true,gift:true}},
  journal_notice:{date:'2026-11-11',status:'seen'}};
 const {Tasks,Journal,events,blockReads}=setup({seed,explicitStatus:true});blockReads('daily',true);
 assert.equal(Tasks.hit('jingshi',{quiet:true}),true);assert.equal(Journal.pending(),false);
 blockReads('daily',false);const s=plain(Tasks.state());assert.deepEqual(s.done,{bell:true,gift:true,jingshi:true});
 assert.equal(Journal.pending(),true);assert.equal(events.filter(x=>x==='journal-pending').length,1);
});
test('原任务未知时完成临时列表以外的活动，恢复后只并入原任务中的活动',()=>{
 const seed={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{}}};
 const {Tasks,Journal,data,blockReads}=setup({seed,explicitStatus:true});blockReads('daily',true);
 assert.equal(Tasks.state().ids.includes('fish'),false);
 Tasks.hit('fish',{quiet:true});Tasks.hit('herb',{quiet:true});
 assert.equal(Journal.pending(),false);blockReads('daily',false);
 const s=plain(Tasks.state());assert.deepEqual(s.ids,['fish','bell','gift']);assert.deepEqual(s.done,{fish:true});
 assert.deepEqual(plain(data.daily),s);assert.equal(Journal.pending(),false);
});
test('临时列表外的真实活动使原任务完成时，恢复后仅排队一次',()=>{
 const seed={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{bell:true,gift:true}}};
 const {Tasks,Journal,events,blockReads}=setup({seed,explicitStatus:true});blockReads('daily',true);
 Tasks.hit('fish',{quiet:true});assert.equal(Journal.pending(),false);blockReads('daily',false);
 assert.deepEqual(plain(Tasks.state().done),{bell:true,gift:true,fish:true});
 assert.equal(Journal.pending(),true);Tasks.state();assert.equal(events.filter(x=>x==='journal-pending').length,1);
});
test('原任务未知期间记录的活动不串到次日任务',()=>{
 const seed={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{}}};
 const {Tasks,Journal,data,blockReads,day}=setup({seed,explicitStatus:true});blockReads('daily',true);
 Tasks.hit('fish',{quiet:true});day('2026-11-13');
 data.daily={date:'2026-11-13',ids:['fish','bell','gift'],done:{}};blockReads('daily',false);
 assert.deepEqual(plain(Tasks.state().done),{});assert.equal(Journal.pending(),false);
});
test('每日任务视图标明临时列表未经确认，恢复后与真实列表同步',()=>{
 const seed={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{bell:true}}};
 const {Tasks,blockReads}=setup({seed,explicitStatus:true});blockReads('daily',true);
 let view=plain(Tasks.dailyView());assert.equal(view.verified,false);
 assert.deepEqual(view.tasks.map(x=>x.id),['jingshi','herb','east']);
 Tasks.hit('fish',{quiet:true});blockReads('daily',false);view=plain(Tasks.dailyView());
 assert.equal(view.verified,true);assert.deepEqual(view.tasks.map(x=>x.id),['fish','bell','gift']);
 assert.deepEqual(view.tasks.map(x=>x.done),[true,true,false]);
});
test('已确认的当日任务在读取暂时失败时仍可信，换日后不沿用旧确认状态',()=>{
 const seed={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{}}};
 const {Tasks,blockReads,day}=setup({seed,explicitStatus:true});
 assert.equal(Tasks.dailyView().verified,true);blockReads('daily',true);
 assert.equal(Tasks.dailyView().verified,true);day('2026-11-13');
 assert.equal(Tasks.dailyView().verified,false);
});
test('只读判断待确认状态不访问存储，并随验证和日期变化',()=>{
 const seed={daily:{date:'2026-11-12',ids:['fish','bell','gift'],done:{}}};
 const {Tasks,blockReads,day,counts}=setup({seed,explicitStatus:true});
 const check=(expected)=>{const before=counts();assert.equal(Tasks.dailyNeedsVerification(),expected);assert.deepEqual(counts(),before)};
 blockReads('daily',true);Tasks.dailyView();check(true);
 blockReads('daily',false);check(true);Tasks.dailyView();check(false);
 day('2026-11-13');check(false);blockReads('daily',true);Tasks.dailyView();check(true);
 day('2026-11-14');check(false);
});

test('真实玩法的完成方法分别记录抄句、丹房成品与每一次钟声',()=>{
 const {Tasks,Journal,CopyBook,data}=setup({explicitStatus:true});
 const noop=()=>{},chain={setOrigin(){return this},setDepth(){return this},setScale(){return this},setVisible(){return this}};
 const Game={ui:{mgInfo:noop,mgBtns:noop,result:noop,toast:noop}};
 const Sfx={chime:noop,bigBell:noop};
 const c={window:{Tasks,Journal,CopyBook},Phaser:{Scene:class{}},Store:{P:new URLSearchParams('date=2026-11-12'),localDate:()=> '2026-11-12',read:k=>k in data?{ok:true,found:true,value:structuredClone(data[k])}:{ok:true,found:false},get:(k,d)=>k in data?data[k]:d,set:(k,v)=>{data[k]=structuredClone(v);return true}},
  Journal,Tasks,Game,Sfx,fetch:async()=>({json:async()=>({lines:[],groups:[]})})};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/dao.js'),'utf8'),c);c.Dao=c.window.Dao;
 for(const name of ['copy','dan','bell'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,`../js/${name}.js`),'utf8')+`\nthis.${name}Class=${{copy:'CopyScene',dan:'DanScene',bell:'BellScene'}[name]};`,c);
 const line=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/copy_lines.json'),'utf8')).lines[0].text;
 c.copyClass.prototype.finish.call({cfg:{count:'copied',task:'copy'},line:{text:line},paper:{classList:{add:noop}},onFinish:noop});
 data.inv={herbs:{mint:2},goods:{}};
 const dan=Object.assign(new c.danClass(),{state:'work',n:5,goal:6,sel:'tea_mint',add:{image:()=>chain},sew:chain,workX:160,workY:190,sx:160,sy:218,
  tweens:{add:noop},fire:{},time:{delayedCall:noop}});
 dan.done();assert.deepEqual(plain(Journal.snapshot().goods),[]);assert.equal(data.inv.herbs.mint,2);
 dan.n=6;dan.done();assert.equal(data.inv.goods.tea_mint,1);
 const bell={SW:[.72,.9],cameras:{main:{shake:noop}},tweens:{killTweensOf:noop,add:noop},bell:{setAngle:noop},
  ram:{},strikes:[],addRipple:noop,add:{text:()=>chain},bx:160,cy:80};
 c.bellClass.prototype.strike.call(bell,.8);c.bellClass.prototype.strike.call(bell,.4);
 const s=plain(Journal.snapshot());assert.deepEqual(s.copies,[{text:line,source:'copy'}]);assert.deepEqual(s.goods,['薄荷茶']);assert.equal(s.bell,2);
});
