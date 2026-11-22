// 本地存储与测试参数。普通存档 yq2_；测试及旧测试链接隔离到 yq2t_。
(function(){
const query=new URLSearchParams(location.search),DEV=query.has('dev');
// 旧测试链接即使没有 dev，也不能在普通存档上产生后续写入。
const TEST=DEV||['reset','date','hour','days','fastsit','debug'].some(k=>query.has(k));
// 未显式启用 dev 时，不允许测试参数或后续参数变动影响游戏行为。
const P=DEV?query:Object.freeze({has(){return false},get(){return null},set(){}});
const BASE=TEST?'yq2t_':'yq2_',slotKey=BASE+'__active_slot';
const allowedSlot=x=>x===BASE||typeof x==='string'&&x.startsWith(BASE+'slot-')&&/^[a-z0-9-]{6,48}_$/i.test(x.slice((BASE+'slot-').length));
function slot(){
 try{const x=JSON.parse(localStorage.getItem(slotKey)||'null');return x&&allowedSlot(x.active)&&(!x.previous||allowedSlot(x.previous))?x:{active:BASE,previous:null}}catch{return {active:BASE,previous:null}}
}
const NS=P.has('reset')?BASE:slot().active;
const fieldKey=k=>/^[a-z][a-z0-9_]{0,55}$/.test(k);
const dateFormat=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
const hourFormat=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',hour:'numeric',hourCycle:'h23'});
if(P.has('reset'))Object.keys(localStorage).filter(k=>k.startsWith(BASE)).forEach(k=>localStorage.removeItem(k));
const S={P,TEST,NS,slotKey,
 slotStatus(){const x=slot();return {current:x.active===NS,previous:x.previous}},
 snapshot(){const out=Object.create(null);
   for(let i=0;i<localStorage.length;i++){const x=localStorage.key(i);if(!x?.startsWith(NS))continue;const k=x.slice(NS.length);if(!fieldKey(k))continue;
    const p=S.read(k);if(!p.ok||!p.found)throw Error('有一条本机记录无法读取，未生成备份。');out[k]=p.value}
   return out},
 importSnapshot(data){
   if(slot().active!==NS)throw Error('另一标签页已切换存档，请刷新后再试。');
   const prefix=BASE+'slot-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2))+'_';
   const keys=[];
   try{
    for(const [k,x] of Object.entries(data)){if(!fieldKey(k))throw Error('invalid field');const full=prefix+k;keys.push(full);localStorage.setItem(full,JSON.stringify(x))}
    if(slot().active!==NS)throw Error('slot changed');
    localStorage.setItem(slotKey,JSON.stringify({active:prefix,previous:NS}));
   }catch(e){for(const k of keys)try{localStorage.removeItem(k)}catch{}throw Error('未能导入；本机原记录未动。请关闭其他标签页或检查浏览器空间后重试。')}
 },
 restoreSnapshot(){const x=slot();
   if(x.active!==NS||!x.previous)throw Error('没有可恢复的上一份，或需要先刷新。');
   try{localStorage.setItem(slotKey,JSON.stringify({active:x.previous,previous:NS}))}catch{throw Error('未能恢复，当前记录未动。')}
 },
 read(k){try{const v=localStorage.getItem(NS+k);return v==null?{ok:true,found:false}:{ok:true,found:true,value:JSON.parse(v)}}catch(e){return {ok:false}}},
 get(k,d){const r=S.read(k);return r.ok&&r.found?r.value:d},
 set(k,v){try{localStorage.setItem(NS+k,JSON.stringify(v));return true}catch(e){return false}},
 // 一律按 Asia/Shanghai 日历日（北京时间每天 0:00 换日），不用浏览器本地时区，也不用 toISOString（那是 UTC）。
 localDate(d=new Date()){const parts=dateFormat.formatToParts(d);
  const g=t=>parts.find(p=>p.type===t).value;return g('year')+'-'+g('month')+'-'+g('day')},
 shanghaiHour(d=new Date()){const parts=hourFormat.formatToParts(d);
  return +parts.find(p=>p.type==='hour').value},
 // 记录今天登录（上海日期去重），返回累计天数；?days=N 覆盖为 N 用于测试
 recordLogin(){const r=S.read('login_dates');if(!r.ok)return null;const a=r.found?r.value:[];
  if(!Array.isArray(a)||a.some(d=>typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)))return null;
  const t=S.localDate();if(!a.includes(t)){const next=[...a,t];if(!S.set('login_dates',next))return null;return P.has('days')?Math.max(1,parseInt(P.get('days'))||1):next.length}
   return P.has('days')?Math.max(1,parseInt(P.get('days'))||1):a.length}
};
window.Store=S;
})();
