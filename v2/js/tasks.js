// 每日小事：按本地日期生成 3 条（同一天固定），进度存本地；?date=YYYY-MM-DD 仅用于测试。
(function(){
const POOL=[
 {id:'fish',name:'在池塘钓到一条鱼',game:1},
 {id:'bell',name:'去钟亭撞一次钟',game:1},
 {id:'copy',name:'在抄经堂抄一句经文',game:1},
 {id:'sweep',name:'把银杏树下的落叶扫干净',game:1},
 {id:'muyu',name:'入殿轻敲木鱼 10 次',game:1},
 {id:'zen',name:'在禅堂静坐满一分钟',game:1},
 {id:'rain',name:'去竹林听雨，静坐满一分钟',game:1},
 {id:'taiji',name:'在青崖小观跟道长晨练一套',game:1},
 {id:'herb',name:'在药圃种下或收获一次草药',game:1},
 {id:'dan',name:'在丹房煮一包茶或缝一只香囊',game:1},
 {id:'star',name:'上观星台看看（夜里可以连星宿）',game:1},
 {id:'qin',name:'在祈愿亭抄一句《道德经》',game:1},
 {id:'jingshi',name:'去道观静室打坐满一分钟',game:1},
 {id:'qin_free',name:'在祈愿亭为一人送一张纸',game:1},
 {id:'talk_zhiliao',name:'和小和尚知了聊聊天'},
 {id:'talk_amo',name:'去池边看看猫阿墨'},
 {id:'talk_master',name:'向松云师父问声好'},
 {id:'east',name:'穿过月洞门去东院走走'},
 {id:'dao',name:'下山走右路，去青崖小观看看'},
 {id:'talk_daozhang',name:'和明溪道长聊几句'},
 {id:'qian',name:'在道观香炉前取今日一句'},
 {id:'wild',name:'在山脚路边采一把草药'},
 {id:'gift',name:'把亲手做的茶或香囊送给寺里的朋友'},
];
function today(){return Store.P.get('date')||Store.localDate()}
function rng(seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function pick(date){const r=rng('yunqi-'+date);const g=POOL.filter(t=>t.game),o=POOL.filter(t=>!t.game);
 const sh=a=>a.map(x=>[r(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);return [...sh(g).slice(0,2),sh(o)[0]].map(t=>t.id)}
// 札记与每日小事、累计图鉴分开记录；老存档没有的当日内容不推测。
// Store.set 可能因权限或空间失败：未持久化的数据留在本次会话，防止重复展示。
let journalVolatile=null,noticeVolatile=null,dailyVolatile=null,activityVolatile=null,journalCached=null,activityCached=null,dailyCached=null,marksCached=null,marksVolatile=null;
let sitTotalPending=0,sitByPending={},sitTotalCached=0,sitByCached={},dailyUnverifiedDate=null,dailyUnknownHits=null;
// 区分不可读取与键不存在；异常时不能用空默认值覆盖未知的旧存档。
function safeRead(key,fallback){if(typeof Store.read==='function'){const r=Store.read(key);return r.ok?{ok:true,value:r.found?r.value:fallback}:{ok:false,value:fallback}}
 return {ok:true,value:Store.get(key,fallback)}}
function validStoredDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00.000Z');return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===s}
// 只读估算今天还可能做的方子，不领取、不收获，也不在这里恢复跨键事务。
// 已种但未过北京时间零点的地块明天才可用。私人田沿用实际入口解锁条件。
function recipesToday(dao,inv,date,goods){
 const starter=safeRead('herb_starter',0),wild=safeRead('wild_date','');
 if(!starter.ok||![0,1,false,true].includes(starter.value)||!wild.ok)return null;
 const dates=[wild.value,'wildDate' in inv?inv.wildDate:''];
 if(dates.some(d=>d!==''&&(!validStoredDate(d)||d>date)))return null;
 for(const key of ['herb_txn','field_harvest_txn']){
  const r=safeRead(key,null);if(!r.ok||r.value!==null)return null;
 }
 const herbs={...inv.herbs};
 if(!starter.value)for(const id of Object.keys(dao.HERBS))herbs[id]=(herbs[id]||0)+1;
 for(const [key,size] of [['plots',3],['field_plots',6]]){
  const r=safeRead(key,Array(size).fill(null));
  if(!r.ok||!Array.isArray(r.value)||r.value.length!==size)return null;
  for(const p of r.value){
   if(p===null)continue;
   if(!p||typeof p.herb!=='string'||!Object.prototype.hasOwnProperty.call(dao.HERBS,p.herb)||
      !validStoredDate(p.date)||p.date>date||typeof p.water!=='boolean')return null;
   if(p.date===date)continue;
   if(key==='field_plots'){
    if(typeof window.Field?.canEnter!=='function')return null;
    if(!window.Field.canEnter())continue;
   }
   herbs[p.herb]=(herbs[p.herb]||0)+2;
  }
 }
 // 今天还可野采时，最多能补齐某一种药材的一份。采完按实际入库品种重新判断。
 const extra=dates.includes(date)?0:1;
 return goods.filter(g=>Object.entries(dao.GOODS[g].need).reduce((sum,[k,n])=>sum+Math.max(0,n-(herbs[k]||0)),0)<=extra);
}
function replaceWithChat(v,task){
 const choices=POOL.filter(t=>t.id.startsWith('talk_')&&!v.ids.includes(t.id));if(!choices.length)return v;
 const id=choices[Math.floor(rng(task+'-replacement-'+v.date)()*choices.length)].id,done={...v.done};delete done[id];
 return {...v,ids:v.ids.map(x=>x===task?id:x),done};
}
function availableDaily(v){
 const gift=v.ids.includes('gift')&&!v.done.gift,dan=v.ids.includes('dan')&&!v.done.dan;
 if(!gift&&!dan)return v;
 const dao=window.Dao,obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 if(!dao||!obj(dao.GIFT_NPC)||!obj(dao.GOODS)||!obj(dao.HERBS))return v;
 if(!obj(v.done)||Object.values(v.done).some(done=>typeof done!=='boolean')||v.ids.length!==3||new Set(v.ids).size!==3||v.ids.some(id=>typeof id!=='string'))return v;
 const ir=safeRead('inv',{herbs:{},goods:{}}),inv=ir.value;
 if(!ir.ok||!obj(inv)||!obj(inv.herbs)||!obj(inv.goods)||('giftbook' in inv&&!obj(inv.giftbook)))return v;
 if([...Object.values(inv.herbs),...Object.values(inv.goods)].some(n=>!Number.isSafeInteger(n)||n<0))return v;
 // 扣完最后一份材料与任务补记之间，先让真实的制作或赠礼事件结算。
 if('pendingEvents' in inv&&(!Array.isArray(inv.pendingEvents)||inv.pendingEvents.length))return v;
 const friends=Object.keys(dao.GIFT_NPC),goods=Object.keys(dao.GOODS);
 if(!friends.length||!goods.length)return v;
 let needed=[];
 if(gift){
  const br=safeRead('giftbook',{});if(!br.ok||!obj(br.value))return v;
  const book={...br.value,...(inv.giftbook||{})};
  needed=goods.filter(g=>friends.some(n=>!book[n+':'+g]));
  // 已摆进小屋的成品可以取回，因此这里看总库存。真正送出时仍须通过小屋预留校验。
  if(!needed.length)v=replaceWithChat(v,'gift');
  else if(needed.some(g=>inv.goods[g]>0))needed=[];
 }
 if(!dan&&!needed.length)return v;
 const recipes=recipesToday(dao,inv,v.date,goods);if(!recipes)return v;
 if(needed.length&&!needed.some(g=>recipes.includes(g)))v=replaceWithChat(v,'gift');
 if(dan&&!recipes.length)v=replaceWithChat(v,'dan');
 return v;
}
function repairStoredDaily(v){
 if(availableDaily(v)===v){dailyCached=v;return v}
 // 写前再次采用最新任务和进度；另一标签已完成、已迁移或已换日时不覆盖旧快照。
 const latest=safeRead('daily',null);
 if(!latest.ok||today()!==v.date||!validDaily(latest.value,v.date)){dailyCached=v;return v}
 v=latest.value;const next=availableDaily(v);if(next===v){dailyCached=v;return v}
 // 复核药材和地块也需要多次读取。若期间进度又变动，本次只接收最新任务。
 const check=safeRead('daily',null);
 if(!check.ok||today()!==v.date||!validDaily(check.value,v.date)){dailyCached=v;return v}
 if(JSON.stringify(check.value)!==JSON.stringify(v)){dailyCached=check.value;return check.value}
 // 旧任务迁移成功落盘后才展示新列表，避免失败时新任务增量被旧 ids 合并丢失。
 const written=Store.set('daily',next),saved=written===undefined?safeRead('daily',null):null;
 if(written===true||(written===undefined&&saved.ok&&JSON.stringify(saved.value)===JSON.stringify(next))){dailyCached=next;return next}
 dailyCached=v;return v;
}
function validDaily(v,date){return v&&v.date===date&&Array.isArray(v.ids)&&v.done&&typeof v.done==='object'}
function mergeDaily(stored,pending){const done={...stored.done};for(const key of stored.ids)if(pending.done[key]===true)done[key]=true;return {...stored,done}}
function dailyComplete(v){return v.ids.length===3&&v.ids.every(id=>v.done[id]===true)}
function writeDaily(v){dailyVolatile=v;const r=safeRead('daily',null);if(!r.ok||today()!==v.date)return v;
 const stored=validDaily(r.value,v.date)?r.value:null,wasComplete=stored&&dailyComplete(stored);
 const recovering=dailyUnverifiedDate===v.date,pending=recovering&&dailyUnknownHits&&dailyUnknownHits.date===v.date?
  {...v,done:{...v.done,...dailyUnknownHits.done}}:v;
 const next=stored?mergeDaily(stored,pending):recovering?mergeDaily(v,pending):v;
 if(recovering){dailyUnverifiedDate=null;dailyUnknownHits=null}
 const written=Store.set('daily',next),saved=Store.get('daily',null);
 if(written===true||(written!==false&&JSON.stringify(saved)===JSON.stringify(next))){dailyVolatile=null;dailyCached=next}else dailyVolatile=next;
 if(recovering&&!wasComplete&&dailyComplete(next))Journal.enqueue();return next}
function journalBase(){const date=today(),r=safeRead('journal_today',null),v=r.ok?r.value:(journalCached&&journalCached.date===date?journalCached:null);
 const blank={date,copies:[],goods:[],bell:0,copiesTotal:0,goodsTotal:0};
 const bad=v=>!v||typeof v!=='object'||Array.isArray(v)||!validStoredDate(v.date)||v.date>date||
  ('eventIds' in v&&(!Array.isArray(v.eventIds)||v.eventIds.some(x=>typeof x!=='string')))||
  ('goods' in v&&(!Array.isArray(v.goods)||v.goods.some(x=>typeof x!=='string')))||
  ('copies' in v&&(!Array.isArray(v.copies)||v.copies.some(x=>!x||typeof x.text!=='string'||!['copy','qin'].includes(x.source))))||
  ['bell','copiesTotal','goodsTotal'].some(k=>k in v&&(!Number.isFinite(v[k])||v[k]<0));
 if(r.ok&&v!==null&&bad(v))return {ok:false,value:journalCached&&journalCached.date===date?journalCached:blank};
 if(!v||v.date!==date){if(r.ok)journalCached=blank;return {ok:r.ok,value:blank}}
 const value={date,copies:Array.isArray(v.copies)?v.copies.filter(x=>x&&typeof x.text==='string'&&['copy','qin'].includes(x.source)).map(x=>({text:x.text,source:x.source})).slice(-100):[],
  goods:Array.isArray(v.goods)?v.goods.filter(x=>typeof x==='string').slice(-100):[],bell:Number.isFinite(v.bell)?Math.max(0,v.bell):0,
  copiesTotal:Number.isFinite(v.copiesTotal)?Math.max(0,v.copiesTotal):0,goodsTotal:Number.isFinite(v.goodsTotal)?Math.max(0,v.goodsTotal):0};
 if('eventIds' in v)value.eventIds=v.eventIds;
 if(r.ok)journalCached=value;return {ok:r.ok,value}}
function journalRead(base){const v=base||journalBase().value,p=journalVolatile;if(!p||p.date!==v.date)return v;
 return {...v,copies:[...v.copies,...p.copies].slice(-100),goods:[...v.goods,...p.goods].slice(-100),
  bell:v.bell+p.bell,copiesTotal:v.copiesTotal+p.copiesTotal,goodsTotal:v.goodsTotal+p.goodsTotal}}
function journalFlush(){if(!journalVolatile)return;if(journalVolatile.date!==today()){journalVolatile=null;return}
 // 未写入的真实操作合并到最新存档，不能用失败前的完整快照覆盖其他标签的内容。
 const base=journalBase();if(!base.ok)return;const v=journalRead(base.value),written=Store.set('journal_today',v),saved=Store.get('journal_today',null);
 if(written===true||(written!==false&&JSON.stringify(saved)===JSON.stringify(v))){journalVolatile=null;journalCached=v}}
function journalAppend(kind,value){const date=today();if(!journalVolatile||journalVolatile.date!==date)
 journalVolatile={date,copies:[],goods:[],bell:0,copiesTotal:0,goodsTotal:0};
 if(kind==='copy'){journalVolatile.copies.push(value);journalVolatile.copies=journalVolatile.copies.slice(-100);journalVolatile.copiesTotal++}
 else if(kind==='goods'){journalVolatile.goods.push(value);journalVolatile.goods=journalVolatile.goods.slice(-100);journalVolatile.goodsTotal++}
 else journalVolatile.bell++;journalFlush()}
function noticeRead(){const date=today(),r=safeRead('journal_notice',null),saved=r.value;
 // 已由其他页面展示的同日札记，不应被本会话旧待办覆盖。
 if(r.ok&&saved&&saved.date===date&&saved.status==='seen'){noticeVolatile=null;return saved}
 const v=noticeVolatile&&noticeVolatile.date===date?noticeVolatile:saved;
 return v&&v.date===date&&(v.status==='pending'||v.status==='seen')?v:{date,status:null}}
function noticeWrite(v){noticeVolatile=v;const r=safeRead('journal_notice',null);if(!r.ok)return;
 if(r.value&&r.value.date===v.date&&r.value.status==='seen'){noticeVolatile=null;return}
 const written=Store.set('journal_notice',v),saved=Store.get('journal_notice',null);
 if(written===true||(written!==false&&JSON.stringify(saved)===JSON.stringify(v)))noticeVolatile=null}
const Journal={
 recordCopy(text,source){if(typeof text!=='string'||!text||!['copy','qin'].includes(source))return;
  journalAppend('copy',{text,source})},
 recordGoods(name){if(typeof name!=='string'||!name)return;journalAppend('goods',name)},
 // 成品和去重 ID 同键保存；清理失败重放时不会再次增加。
 recordGoodsEvent(name,id,date){if(typeof name!=='string'||!name||typeof id!=='string'||!id||typeof date!=='string')return false;
  if(date<today())return true;if(date!==today())return false;
  journalFlush();if(journalVolatile)return false;
  const raw=safeRead('journal_today',null),base=journalBase(),ir=safeRead('inv',null);
  if(!raw.ok||(raw.value!==null&&(!raw.value||typeof raw.value!=='object'||Array.isArray(raw.value)||typeof raw.value.date!=='string'||raw.value.date>date))||!base.ok||!ir.ok||!ir.value||!Array.isArray(ir.value.pendingEvents))return false;
  const v=base.value;if(v.date!==date||today()!==date)return date<today();const ids=v.eventIds===undefined?[]:v.eventIds;if(!Array.isArray(ids)||ids.some(x=>typeof x!=='string'))return false;
  if(ids.includes(id))return true;
  const active=new Set(ir.value.pendingEvents.map(e=>e&&e.id));v.eventIds=ids.filter(x=>active.has(x));v.eventIds.push(id);
  v.goods=[...v.goods,name].slice(-100);v.goodsTotal++;if(Store.set('journal_today',v)!==true)return false;
  const check=safeRead('journal_today',null);return !!(check.ok&&check.value&&Array.isArray(check.value.eventIds)&&check.value.eventIds.includes(id))},
 ensureNotice(date){if(date<today())return true;if(date!==today())return false;
  const r=safeRead('journal_notice',null),v=r.value;if(!r.ok)return false;
  if(v!==null&&(!v||typeof v!=='object'||Array.isArray(v)||!validStoredDate(v.date)||!['pending','seen'].includes(v.status)))return false;
  if(v&&v.date>date)return false;if(v&&v.date===date)return true;if(today()!==date)return date<today();
  if(Store.set('journal_notice',{date,status:'pending'})!==true)return false;
  const check=safeRead('journal_notice',null);if(!check.ok||!check.value||check.value.date!==date||!['pending','seen'].includes(check.value.status))return false;
  if(typeof window.dispatchEvent==='function'&&typeof Event==='function')window.dispatchEvent(new Event('journal-pending'));return true},
 recordBell(){journalAppend('bell')},
 snapshot(scene){journalFlush();const v=journalRead(),a=T.activityToday(),pending=window.Sit?window.Sit.sessionPendingToday(scene):0;
  return {...v,sitSeconds:a.sitSeconds+pending,fish:a.fish}},
 enqueue(){const v=noticeRead();if(v.status)return false;noticeWrite({date:v.date,status:'pending'});
  if(typeof window.dispatchEvent==='function'&&typeof Event==='function')window.dispatchEvent(new Event('journal-pending'));return true},
 pending(){return noticeRead().status==='pending'},
 markShown(){const v=noticeRead();if(v.status!=='pending')return false;noticeWrite({date:v.date,status:'seen'});return true}
};
window.Journal=Journal;
// 两处抄经共用一个读取入口，仍分别保存旧键，不能把未知旧档当成 0 覆盖。
// 累计与今日札记是独立存档；失败增量只留本会话，不假称跨键原子提交。
const copyCounts={copy:{key:'copied',cached:0,pending:0,attempted:null},qin:{key:'qin_copied',cached:0,pending:0,attempted:null}};
function copyCount(source){const s=copyCounts[source],r=safeRead(s.key,0),valid=r.ok&&Number.isSafeInteger(r.value)&&r.value>=0;
 if(valid){s.cached=r.value;
  // 仅旧适配器没有返回写入状态时，下一次成功读取才可确认先前结果。
  if(s.attempted&&s.attempted.value===r.value){s.pending-=s.attempted.delta;s.attempted=null}
  if(s.pending&&Number.isSafeInteger(s.cached+s.pending)){
   const n=s.cached+s.pending,written=Store.set(s.key,n);s.attempted=written===undefined?{value:n,delta:s.pending}:null;
   const saved=written===undefined?safeRead(s.key,null):null;
   if(written===true||(written===undefined&&saved.ok&&saved.value===n)){s.cached=n;s.pending=0;s.attempted=null}
  }}
 return {value:s.cached+s.pending,verified:!!valid,pending:s.pending>0}}
window.CopyBook={
 snapshot(){const a=copyCount('copy'),b=copyCount('qin');journalFlush();const j=journalRead();
  return {total:a.value+b.value,today:Math.max(j.copiesTotal,j.copies.length),totalBySource:{copy:a.value,qin:b.value},verified:a.verified&&b.verified,pending:a.pending||b.pending||!!(journalVolatile&&journalVolatile.date===today()&&journalVolatile.copiesTotal)}},
 record(text,source){if(typeof text!=='string'||!text||!Object.prototype.hasOwnProperty.call(copyCounts,source))return this.snapshot();
  copyCount(source);copyCounts[source].pending++;Journal.recordCopy(text,source);return this.snapshot()}
};
const T={POOL,today,
 // 活动记录与每日抽中的三项分开：只在真实达成时记录，不能从累计数反推当天。
 activityMarks(){const d=today(),r=safeRead('activity_marks',null),stored=r.ok?r.value:marksCached;
  if(marksVolatile&&marksVolatile.date!==d)marksVolatile=null;
  const base=stored&&stored.date===d&&stored.done&&typeof stored.done==='object'?{date:d,done:{...stored.done}}:{date:d,done:{}};
  if(r.ok)marksCached=base;const v=marksVolatile?{date:d,done:{...base.done,...marksVolatile.done}}:base;
  if(r.ok&&marksVolatile){const written=Store.set('activity_marks',v),saved=Store.get('activity_marks',null);
   if(written===true||(written!==false&&JSON.stringify(saved)===JSON.stringify(v))){marksVolatile=null;marksCached=v}}
  return v},
 activityDone(id){return !!T.activityMarks().done[id]},
 markActivity(id){if(!POOL.some(p=>p.id===id))return;const v=T.activityMarks();if(v.done[id])return;
  if(!marksVolatile||marksVolatile.date!==v.date)marksVolatile={date:v.date,done:{}};marksVolatile.done[id]=true;T.activityMarks()},
 activitySnapshot(){const q=Store.get('qian',null);return {done:T.activityMarks().done,slip:typeof Slips!=='undefined'&&!!Slips.todaySlip(),qian:!!(q&&q.date===today()),wild:typeof Dao!=='undefined'&&typeof Dao.wildDoneToday==='function'?Dao.wildDoneToday():Store.get('wild_date','')===today()}},
 hotspotDone(map,h,snapshot){
  if(!h)return false;
  const s=snapshot||T.activitySnapshot();
  // 这三项已有按日期保存的事实，可让旧存档当天状态正确显示。
  if(h.slips)return s.slip;
  if(h.qian)return s.qian||!!s.done.qian;
  if(h.wild)return s.wild||!!s.done.wild;
  const ids=map==='court'&&h.id==='pond'?['fish']:map==='dao'&&h.id==='qin'?['qin','qin_free']:
   h.game?[h.game]:[];
  return ids.some(id=>!!s.done[id]);
 },
 activityToday(){const d=today(),read=safeRead('daily_activity',null),stored=read.ok?read.value:(activityCached&&activityCached.date===d?activityCached:null);
  if(activityVolatile&&activityVolatile.date!==d)activityVolatile=null;
  const v=stored&&stored.date===d?{date:d,sitSeconds:Number(stored.sitSeconds)||0,fish:Number(stored.fish)||0}:{date:d,sitSeconds:0,fish:0};
  if(read.ok)activityCached={...v};
  // 写入成功但首次读回失败时，后续识别同一结果，不能再次叠加。
  if(read.ok&&activityVolatile&&activityVolatile.attempted&&JSON.stringify(v)===JSON.stringify(activityVolatile.attempted))activityVolatile=null;
  if(activityVolatile){v.sitSeconds+=activityVolatile.sitSeconds;v.fish+=activityVolatile.fish;
   if(!read.ok)return v;
   const written=Store.set('daily_activity',v),saved=Store.get('daily_activity',null);
   // 仅旧式存储适配器未返回状态时可使用读回去重；明确失败绝不能丢弃增量。
   activityVolatile.attempted=written===undefined?{...v}:null;
   if(written===true||(written!==false&&JSON.stringify(saved)===JSON.stringify(v))){activityVolatile=null;activityCached={...v}}}
  return v},
 trackActivity(kind,amount,date=today()){if(!['sitSeconds','fish'].includes(kind)||!Number.isFinite(amount)||amount<=0)return;
  if(date!==today()){const result=safeRead('daily_activity',null),old=result.value;
   // 旧日提交仅能更新仍保留的旧日记录，不可覆盖已开始的新一天。
   if(!result.ok||!old||old.date!==date)return;old[kind]=(Number(old[kind])||0)+amount;Store.set('daily_activity',old);return}
  if(activityVolatile&&activityVolatile.date===date)T.activityToday();
  if(!activityVolatile||activityVolatile.date!==date)activityVolatile={date,sitSeconds:0,fish:0};
  activityVolatile[kind]+=amount;T.activityToday()},
 state(){const d=today(),r=safeRead('daily',null),stored=r.ok?r.value:dailyCached;if(dailyVolatile&&dailyVolatile.date!==d)dailyVolatile=null;
  if(dailyUnverifiedDate&&dailyUnverifiedDate!==d){dailyUnverifiedDate=null;dailyUnknownHits=null}
  const valid=validDaily(stored,d);if(!r.ok){if(!dailyVolatile){dailyVolatile=valid?{...stored,ids:[...stored.ids],done:{...stored.done}}:{date:d,ids:pick(d),done:{}};if(!valid)dailyUnverifiedDate=d}return dailyVolatile}
  if(dailyVolatile){
   // 以恢复的任务列表为准，只合并该列表中真实完成的项目。
   const next=writeDaily(dailyVolatile);return dailyVolatile?next:repairStoredDaily(next);
  }
  if(valid)return repairStoredDaily(stored);const s=availableDaily({date:d,ids:pick(d),done:{}});return writeDaily(s)},
 dailyNeedsVerification(){return dailyUnverifiedDate===today()},
 dailyView(){const s=T.state();return {tasks:s.ids.map(id=>({...POOL.find(p=>p.id===id),done:!!s.done[id]})),verified:dailyUnverifiedDate!==s.date}},
 list(){return T.dailyView().tasks},
 // 跨存档事务在确认药材入库后调用。按实际发生日记账，只有存储确认后才可清除事务。
 hitForDate(id,date){if(!POOL.some(p=>p.id===id)||!validStoredDate(date))return false;
  let now=today();if(date<now)return true;if(date!==now)return false;
  const mr=safeRead('activity_marks',null),dr=safeRead('daily',null),obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  if(!mr.ok||!dr.ok)return false;const m=mr.value,d=dr.value;
  if(m!==null&&(!obj(m)||!validStoredDate(m.date)||!obj(m.done)||m.date>date))return false;
  if(d!==null&&(!obj(d)||!validStoredDate(d.date)||!Array.isArray(d.ids)||!obj(d.done)||d.date>date))return false;
  const marks=m&&m.date===date?{date,done:{...m.done}}:{date,done:{}};
  if(marksVolatile&&marksVolatile.date===date)Object.assign(marks.done,marksVolatile.done);marks.done[id]=true;
  let daily=d&&d.date===date?{...d,ids:[...d.ids],done:{...d.done}}:{date,ids:pick(date),done:{}};
  const wasComplete=dailyComplete(daily),wasDone=!!daily.done[id],recovering=dailyUnverifiedDate===date;
  if(dailyVolatile&&dailyVolatile.date===date)daily=mergeDaily(daily,dailyVolatile);
  if(recovering&&dailyUnknownHits&&dailyUnknownHits.date===date)daily=mergeDaily(daily,{done:dailyUnknownHits.done});
  if(daily.ids.includes(id))daily.done[id]=true;
  if(!wasComplete&&dailyComplete(daily))daily.noticeRequired=true;
  if(!m||m.date!==date||JSON.stringify(m.done)!==JSON.stringify(marks.done)){
   if(Store.set('activity_marks',marks)!==true)return false;const check=safeRead('activity_marks',null);if(!check.ok||!check.value||check.value.date!==date||!check.value.done||check.value.done[id]!==true)return false;
  }
  now=today();if(date<now)return true;if(date!==now)return false;
  if(!d||d.date!==date||JSON.stringify(d.done)!==JSON.stringify(daily.done)||d.noticeRequired!==daily.noticeRequired){
   if(Store.set('daily',daily)!==true)return false;const check=safeRead('daily',null);if(!check.ok||!validDaily(check.value,date)||(daily.ids.includes(id)&&check.value.done[id]!==true)||(daily.noticeRequired&&check.value.noticeRequired!==true))return false;
  }
  marksVolatile=null;marksCached=marks;dailyVolatile=null;dailyCached=daily;if(recovering){dailyUnverifiedDate=null;dailyUnknownHits=null}
  if(daily.noticeRequired&&dailyComplete(daily)&&!Journal.ensureNotice(date))return false;
  if(!wasDone&&daily.ids.includes(id)){Sfx.task();Game.renderTasks&&Game.renderTasks()}
  return true},
 hit(id,opt){T.markActivity(id);let s=T.state();
  if(dailyUnverifiedDate===s.date&&POOL.some(p=>p.id===id)){if(!dailyUnknownHits||dailyUnknownHits.date!==s.date)dailyUnknownHits={date:s.date,done:{}};dailyUnknownHits.done[id]=true}
  if(!s.ids.includes(id)||s.done[id])return false;s.done[id]=true;s=writeDaily(s);
  const n=s.ids.filter(i=>s.done[i]).length,t=POOL.find(p=>p.id===id),verified=dailyUnverifiedDate!==s.date;if(verified&&n===3)Journal.enqueue();Sfx.task();
  if(!(opt&&opt.quiet)) Game.ui.toast(verified&&s.ids.includes(id)?'今日小事完成 · <b>'+t.name+'</b>（'+n+'/3）'+(n===3?'<br><span style="font-size:12px;opacity:.85">今天的三件小事都做完了，慢慢逛吧</span>':''):'已记录活动，今日小事待存档恢复后确认',3600);
  Game.renderTasks&&Game.renderTasks();return true},
 pick
};
window.Tasks=T;
// 恢复可写后，页面正常刷新或离开前尽力落盘会话中未保存的数据。
if(typeof window.addEventListener==='function')window.addEventListener('pagehide',()=>{
 if(dailyVolatile&&dailyVolatile.date===today())T.state();
 if(activityVolatile&&activityVolatile.date===today())T.activityToday();
 if(marksVolatile&&marksVolatile.date===today())T.activityMarks();
 if(journalVolatile&&journalVolatile.date===today())journalFlush();
 window.CopyBook.snapshot();
 noticeRead();if(noticeVolatile&&noticeVolatile.date===today())noticeWrite(noticeVolatile);
 if(sitTotalPending)window.Sit.total();if(Object.keys(sitByPending).length)window.Sit.by();
});
// 累计静坐（禅堂、竹林、静室共用）：秒数存本地 sit_total；按来源另记 sit_by
window.Breath={cycle(sec){const c=((sec%10)+10)%10,inh=c<4,k=inh?c/4:1-(c-4)/6;return{inh,e:(1-Math.cos(k*Math.PI))/2}}};
window.Sit={add(sec,src,daySeconds=sec,day=today()){sec=Math.max(0,Math.round(sec));if(!sec)return;
 sitTotalPending+=sec;sitByPending[src]=(sitByPending[src]||0)+sec;window.Sit.total();window.Sit.by();
 T.trackActivity('sitSeconds',Math.min(sec,Math.max(0,Math.round(daySeconds))),day);Game.renderTasks&&Game.renderTasks()},
 beginSession(scene){scene._sitDay={date:today(),elapsed:0,saved:0};scene._sitHud=null;Sit.resetClock(scene)},
 // Phaser 平滑后的步长只用于动画。打坐按前台单调时钟计时，暂停恢复时重新取基准。
 resetClock(scene){scene._sitStamp=typeof performance!=='undefined'?performance.now():null},
 tickSession(scene,dt,src){
  const stamp=scene._sitStamp;Sit.resetClock(scene);
  if(typeof document!=='undefined'&&document.hidden)return;
  const ms=stamp==null?dt:scene._sitStamp-stamp;
  let seconds=Number.isFinite(ms)?Math.max(0,ms/1000)*(scene.fast?60:1):0;
  if(scene.target)seconds=Math.min(seconds,Math.max(0,scene.target-scene.elapsed));
  Sit.advanceSession(scene,seconds,src);Sit.checkMinute(scene,src);
 },
 checkMinute(scene,src,quiet=false){
  const d=Sit.ensureSession(scene);if(d.elapsed+1e-8<60||d.date!==today())return;
  const second=Math.floor(d.elapsed+1e-8);
  if(!d.minute){d.minute=true;d.lastCheck=second;T.hit(src,{quiet});return}
  // 写入失败由任务模块暂存，仅在整秒变化或起身时重试，不重复通知或重新发奖。
  if(!quiet&&d.lastCheck===second)return;d.lastCheck=second;
  if(marksVolatile?.date===d.date)T.activityMarks();
  if(dailyVolatile?.date===d.date)T.state();
 },
 updateHud(scene,seconds,prefix,suffix='',note=''){
  const second=Math.max(0,scene.target?Math.ceil(seconds-1e-8):Math.floor(seconds+1e-8)),hud=scene._sitHud??(scene._sitHud={});
  // Read cumulative storage at clock boundaries or after persisting the current sit.
  if(hud.readAt!==second||hud.saved!==scene.saved){
   hud.readAt=second;hud.saved=scene.saved;hud.stored=Sit.total();
  }
  const total=Math.floor(hud.stored+scene.elapsed-scene.saved+1e-8);
  if(hud.second===second&&hud.total===total&&hud.note===note)return;
  hud.second=second;hud.total=total;hud.note=note;
  Game.ui.mgInfo(prefix+Sit.clock(second)+suffix+' · 累计 '+Sit.fmt(total)+note);
 },
 ensureSession(scene){if(!scene._sitDay)scene._sitDay={date:today(),elapsed:scene.elapsed||0,saved:scene.saved||0};return scene._sitDay},
 commitSession(scene,src){const d=Sit.ensureSession(scene),whole=Math.floor(scene.elapsed-scene.saved+1e-8),daily=Math.floor(d.elapsed-d.saved+1e-8);
  if(whole>0){Sit.add(whole,src,0,d.date);scene.saved+=whole}
  if(daily>0){T.trackActivity('sitSeconds',daily,d.date);d.saved+=daily;Game.renderTasks&&Game.renderTasks()}},
 advanceSession(scene,seconds,src){let d=Sit.ensureSession(scene);const date=today();if(d.date!==date){
   // 实际跨零点的一帧按北京时间午夜切分；?date 人工换日从当前帧开始。
   if(!Store.P.has('date')){const now=Date.now(),offset=8*60*60*1000,midnight=Math.floor((now+offset)/86400000)*86400000-offset;
    const after=Math.min(seconds,Math.max(0,(now-midnight)/1000*(scene.fast?60:1))),before=seconds-after;
    scene.elapsed+=before;d.elapsed+=before;seconds=after}
   Sit.commitSession(scene,src);d=scene._sitDay={date,elapsed:0,saved:0}}
  scene.elapsed+=seconds;d.elapsed+=seconds;if(scene.elapsed-scene.saved>=10)Sit.commitSession(scene,src);return d.elapsed},
 taskSecondsToday(scene){const d=Sit.ensureSession(scene);return d.date===today()?d.elapsed:0},
 sessionPendingToday(scene){const d=scene&&scene._sitDay;return d&&d.date===today()?Math.max(0,Math.floor(d.elapsed-d.saved+1e-8)):0},
 total(){const r=safeRead('sit_total',0);if(r.ok&&Number.isFinite(r.value))sitTotalCached=r.value;
  const n=sitTotalCached+sitTotalPending;if(r.ok&&Number.isFinite(r.value)&&sitTotalPending){const written=Store.set('sit_total',n),saved=Store.get('sit_total',null);
   if(written===true||(written!==false&&saved===n)){sitTotalPending=0;sitTotalCached=n}}return n},
 by(){const r=safeRead('sit_by',{}),valid=r.ok&&r.value&&typeof r.value==='object'&&!Array.isArray(r.value);
  if(valid)sitByCached={...r.value};const b={...sitByCached};for(const [key,value] of Object.entries(sitByPending))b[key]=(Number(b[key])||0)+value;
  if(valid&&Object.keys(sitByPending).length){const written=Store.set('sit_by',b),saved=Store.get('sit_by',null);
   if(written===true||(written!==false&&JSON.stringify(saved)===JSON.stringify(b))){sitByPending={};sitByCached=b}}return b},
 // 只对账不迁移：旧累计缺少来源时保留差额，来源大于累计时也明确报告。
 summary(){const total=window.Sit.total(),stored=window.Sit.by(),by={};for(const src of ['zen','rain','jingshi'])by[src]=Number.isFinite(stored[src])&&stored[src]>=0?stored[src]:0;
  const knownTotal=by.zen+by.rain+by.jingshi,delta=total-knownTotal;return {total,by,knownTotal,delta,unassigned:Math.max(0,delta),excess:Math.max(0,-delta)}},
 fmt(sec){sec=Math.round(sec);const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return (h?h+' 小时 ':'')+(h||m?m+' 分 ':'')+s+' 秒'},
 clock(sec){sec=Math.max(0,Math.round(sec));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}};
})();
