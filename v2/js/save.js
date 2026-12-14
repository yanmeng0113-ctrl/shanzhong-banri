// 山中记 · 本机备份与换机。保留旧记录，导入成功才一次切换活动存档。
(function(){
const tag='YQ2.1.',limit=512000, own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const badKeys=new Set(['__proto__','prototype','constructor']);
const counts=new Set('visits copied qin_copied copy_idx qin_idx bell_total dan_total sit_total sweep_best sweep_clean taiji_total zen_mins rain_mins js_mins'.split(' '));
const bools=new Set('mute field_seen hut_seen js_breath js_read sweep_guide_seen trail_win zen_breath'.split(' '));
const collections=new Set('login_dates visited robe_seen activity_tips_seen stars slipbook field_plots plots'.split(' '));
const obj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<1e12;
const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00Z'))&&new Date(x+'T00:00Z').toISOString().slice(0,10)===x;
function jsonSafe(v,d=0){
 if(d>14)return false;
 if(v===null||typeof v==='boolean')return true;
 if(typeof v==='number')return Number.isFinite(v)&&Math.abs(v)<1e14;
 if(typeof v==='string')return v.length<=32000;
 if(Array.isArray(v))return v.length<=2000&&v.every(x=>jsonSafe(x,d+1));
 return obj(v)&&Object.keys(v).length<=1200&&Object.entries(v).every(([k,x])=>k.length<=100&&!badKeys.has(k)&&jsonSafe(x,d+1));
}
function ledger(x){
 return obj(x)&&x.v===1&&count(x.seq)&&Array.isArray(x.people)&&x.people.length<=60&&
 x.people.every(p=>obj(p)&&count(p.id)&&p.id>0&&p.id<=x.seq&&typeof p.name==='string'&&p.name.trim()&&[...p.name].length<=24&&['self','family','friend','other'].includes(p.relation)&&['hits','papers','candles'].every(k=>count(p[k])))&&
 new Set(x.people.map(p=>p.id)).size===x.people.length&&obj(x.daily)&&(x.daily.date===''||date(x.daily.date))&&count(x.daily.pine)&&count(x.daily.cloud)&&x.daily.pine<=2&&x.daily.cloud<=1;
}
function checks(k,x){
 if(counts.has(k)||/^talk_[a-z]+$/.test(k))return typeof x==='number'&&x>=0&&(k==='sit_total'||count(x));
 if(bools.has(k))return typeof x==='boolean';
 if(collections.has(k)&&!Array.isArray(x))return false;
 if(k==='nick')return typeof x==='string'&&x.trim()&&[...x].length<=12;
 if(k==='login_dates')return x.every(date);
 if(k==='robe_seen')return x.every(id=>typeof id==='string');
 if(k==='star_group')return count(x)&&x<4; // 二十八宿按四象分组
 if(k==='visited')return x.every(a=>typeof a==='string'&&own(MAPS,a));
 if(k==='look')return obj(x)&&typeof x.id==='string'&&typeof x.gender==='string'&&typeof x.skin==='string';
 if(k==='last_pos')return obj(x)&&typeof x.map==='string'&&own(MAPS,x.map)&&Number.isFinite(x.x)&&Number.isFinite(x.y)&&x.x>=0&&x.y>=0&&x.x<=MAPS[x.map].w&&x.y<=MAPS[x.map].h&&['up','down','left','right'].includes(x.face);
 if(k==='muyu_counts')return obj(x)&&x.v===1&&date(x.date)&&count(x.today)&&count(x.total)&&x.today<=x.total;
 if(k==='prayer_v1')return ledger(x);
 if(k==='daily')return obj(x)&&date(x.date)&&Array.isArray(x.ids)&&x.ids.length===3&&new Set(x.ids).size===3&&x.ids.every(i=>typeof i==='string')&&obj(x.done)&&Object.values(x.done).every(v=>typeof v==='boolean');
 if(k==='journal_today')return obj(x)&&date(x.date)&&Array.isArray(x.copies)&&x.copies.every(c=>obj(c)&&typeof c.text==='string'&&['copy','qin'].includes(c.source))&&Array.isArray(x.goods)&&x.goods.every(c=>typeof c==='string')&&['bell','copiesTotal','goodsTotal'].every(f=>!own(x,f)||count(x[f]));
 if(k==='journal_notice')return obj(x)&&date(x.date)&&['pending','seen'].includes(x.status);
 if(k==='inv')return obj(x)&&['herbs','goods'].every(f=>obj(x[f])&&Object.values(x[f]).every(count));
 if(k==='fishbook')return obj(x)&&Object.values(x).every(f=>obj(f)&&count(f.n)&&count(f.max));
 if(k==='field_plots')return x.length===6&&x.every(f=>f===null||obj(f));
 if(k==='plots')return x.length===3&&x.every(f=>f===null||obj(f));
 if(k==='hut_layout'||k==='hut_layout_trail')return obj(x)&&x.v===1&&obj(x.placements)&&Object.values(x.placements).every(p=>obj(p)&&count(p.x)&&count(p.y)&&p.x<16&&p.y<10);
 if(k==='wild_date')return x===''||date(x);
 return true; // 兼容已有扩展字段；统一限制 JSON 类型、体积和保留键。
}
function validate(v){
 if(!obj(v)||v.app!=='shanzhong-banri'||v.v!==1||!obj(v.data)||!jsonSafe(v)||Object.keys(v.data).length>200)throw Error('这不是可识别的《山中半日》存档。');
 if(!own(v.data,'nick')||!own(v.data,'login_dates')||!Array.isArray(v.data.login_dates)||!v.data.login_dates.length)throw Error('存档不完整，原记录未改动。');
 for(const [k,x] of Object.entries(v.data))if(!/^[a-z][a-z0-9_]{0,55}$/.test(k)||!checks(k,x))throw Error('存档记录不完整或异常，原记录未改动。');
 // 旧备份可能重复记录同一登录日，按首次出现顺序去重，保留本机原数据。
 return {...v.data,login_dates:[...new Set(v.data.login_dates)]};
}
function encode(data){
 const v={app:'shanzhong-banri',v:1,data};v.data=validate(v);
 const bytes=new TextEncoder().encode(JSON.stringify(v));
 if(bytes.length>limit*.73)throw Error('存档过大，无法生成复制码。');
 let bin='';for(let i=0;i<bytes.length;i+=4096)bin+=String.fromCharCode(...bytes.subarray(i,i+4096));
 return tag+btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function decode(raw){
 const s=String(raw).trim();if(s.length>limit||!s.startsWith(tag)||!/^[A-Za-z0-9_-]+$/.test(s.slice(tag.length)))throw Error('存档串格式不对，请完整复制。');
 let v;try{const b=atob(s.slice(tag.length).replace(/-/g,'+').replace(/_/g,'/'));v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(b,c=>c.charCodeAt(0))))}catch(e){throw Error('存档串不完整或损坏，原记录未改动。')}
 return validate(v);
}
const by=id=>document.getElementById(id);
function setup(prefix,withExport){
 const panel=by(prefix+'Tools'),area=by(prefix+'Code'),status=by(prefix+'Status'),confirm=by(prefix+'Confirm'),restore=by(prefix+'Undo');
 const tell=s=>{status.textContent=s};
 let prepared=null,checked='';
 function clear(){prepared=null;checked='';confirm.hidden=true}
 area.addEventListener('input',()=>{clear();tell('')});
 if(!withExport)panel.addEventListener('toggle',()=>{if(!panel.open){clear();area.value='';tell('')}});
 const go=()=>location.reload();
 const sync=()=>{restore.hidden=!Store.slotStatus().previous};sync();
 if(withExport)by('saveExport').onclick=()=>{clear();try{Game.saveLocation();MuyuCounts.snapshot();CopyBook.snapshot();Journal.snapshot();area.value=encode(Store.snapshot());area.focus();area.select();tell('已生成存档串。请妥善保存，其中包括本机游戏昵称及祈福记录。')}catch(e){tell(e.message||'暂时无法读取存档。')}};
 if(withExport)by('saveCopy').onclick=async()=>{if(!area.value){tell('请先生成存档串。');return}try{await navigator.clipboard.writeText(area.value);tell('已复制。请勿公开分享存档串。')}catch{area.focus();area.select();tell('已选中存档串，请手动复制。')}};
 by(prefix+'Preview').onclick=()=>{clear();try{prepared=decode(area.value);checked=area.value;tell('可导入：「'+prepared.nick+'」，已记录 '+new Set(prepared.login_dates).size+' 个登录日。导入需刷新，当前记录仍可恢复。');confirm.hidden=false;confirm.focus()}catch(e){tell(e.message)}};
 confirm.onclick=()=>{if(!prepared)return;if(checked!==area.value){clear();tell('存档串已变化，请重新检查导入。');return}try{Store.importSnapshot(prepared);clear();go()}catch(e){tell(e.message)}};
 restore.onclick=()=>{if(!window.confirm('恢复导入前的那份存档？本次存档仍可切回。'))return;try{Store.restoreSnapshot();go()}catch(e){tell(e.message)}};
 function checkSlot(){
  if(Store.slotStatus().current)return;
  const message='存档已切换或无法读取，此页已停止保存。请刷新后继续。';
  clear();restore.hidden=true;tell(message);
  if(withExport&&!document.hidden){
   if(window.Game?.started)Game.ui.toast(message,10000);
   else by('nickErr').textContent=message;
  }
 }
 window.addEventListener('storage',e=>{if(e.key===Store.slotKey||e.key===null)checkSlot()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkSlot()});
 panel.addEventListener('keydown',e=>{if(e.target===area)e.stopPropagation()});
 // 离开存档页即撤销覆盖授权，保留文本，回来后需重新检查。
 return ()=>{if(prepared){clear();tell('')}};
}
window.GameSave={init(){this.cancelPreview=setup('save',true);setup('loginSave',false)},encode,decode};
})();

