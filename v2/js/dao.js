// 道观「青崖小观」的共用数据：药材、成品、药圃、星图、赠礼、每日一句。名称均为虚构。
// 只写日常和玩法，不写任何功效、疗效、吉凶或运势。?date=YYYY-MM-DD / ?hour=H 仅测试用。
(function(){
const HERBS={mint:{name:'薄荷',tex:'spr_h_mint'},ju:{name:'菊',tex:'spr_h_ju'},ai:{name:'艾草',tex:'spr_h_ai'},jyh:{name:'金银花',tex:'spr_h_jyh'}};
const GOODS={
 tea_mint:{name:'薄荷茶',tex:'spr_p_tea',need:{mint:2},desc:'一小包晒干的薄荷叶，泡开是清清的绿色'},
 tea_ju:{name:'菊花茶',tex:'spr_p_tea',need:{ju:2},desc:'几朵小黄菊，泡在水里慢慢舒展开'},
 tea_jyh:{name:'金银花茶',tex:'spr_p_tea',need:{jyh:2},desc:'黄白两色的小花，闻着有一点甜'},
 sachet_ai:{name:'艾草香囊',tex:'spr_p_sachet',need:{ai:2},desc:'缝进干艾草的布香囊，挂在身上有草木气'},
 sachet_mix:{name:'四味香囊',tex:'spr_p_sachet',need:{mint:1,ju:1,ai:1,jyh:1},desc:'薄荷、菊、艾草、金银花各一点，缝成一只香囊'}};
const GIFT_NPC={zhiliao:'知了',master:'松云师父',amo:'阿墨'};
const REACT={
 zhiliao:g=>g.startsWith('tea')?['（知了捧着'+GOODS[g].name+'闻了又闻）','好香！我留着晚课后和师兄们一起喝。']:['（知了把'+GOODS[g].name+'系在腰带上，转了一圈）','走起路来都带着草木味儿，谢谢你！'],
 master:g=>g.startsWith('tea')?['（松云师父接过'+GOODS[g].name+'，点点头）','山那边的道长手艺好。改天一起坐坐，喝杯茶。']:['（松云师父把'+GOODS[g].name+'挂在窗边）','好，挂在这儿，抄经的时候也闻得到。'],
 amo:g=>g.startsWith('tea')?['（阿墨凑过来嗅了嗅'+GOODS[g].name+'，打了个喷嚏）','（它把头蹭在你手心里，像是在说谢谢）']:['（阿墨盯着'+GOODS[g].name+'上的穗子，伸爪拨了一下）','（拨了好几下，它满意地趴下了）']};
const $=id=>document.getElementById(id);
const validDaily=d=>object(d)&&Array.isArray(d.lines)&&d.lines.length>0&&d.lines.every(l=>object(l)&&Number.isInteger(l.ch)&&l.ch>=1&&l.ch<=81&&typeof l.text==='string'&&!!l.text.trim());
let dailyRequest=null,starRequest=null;
// 成品和新增赠礼记录共同写入 inv，避免赠礼过程中两次写入只成功一次。
// 旧版 giftbook 仍保留并参与读取；小屋布局读取失败时不能消费预留物品。
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
function safeInv(){const r=Store.read('inv');if(!r.ok)return null;const v=r.found?r.value:{herbs:{},goods:{}};
 return object(v)&&object(v.herbs)&&object(v.goods)&&(!('giftbook' in v)||object(v.giftbook))?v:null}
function giftBook(v){const r=Store.read('giftbook');if(!r.ok||(r.found&&!object(r.value)))return null;
 return {...(r.found?r.value:{}),...(v.giftbook||{})}}
function availableGoods(id,v){const n=v&&v.goods[id]!==undefined?v.goods[id]:0;if(!Number.isSafeInteger(n)||n<0)return null;
 if(!window.Hut)return n;const free=window.Hut.freeGoods(id);
 return Number.isSafeInteger(free)&&free>=0&&free<=n?free:null}
// 单标签内以库存键承载待办；localStorage 不能保证跨标签读改写的原子性。
const EVENT_LIMIT=100,validDate=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00.000Z');return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===s};
function validEvents(v){const q=v.pendingEvents;if(q===undefined)return true;
 if(!Array.isArray(q)||q.length>EVENT_LIMIT)return false;const ids=new Set();
 return q.every(e=>object(e)&&typeof e.id==='string'&&!!e.id&&!ids.has(e.id)&&!!ids.add(e.id)&&['dan','wild','gift'].includes(e.kind)&&validDate(e.date)&&
  (e.kind!=='dan'||(typeof e.goods==='string'&&Object.prototype.hasOwnProperty.call(GOODS,e.goods)&&Number.isSafeInteger(e.total)&&e.total>0)))}
function newEvent(v,kind,goods){if(!validEvents(v)||(v.pendingEvents||[]).length>=EVENT_LIMIT||!validDate(D.today()))return null;
 let id;for(let i=0;i<8;i++){id=globalThis.crypto&&typeof globalThis.crypto.randomUUID==='function'?globalThis.crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);if(!(v.pendingEvents||[]).some(e=>e.id===id))break;id=null}if(!id)return null;
 const e={id,kind,date:D.today()};if(kind==='dan'){let n=v.danTotal;
  if(n===undefined){const r=Store.read('dan_total');if(!r.ok)return null;n=r.found?r.value:0}
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(n+1))return null;
  e.goods=goods;e.total=n+1;v.danTotal=e.total}
 v.pendingEvents=[...(v.pendingEvents||[]),e];return e}
