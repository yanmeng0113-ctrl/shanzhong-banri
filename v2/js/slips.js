// 云栖小院大殿纸签：每天一张，签文取已校验的《道德经》原文短句，只当寄语。
// 右上角签等印章只可能是「吉」「小吉」「大吉」，按北京日期+昵称确定，当天再求不变；不做预测、不论运势。
(function(){
const $=id=>document.getElementById(id);
const RANKS=['吉','小吉','大吉'];
const NOTE='纸签寄语，仅供放松。每天一张。';
const Slips={
 today(){return Store.P.get('date')||Store.localDate()},
 book(){return Store.get('slipbook',[])},
 todaySlip(){const d=Slips.today();return Slips.book().find(s=>s.date===d)||null},
 lines(){return (Dao.daily&&Dao.daily.lines)||[]},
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
  el.innerHTML=[...r].map(c=>'<i>'+c+'</i>').join('');
 },
 badge(rank){
  const r=RANKS.indexOf(rank)>=0?rank:'吉';
  return '<span class="stamp-mini '+(r.length===1?'one':'two')+'" aria-label="签等 '+r+'">'+[...r].map(c=>'<i>'+c+'</i>').join('')+'</span>';
 },
 draw(){
  const had=Slips.todaySlip();
  if(had){if(!had.rank){had.rank=Slips.safeRank(had);Store.set('slipbook',Slips.book())}Game.ui.toast('今日已求，明日再来');Slips.show(had,true);return}
  const L=Slips.lines();
  if(!L.length){Game.ui.toast('签文还在备着，稍后再来');return}
  let h=2166136261;const d=Slips.today();for(const c of 'slip-'+d)h=Math.imul(h^c.charCodeAt(0),16777619);
  const line=L[(h>>>0)%L.length];
  const rec={date:d,ch:line.ch,text:line.text,rank:Slips.rankOf(d)};
  const b=Slips.book();b.push(rec);Store.set('slipbook',b);
  Sfx.chime&&Sfx.chime();Slips.show(rec,false);Game.renderBag&&Game.renderBag();
 },
 show(rec,again){
  $('slipText').innerHTML=[...rec.text].map(c=>'<span>'+c+'</span>').join('');
  $('slipCh').textContent='《道德经》第 '+rec.ch+' 章'+(again?' · 今日已求，明日再来':'');
  $('slipNote').textContent=NOTE;
  Slips.fillStamp($('slipStamp'),Slips.safeRank(rec));
  $('slip').classList.remove('hidden');
 },
 renderBook(){
  const el=$('slipList'),sub=$('slipSub');if(!el)return;
  const b=Slips.book();
  if(sub)sub.textContent=b.length?'收过 '+b.length+' 张纸签，纸签寄语，仅供放松':'还没有求过纸签 · 去云栖小院大殿的签筒';
  el.innerHTML=b.slice().reverse().map(s=>'<div class="qline">'+Slips.badge(Slips.safeRank(s))+'「'+s.text+'」<small>《道德经》第 '+s.ch+' 章 · '+s.date+' · 仅供放松</small></div>').join('')||'<div class="qline un">在云栖小院大殿或地图「求签」入口取一张</div>';
 }
};
window.Slips=Slips;
})();
