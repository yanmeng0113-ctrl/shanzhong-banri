// 云栖小院大殿纸签：每天一张，签文取已校验的《道德经》原文短句，只当寄语，不算命、不论吉凶。
(function(){
const $=id=>document.getElementById(id);
const Slips={
 today(){return Store.P.get('date')||Store.localDate()},
 book(){return Store.get('slipbook',[])},
 todaySlip(){const d=Slips.today();return Slips.book().find(s=>s.date===d)||null},
 lines(){return (Dao.daily&&Dao.daily.lines)||[]},
 draw(){
  const had=Slips.todaySlip();
  if(had){Game.ui.toast('今日已求，明日再来');Slips.show(had,true);return}
  const L=Slips.lines();
  if(!L.length){Game.ui.toast('签文还在备着，稍后再来');return}
  let h=2166136261;const d=Slips.today();for(const c of 'slip-'+d)h=Math.imul(h^c.charCodeAt(0),16777619);
  const line=L[(h>>>0)%L.length];
  const rec={date:d,ch:line.ch,text:line.text};
  const b=Slips.book();b.push(rec);Store.set('slipbook',b);
  Sfx.chime&&Sfx.chime();Slips.show(rec,false);Game.renderBag&&Game.renderBag();
 },
 show(rec,again){
  $('slipText').innerHTML=[...rec.text].map(c=>'<span>'+c+'</span>').join('');
  $('slipCh').textContent='《道德经》第 '+rec.ch+' 章'+(again?' · 今日已求，明日再来':'');
  $('slipNote').textContent='纸签寄语，不算命、不论吉凶。每天一张。';
  $('slip').classList.remove('hidden');
 },
 renderBook(){
  const el=$('slipList'),sub=$('slipSub');if(!el)return;
  const b=Slips.book();
  if(sub)sub.textContent=b.length?'收过 '+b.length+' 张纸签，只当寄语，不论吉凶':'还没有求过纸签 · 去云栖小院大殿的签筒';
  el.innerHTML=b.slice().reverse().map(s=>'<div class="qline">「'+s.text+'」<small>《道德经》第 '+s.ch+' 章 · '+s.date+' · 只当寄语</small></div>').join('')||'<div class="qline un">在云栖小院大殿或地图「求签」入口取一张</div>';
 }
};
window.Slips=Slips;
})();
