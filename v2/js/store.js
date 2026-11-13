// 本地存储与测试参数。普通存档 yq2_；测试及旧测试链接隔离到 yq2t_。
(function(){
const query=new URLSearchParams(location.search),DEV=query.has('dev');
// 旧测试链接即使没有 dev，也不能在普通存档上产生后续写入。
const TEST=DEV||['reset','date','hour','days','fastsit','debug'].some(k=>query.has(k));
// 未显式启用 dev 时，不允许测试参数或后续参数变动影响游戏行为。
const P=DEV?query:Object.freeze({has(){return false},get(){return null},set(){}});
const NS=TEST?'yq2t_':'yq2_';
const dateFormat=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
const hourFormat=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',hour:'numeric',hourCycle:'h23'});
if(P.has('reset'))Object.keys(localStorage).filter(k=>k.startsWith(NS)).forEach(k=>localStorage.removeItem(k));
const S={P,TEST,NS,
 read(k){try{const v=localStorage.getItem(NS+k);return v==null?{ok:true,found:false}:{ok:true,found:true,value:JSON.parse(v)}}catch(e){return {ok:false}}},
 get(k,d){const r=S.read(k);return r.ok&&r.found?r.value:d},
 set(k,v){try{localStorage.setItem(NS+k,JSON.stringify(v));return true}catch(e){return false}},
 // 一律按 Asia/Shanghai 日历日（北京时间每天 0:00 换日），不用浏览器本地时区，也不用 toISOString（那是 UTC）。
 localDate(d=new Date()){const parts=dateFormat.formatToParts(d);
  const g=t=>parts.find(p=>p.type===t).value;return g('year')+'-'+g('month')+'-'+g('day')},
 shanghaiHour(d=new Date()){const parts=hourFormat.formatToParts(d);
  return +parts.find(p=>p.type==='hour').value},
 // 记录今天登录（上海日期去重），返回累计天数；?days=N 覆盖为 N 用于测试
 recordLogin(){const a=S.get('login_dates',[]),t=S.localDate();if(!a.includes(t)){a.push(t);S.set('login_dates',a)}
   return P.has('days')?Math.max(1,parseInt(P.get('days'))||1):a.length}
};
window.Store=S;
})();