let recovering=false;
const D={HERBS,GOODS,GIFT_NPC,
 readInventory(){return safeInv()},
 prepareEvent(v,kind,goods){return newEvent(v,kind,goods)},
 recoverPending(){if(recovering)return false;recovering=true;try{
  let v=safeInv();if(!v||!validEvents(v))return false;
  for(const e of v.pendingEvents||[]){
   if(e.date>D.today())return false;
   if(e.kind==='dan'){
    const total=Store.read('dan_total');if(!total.ok)return false;const n=total.found?total.value:0;
    if(!Number.isSafeInteger(n)||n<0)return false;
    if(n<e.total&&Store.set('dan_total',e.total)!==true)return false;
    if(!window.Journal||typeof window.Journal.recordGoodsEvent!=='function'||!window.Journal.recordGoodsEvent(GOODS[e.goods].name,e.id,e.date))return false;
   }
   if(!window.Tasks||typeof window.Tasks.hitForDate!=='function'||!window.Tasks.hitForDate(e.kind,e.date))return false;
   // 从最新库存中移除，不回写事件执行前的库存快照。
   v=safeInv();if(!v||!validEvents(v))return false;
   if((v.pendingEvents||[]).some(x=>x.id===e.id)){v.pendingEvents=v.pendingEvents.filter(x=>x.id!==e.id);if(!v.pendingEvents.length)delete v.pendingEvents;
    if(Store.set('inv',v)!==true)return false}
  }return true;
 }catch(err){return false}finally{recovering=false}},
 today(){return Store.P.get('date')||Store.localDate()},
 hour(){const q=Store.P.get('hour');return q!==null&&q!==''?+q:Store.shanghaiHour()},
 isNight(){const h=D.hour();return h>=19||h<5},
 inv(){return safeInv()||{herbs:{},goods:{}}},
 add(kind,id,n=1){const v=safeInv(),types=kind==='herbs'?HERBS:kind==='goods'?GOODS:null;
  if(!v||!types||!Object.prototype.hasOwnProperty.call(types,id)||!Number.isSafeInteger(n))return false;
  const current=v[kind][id]===undefined?0:v[kind][id];if(!Number.isSafeInteger(current)||current<0)return false;
  const next=current+n;if(!Number.isSafeInteger(next)||next<0)return false;
  if(kind==='goods'&&n<0){const free=availableGoods(id,v);if(free===null||free< -n)return false}
  if(next===0)delete v[kind][id];else v[kind][id]=next;
  if(!Store.set('inv',v))return false;Game.renderBag&&Game.renderBag();return true},
 count(kind,id){return D.inv()[kind][id]||0},
 // 药圃：三块地，种下当天是幼苗（浇过水显得更精神），本地日期过了一天就能收
 plots(){return Store.get('plots',[null,null,null])},
 setPlots(p){return Store.set('plots',p)},
 plotStage(p){
  if(!p||typeof p.herb!=='string'||!Object.prototype.hasOwnProperty.call(HERBS,p.herb))return 'empty';
  return D.today()>p.date?'ready':(p.water?'young':'seed')
 },
 // 野采日期与药材一次写入 inv；旧日期键只用于兼容，不作为新写入的权威数据。
 wildStatus(v){v=v||safeInv();const old=Store.read('wild_date');
  if(!v||!old.ok||(old.found&&typeof old.value!=='string')||('wildDate' in v&&typeof v.wildDate!=='string'))return 'error';
  return v.wildDate===D.today()||(old.found&&old.value===D.today())?'done':'ready'},
 canWild(){return D.wildStatus()==='ready'},
 wildDoneToday(){return D.wildStatus()==='done'},
 wild(){const v=safeInv();if(!v)return {ok:false,reason:'error'};const status=D.wildStatus(v);if(status!=='ready')return {ok:false,reason:status};
  const ids=Object.keys(HERBS),id=ids[Math.floor(Math.random()*ids.length)],n=v.herbs[id]===undefined?0:v.herbs[id];
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(n+1))return {ok:false,reason:'error'};
  const event=newEvent(v,'wild');if(!event)return {ok:false,reason:'error'};
  v.herbs[id]=n+1;v.wildDate=event.date;if(!Store.set('inv',v))return {ok:false,reason:'error'};
  Store.set('wild_date',v.wildDate);D.recoverPending();Game.renderBag&&Game.renderBag();return {ok:true,id}},
 // 星图
 xiu:null,
 loadStars(){
  if(D.xiu)return Promise.resolve(true);
  if(starRequest)return starRequest;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  starRequest=fetch('texts/xiu28.json',{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('star data');return r.json()}).then(data=>{
   const groups=data?.groups;
   if(!Array.isArray(groups)||groups.length!==4||!groups.every(g=>typeof g?.dir==='string'&&typeof g.xiang==='string'&&Array.isArray(g.xiu)&&g.xiu.length===7&&g.xiu.every(x=>typeof x==='string'&&x.trim()))||new Set(groups.flatMap(g=>g.xiu)).size!==28)return false;
   D.xiu=data;return true
  }).catch(()=>false).finally(()=>{clearTimeout(timer);starRequest=null});
  return starRequest
 },
 starState(){const r=Store.read('stars');if(!r.ok)return {ok:false,stars:[]};const a=r.found?r.value:[];
  if(!Array.isArray(a)||a.some(x=>typeof x!=='string'||!x.trim())||new Set(a).size!==a.length)return {ok:false,stars:[]};
  return {ok:true,stars:a.slice()}},
 lit(){return D.starState().stars},
 light(n){const state=D.starState();if(!state.ok||typeof n!=='string'||!n.trim())return {ok:false,reason:'storage'};
  const a=state.stars;if(a.includes(n))return {ok:true,count:a.length,already:true};
  a.push(n);if(Store.set('stars',a)!==true)return {ok:false,reason:'storage'};
  return {ok:true,count:a.length,already:false}},
 // 赠礼图鉴：每位 NPC × 每种成品各一条
 gifts(){const v=safeInv();return v?giftBook(v)||{}:{}},
 giftOptions(npc){if(!Object.prototype.hasOwnProperty.call(GIFT_NPC,npc))return [];const v=safeInv(),b=v&&giftBook(v);if(!v||!b)return null;
  const options=[];for(const k of Object.keys(GOODS)){const n=availableGoods(k,v);if(n===null)return null;if(n>0&&!b[npc+':'+k])options.push(k)}return options},
 giftFor(npc){const options=D.giftOptions(npc);return options&&options[0]||null},
 give(npc,g){const v=safeInv(),b=v&&giftBook(v),k=npc+':'+g;
  if(!Object.prototype.hasOwnProperty.call(GIFT_NPC,npc)||!Object.prototype.hasOwnProperty.call(GOODS,g)||!v||!b||b[k]||!(availableGoods(g,v)>0))return {ok:false,reason:'成品暂时无法赠送，请检查库存和小屋摆放'};
  const event=newEvent(v,'gift');if(!event)return {ok:false,reason:'赠礼未能保存，请检查浏览器存储'};
  v.goods[g]-=1;if(v.goods[g]<=0)delete v.goods[g];v.giftbook={...(v.giftbook||{}),[k]:event.date};
  if(!Store.set('inv',v))return {ok:false,reason:'赠礼未能保存，请检查浏览器存储'};
  D.recoverPending();Game.renderBag&&Game.renderBag();return{ok:true,lines:REACT[npc](g),isNew:true}},
 // 每日一句：按日期取《道德经》一句（只当寄语）
 daily:null,
 // 按需加载，两处求签共用请求。失败不缓存；超时后即使原请求晚到也不写数据。
 loadDaily(){if(validDaily(D.daily))return Promise.resolve(true);if(dailyRequest)return dailyRequest;
  D.daily=null;const controller=new AbortController();let timer;
  const request=(async()=>{try{
   const d=await Promise.race([fetch('texts/daily_lines.json',{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('daily HTTP '+r.status);return r.json()}),
    new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('daily timeout'))},20000)})]);
   if(!validDaily(d))throw Error('daily invalid content');D.daily=d;return true;
  }catch(e){return false}finally{clearTimeout(timer)}})();
  dailyRequest=request;request.then(()=>{if(dailyRequest===request)dailyRequest=null});return request},
 qianIdx(date){let h=2166136261;for(const c of 'qx-'+date)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)%D.daily.lines.length},
 qianToday(){if(!validDaily(D.daily))return null;const L=D.daily.lines[D.qianIdx(D.today())];return L},
 showQian(){const old=Store.read('qian');if(!old.ok||(old.found&&!Slips.validRecord(old.value)))return Slips.message('qian','今日一句暂时无法读取，请检查浏览器存储后重试。',()=>D.showQian());
  const same=old.found&&old.value.date===D.today(),L=same?old.value:D.qianToday();if(!L)return Slips.waitForLines('qian',()=>D.showQian());
  const rec=same?{...old.value,rank:Slips.safeRank(old.value)}:{date:D.today(),ch:L.ch,text:L.text,rank:Slips.rankOf(D.today())};
  if((!same||!old.value.rank)&&Store.set('qian',rec)!==true)return Slips.message('qian','今日一句未能保存，请检查浏览器存储后重试。',()=>D.showQian());
  Slips.ready('qian');
  GameHTML.into($('qianText')).value=[...rec.text].map(c=>'<span>'+Slips.escape(c)+'</span>').join('');$('qianCh').textContent='《道德经》第 '+rec.ch+' 章';
  const qn=$('qianNote');if(qn)qn.textContent='纸签寄语，仅供放松。每天按日期换一句。';
  Slips.fillStamp($('qianStamp'),Slips.safeRank(rec));
  $('qian').classList.remove('hidden');Sfx.qin&&Sfx.qin(196,{vol:.16});Tasks.hit('qian');Game.renderBag&&Game.renderBag()},
 renderTab(){const v=safeInv();
  if(!v||![...Object.values(v.herbs),...Object.values(v.goods)].every(n=>Number.isSafeInteger(n)&&n>=0)){
   $('daoBox').textContent='行囊暂时无法读取，原记录已保留。请检查浏览器存储或恢复备份。';return
  }
  const n=Object.values(v.herbs).reduce((a,b)=>a+b,0);
  const herb=Object.entries(HERBS).map(([k,h])=>'<div class="it'+(v.herbs[k]?'':' un')+'"><img src="assets/spr/'+h.tex.slice(4)+'.png"><b>'+h.name+'</b><small>× '+(v.herbs[k]||0)+'</small></div>').join('');
  const goods=Object.entries(GOODS).map(([k,g])=>'<div class="it'+(v.goods[k]?'':' un')+'"><img src="assets/spr/'+g.tex.slice(4)+'.png"><b>'+g.name+'</b><small>× '+(v.goods[k]||0)+'</small></div>').join('');
  const starState=D.starState(),lit=starState.stars;let stars='';if(starState.ok&&D.xiu)stars=D.xiu.groups.map(g=>'<div class="xg"><b>'+g.dir+g.xiang+'</b> '+g.xiu.map(x=>'<span class="'+(lit.includes(x)?'on':'')+'">'+x+'</span>').join('')+'</div>').join('');
  const b=D.gifts();const gift=Object.entries(GIFT_NPC).map(([id,nm])=>'<div class="gr"><b>'+nm+'</b>'+Object.entries(GOODS).map(([k,g])=>'<span class="'+(b[id+':'+k]?'on':'')+'">'+(b[id+':'+k]?g.name:'？')+'</span>').join('')+'</div>').join('');
  const q=Store.get('qian',null);const qd=q&&q.date===D.today()&&Slips.validRecord(q)?'<div class="qline">'+Slips.badge(Slips.safeRank(q))+'「'+Slips.escape(q.text)+'」<small>《道德经》第 '+q.ch+' 章 · 仅供放松</small></div>':'<div class="qline un">今天还没去香炉前取一句</div>';
  const gn=Object.keys(b).length,tot=Object.keys(GIFT_NPC).length*Object.keys(GOODS).length;
  GameHTML.into($('daoBox')).value='<h4>今日一句</h4>'+qd+'<h4>药材 <small>共 '+n+' 份</small></h4><div class="items">'+herb+'</div><h4>成品</h4><div class="items">'+goods+'</div>'+
   '<h4>星图 <small>'+(starState.ok?'已点亮 '+lit.length+' / 28 宿':'暂时无法读取')+'</small></h4>'+stars+'<h4>赠礼图鉴 <small>'+gn+' / '+tot+'</small></h4>'+gift}
};

window.Dao=D;
})();
