// 本地存储与测试参数。真实数据前缀 yq2_；带 ?days= 时用 yq2t_，互不影响。
(function(){
const P=new URLSearchParams(location.search);
const TEST=P.has('days');
const NS=TEST?'yq2t_':'yq2_';
if(P.has('reset'))Object.keys(localStorage).filter(k=>k.startsWith(NS)).forEach(k=>localStorage.removeItem(k));
const S={P,TEST,NS,
 get(k,d){try{const v=localStorage.getItem(NS+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
 set(k,v){try{localStorage.setItem(NS+k,JSON.stringify(v))}catch(e){}},
 localDate(d=new Date()){const z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())},
 // 记录今天登录（本地日期去重），返回累计天数；?days=N 覆盖为 N 用于测试
 recordLogin(){const a=S.get('login_dates',[]),t=S.localDate();if(!a.includes(t)){a.push(t);S.set('login_dates',a)}
   return TEST?Math.max(1,parseInt(P.get('days'))||1):a.length}
};
window.Store=S;
})();
