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
const D={HERBS,GOODS,GIFT_NPC,
 today(){return Store.P.get('date')||Store.localDate()},
 hour(){const q=Store.P.get('hour');return q!==null&&q!==''?+q:Store.shanghaiHour()},
 isNight(){const h=D.hour();return h>=19||h<5},
 inv(){return Store.get('inv',{herbs:{},goods:{}})},
 add(kind,id,n=1){const v=D.inv();v[kind][id]=(v[kind][id]||0)+n;if(v[kind][id]<=0)delete v[kind][id];Store.set('inv',v);Game.renderBag&&Game.renderBag()},
 count(kind,id){return D.inv()[kind][id]||0},
 // 药圃：三块地，种下当天是幼苗（浇过水显得更精神），本地日期过了一天就能收
 plots(){return Store.get('plots',[null,null,null])},
 setPlots(p){Store.set('plots',p)},
 plotStage(p){if(!p)return'empty';return D.today()>p.date?'ready':(p.water?'young':'seed')},
 canWild(){return Store.get('wild_date','')!==D.today()},
 wild(){const ids=Object.keys(HERBS);const id=ids[Math.floor(Math.random()*ids.length)];Store.set('wild_date',D.today());D.add('herbs',id,1);return id},
 // 星图
 xiu:null,lit(){return Store.get('stars',[])},light(n){const a=D.lit();if(!a.includes(n)){a.push(n);Store.set('stars',a)}return a.length},
 // 赠礼图鉴：每位 NPC × 每种成品各一条
 gifts(){return Store.get('giftbook',{})},
 giftFor(npc){if(!GIFT_NPC[npc])return null;const v=D.inv().goods,b=D.gifts();return Object.keys(GOODS).find(k=>v[k]>0&&!b[npc+':'+k])||null},
 give(npc,g){D.add('goods',g,-1);const b=D.gifts(),k=npc+':'+g,isNew=!b[k];if(isNew){b[k]=D.today();Store.set('giftbook',b)}Tasks.hit('gift');return{lines:REACT[npc](g),isNew}},
 // 每日一句：按日期取《道德经》一句（只当寄语）
 daily:null,
 qianIdx(date){let h=2166136261;for(const c of 'qx-'+date)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)%D.daily.lines.length},
 qianToday(){if(!D.daily)return null;const L=D.daily.lines[D.qianIdx(D.today())];return L},
 showQian(){const L=D.qianToday();if(!L)return;const rec={date:D.today(),ch:L.ch,text:L.text,rank:Slips.rankOf(D.today())};Store.set('qian',rec);
  $('qianText').innerHTML=[...L.text].map(c=>'<span>'+c+'</span>').join('');$('qianCh').textContent='《道德经》第 '+L.ch+' 章';
  const qn=$('qianNote');if(qn)qn.textContent='纸签寄语，仅供放松。每天按日期换一句。';
  Slips.fillStamp($('qianStamp'),Slips.safeRank(rec));
  $('qian').classList.remove('hidden');Sfx.qin&&Sfx.qin(196,{vol:.16});Tasks.hit('qian');Game.renderBag&&Game.renderBag()},
 renderTab(){const v=D.inv(),n=Object.values(v.herbs).reduce((a,b)=>a+b,0);
  const herb=Object.entries(HERBS).map(([k,h])=>'<div class="it'+(v.herbs[k]?'':' un')+'"><img src="assets/spr/'+h.tex.slice(4)+'.png"><b>'+h.name+'</b><small>× '+(v.herbs[k]||0)+'</small></div>').join('');
  const goods=Object.entries(GOODS).map(([k,g])=>'<div class="it'+(v.goods[k]?'':' un')+'"><img src="assets/spr/'+g.tex.slice(4)+'.png"><b>'+g.name+'</b><small>× '+(v.goods[k]||0)+'</small></div>').join('');
  const lit=D.lit();let stars='';if(D.xiu)stars=D.xiu.groups.map(g=>'<div class="xg"><b>'+g.dir+g.xiang+'</b> '+g.xiu.map(x=>'<span class="'+(lit.includes(x)?'on':'')+'">'+x+'</span>').join('')+'</div>').join('');
  const b=D.gifts();const gift=Object.entries(GIFT_NPC).map(([id,nm])=>'<div class="gr"><b>'+nm+'</b>'+Object.entries(GOODS).map(([k,g])=>'<span class="'+(b[id+':'+k]?'on':'')+'">'+(b[id+':'+k]?g.name:'？')+'</span>').join('')+'</div>').join('');
  const q=Store.get('qian',null);const qd=q&&q.date===D.today()?'<div class="qline">'+Slips.badge(Slips.safeRank(q))+'「'+q.text+'」<small>《道德经》第 '+q.ch+' 章 · 仅供放松</small></div>':'<div class="qline un">今天还没去香炉前取一句</div>';
  const gn=Object.keys(b).length,tot=Object.keys(GIFT_NPC).length*Object.keys(GOODS).length;
  $('daoBox').innerHTML='<h4>今日一句</h4>'+qd+'<h4>药材 <small>共 '+n+' 份</small></h4><div class="items">'+herb+'</div><h4>成品</h4><div class="items">'+goods+'</div>'+
   '<h4>星图 <small>已点亮 '+lit.length+' / 28 宿</small></h4>'+stars+'<h4>赠礼图鉴 <small>'+gn+' / '+tot+'</small></h4>'+gift}
};
fetch('texts/daily_lines.json').then(r=>r.json()).then(d=>D.daily=d);
fetch('texts/xiu28.json').then(r=>r.json()).then(d=>D.xiu=d);
window.Dao=D;
})();
