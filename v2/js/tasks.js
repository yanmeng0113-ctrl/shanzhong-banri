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
const T={POOL,
 activityToday(){const d=today(),v=Store.get('daily_activity',null);return v&&v.date===d?{date:d,sitSeconds:Number(v.sitSeconds)||0,fish:Number(v.fish)||0}:{date:d,sitSeconds:0,fish:0}},
 trackActivity(kind,amount){if(!['sitSeconds','fish'].includes(kind)||!Number.isFinite(amount)||amount<=0)return;const v=T.activityToday();v[kind]+=amount;Store.set('daily_activity',v)},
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
window.Sit={add(sec,src){sec=Math.max(0,Math.round(sec));if(!sec)return;Store.set('sit_total',Store.get('sit_total',0)+sec);T.trackActivity('sitSeconds',sec);const b=Store.get('sit_by',{});b[src]=(b[src]||0)+sec;Store.set('sit_by',b);Game.renderTasks&&Game.renderTasks()},
 total(){return Store.get('sit_total',0)},by(){return Store.get('sit_by',{})},
 fmt(sec){sec=Math.round(sec);const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return (h?h+' 小时 ':'')+(h||m?m+' 分 ':'')+s+' 秒'},
 clock(sec){sec=Math.max(0,Math.round(sec));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}};
})();
