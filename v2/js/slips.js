// 云栖小院大殿纸签：每天一张，签文取已校验的《道德经》原文短句，只当寄语。
// 右上角签等印章只可能是「吉」「小吉」「大吉」，按北京日期+昵称确定，当天再求不变；不做预测、不论运势。
(function(){
const $=id=>document.getElementById(id);
const RANKS=['吉','小吉','大吉'];
const NOTE='纸签寄语，仅供放松。每天一张。';
const versions={slip:0,qian:0};
const Slips={
 today(){return Store.P.get('date')||Store.localDate()},
 escape(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))},
 validRecord(v){if(!v||typeof v!=='object'||Array.isArray(v)||typeof v.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v.date))return false;
  const d=new Date(v.date+'T00:00:00Z');return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===v.date&&Number.isInteger(v.ch)&&v.ch>=1&&v.ch<=81&&typeof v.text==='string'&&!!v.text.trim()&&(!('rank' in v)||RANKS.includes(v.rank))},
 bookState(){const r=Store.read('slipbook'),b=r.found?r.value:[];
  if(!r.ok||!Array.isArray(b)||!b.every(Slips.validRecord)||new Set(b.map(s=>s.date)).size!==b.length)return {ok:false,book:[]};return {ok:true,book:b}},
 book(){return Slips.bookState().book},
 todaySlip(){const d=Slips.today();return Slips.book().find(s=>s.date===d)||null},
 lines(){return (Dao.daily&&Dao.daily.lines)||[]},
 close(id){versions[id]++;$(id).classList.add('hidden')},
 ready(id){versions[id]++;$(id+'Retry').classList.add('hidden');$(id+'Stamp').classList.remove('hidden');$(id+'Close').textContent='收下'},
 message(id,text,retry){versions[id]++;$(id+'Text').textContent=text;$(id+'Ch').textContent='';$(id+'Stamp').classList.add('hidden');
  const button=$(id+'Retry');button.classList[retry?'remove':'add']('hidden');button.onclick=retry?e=>{e.stopPropagation();return retry()}:null;
  $(id+'Close').textContent='关闭';$(id).classList.remove('hidden');return false},
 waitForLines(id,run){Slips.message(id,'签文正在加载，请稍候。',null);const version=versions[id];
  return Dao.loadDaily().then(ok=>{if(versions[id]!==version||$(id).classList.contains('hidden')||Game.started===false)return false;
   if(!ok)return Slips.message(id,'签文未能加载，请检查网络后重试。',run);return run()})},
 // 签等：只从吉/小吉/大吉里取；种子是「北京日期 + 昵称」，与求签地点无关，当天再求同一张。
 rankOf(date,nick){
  const n=(nick!=null&&nick!=='')?nick:(Store.get('nick','')||'');
  const d=date||Slips.today();
  let h=2166136261;for(const c of 'stamp-'+d+'\0'+n)h=Math.imul(h^c.charCodeAt(0),16777619);
  return RANKS[(h>>>0)%RANKS.length];
 },
 safeRank(rec){const r=rec&&rec.rank;return RANKS.indexOf(r)>=0?r:Slips.rankOf(rec&&rec.date)},
 fillStamp(el,rank){
  if(!el)return;const r=RANKS.indexOf(rank)>=0?rank:'吉';
  el.className='stamp '+(r.length===1?'one':'two');
  el.setAttribute('aria-label','签等 '+r);
  GameHTML.into(el).value=[...r].map(c=>'<i>'+c+'</i>').join('');
 },
 badge(rank){
  const r=RANKS.indexOf(rank)>=0?rank:'吉';
  return '<span class="stamp-mini '+(r.length===1?'one':'two')+'" aria-label="签等 '+r+'">'+[...r].map(c=>'<i>'+c+'</i>').join('')+'</span>';
 },
 draw(){
  const state=Slips.bookState();if(!state.ok)return Slips.message('slip','签文册暂时无法读取，请检查浏览器存储后重试。',()=>Slips.draw());
  const had=state.book.find(s=>s.date===Slips.today());
  if(had){if(!had.rank){had.rank=Slips.safeRank(had);if(Store.set('slipbook',state.book)!==true)return Slips.message('slip','签等未能保存，请检查浏览器存储后重试。',()=>Slips.draw())}
   Game.ui.toast('今日已求，明日再来');Slips.show(had,true);return}
  const L=Slips.lines();
  if(!L.length)return Slips.waitForLines('slip',()=>Slips.draw());
  let h=2166136261;const d=Slips.today();for(const c of 'slip-'+d)h=Math.imul(h^c.charCodeAt(0),16777619);
  const line=L[(h>>>0)%L.length];
  const rec={date:d,ch:line.ch,text:line.text,rank:Slips.rankOf(d)};
  const b=state.book;b.push(rec);if(Store.set('slipbook',b)!==true)return Slips.message('slip','纸签未能保存，请检查浏览器存储后重试。',()=>Slips.draw());
  Sfx.chime&&Sfx.chime();Slips.show(rec,false);Game.renderBag&&Game.renderBag();
 },
 show(rec,again){
  Slips.ready('slip');GameHTML.into($('slipText')).value=[...rec.text].map(c=>'<span>'+Slips.escape(c)+'</span>').join('');
  $('slipCh').textContent='《道德经》第 '+rec.ch+' 章'+(again?' · 今日已求，明日再来':'');
  $('slipNote').textContent=NOTE;
  Slips.fillStamp($('slipStamp'),Slips.safeRank(rec));
  $('slip').classList.remove('hidden');
 },
 renderBook(){
  const el=$('slipList'),sub=$('slipSub');if(!el)return;
  const state=Slips.bookState(),b=state.book;if(!state.ok){if(sub)sub.textContent='签文册暂时无法读取，请检查浏览器存储后重新打开。';el.textContent='原有记录未被改写。';return}
  if(sub)sub.textContent=b.length?'收过 '+b.length+' 张纸签，纸签寄语，仅供放松':'还没有求过纸签 · 去云栖小院大殿的签筒';
  GameHTML.into(el).value=b.slice().reverse().map(s=>'<div class="qline">'+Slips.badge(Slips.safeRank(s))+'「'+Slips.escape(s.text)+'」<small>《道德经》第 '+s.ch+' 章 · '+s.date+' · 仅供放松</small></div>').join('')||'<div class="qline un">在云栖小院大殿或地图「求签」入口取一张</div>';
 }
};
window.Slips=Slips;
})();
