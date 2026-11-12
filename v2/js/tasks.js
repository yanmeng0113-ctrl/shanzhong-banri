// 每日小事：按本地日期生成 3 条（同一天固定），进度存本地；?date=YYYY-MM-DD 仅用于测试。
(function(){
const POOL=[
 {id:'fish',name:'在池塘钓到一条鱼',game:1},
 {id:'bell',name:'去钟亭撞一次钟',game:1},
 {id:'copy',name:'在抄经堂抄一句经文',game:1},
 {id:'sweep',name:'把银杏树下的落叶扫干净',game:1},
 {id:'muyu',name:'入殿跟唱，敲中 10 拍',game:1},
 {id:'zen',name:'在禅堂静坐满一分钟',game:1},
 {id:'rain',name:'去竹林听雨，静坐满一分钟',game:1},
 {id:'taiji',name:'在青崖小观跟道长晨练一套',game:1},
 {id:'herb',name:'在药圃种下或收获一次草药',game:1},
 {id:'dan',name:'在丹房煮一包茶或缝一只香囊',game:1},
 {id:'star',name:'上观星台看看（夜里可以连星宿）',game:1},
 {id:'qin',name:'在琴亭听琴，抄一句《道德经》',game:1},
 {id:'jingshi',name:'去道观静室打坐满一分钟',game:1},
 {id:'qin_free',name:'在琴亭随手抚几声琴',game:1},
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
const T={POOL,today,
 activityToday(){const d=today(),v=Store.get('daily_activity',null);return v&&v.date===d?{date:d,sitSeconds:Number(v.sitSeconds)||0,fish:Number(v.fish)||0}:{date:d,sitSeconds:0,fish:0}},
 trackActivity(kind,amount,date=today()){if(!['sitSeconds','fish'].includes(kind)||!Number.isFinite(amount)||amount<=0)return;
  const old=Store.get('daily_activity',null);if(date!==today()&&(!old||old.date!==date))return;
  const v=date===today()?T.activityToday():old;v[kind]=(Number(v[kind])||0)+amount;Store.set('daily_activity',v)},
 state(){const d=today();let s=Store.get('daily',null);if(!s||s.date!==d){s={date:d,ids:pick(d),done:{}};Store.set('daily',s)}return s},
 list(){const s=T.state();return s.ids.map(id=>({...POOL.find(p=>p.id===id),done:!!s.done[id]}))},
 hit(id,opt){const s=T.state();if(!s.ids.includes(id)||s.done[id])return false;s.done[id]=true;Store.set('daily',s);
  const n=s.ids.filter(i=>s.done[i]).length,t=POOL.find(p=>p.id===id);Sfx.task();
  if(!(opt&&opt.quiet)) Game.ui.toast('今日小事完成 · <b>'+t.name+'</b>（'+n+'/3）'+(n===3?'<br><span style="font-size:12px;opacity:.85">今天的三件小事都做完了，慢慢逛吧</span>':''),3600);
  Game.renderTasks&&Game.renderTasks();return true},
 pick
};
window.Tasks=T;
// 累计静坐（禅堂、竹林共用）：秒数存本地 sit_total；按来源另记 sit_by
window.Breath={cycle(sec){const c=((sec%10)+10)%10,inh=c<4,k=inh?c/4:1-(c-4)/6;return{inh,e:(1-Math.cos(k*Math.PI))/2}}};
window.Sit={add(sec,src,daySeconds=sec,day=today()){sec=Math.max(0,Math.round(sec));if(!sec)return;Store.set('sit_total',Store.get('sit_total',0)+sec);T.trackActivity('sitSeconds',Math.min(sec,Math.max(0,Math.round(daySeconds))),day);const b=Store.get('sit_by',{});b[src]=(b[src]||0)+sec;Store.set('sit_by',b);Game.renderTasks&&Game.renderTasks()},
 beginSession(scene){scene._sitDay={date:today(),elapsed:0,saved:0}},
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
 total(){return Store.get('sit_total',0)},by(){return Store.get('sit_by',{})},
 fmt(sec){sec=Math.round(sec);const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return (h?h+' 小时 ':'')+(h||m?m+' 分 ':'')+s+' 秒'},
 clock(sec){sec=Math.max(0,Math.round(sec));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}};
})();
