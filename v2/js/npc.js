// NPC 与对话框：逐字出现，轻触加速/翻页。角色与名字均为虚构。
(function(){
const NPC={
 zhiliao:{name:'知了',tex:'npc_monk',task:'talk_zhiliao',talks:[
  ['施主早！我叫知了——夏天总在树下背书，师兄们就这么叫我了。','院里的银杏又掉叶子啦，扫帚靠在树下，想帮忙随时来。'],
  ['钟亭那口钟可沉了。先把撞木往后拉，等它荡到最远再松手。','声音会在山谷里绕好几圈才散，我最爱听最后那一点点。'],
  ['东边有道月洞门，过去就是抄经堂，纸笔都备好了。','慢慢写，一笔一画就好，写错了也没关系。'],
  ['我刚喂过阿墨，它吃饱了就爱在池边打盹。','你要是去钓鱼，记得把鱼放回去哦，它们都是这池子的老住户。']]},
 amo:{name:'阿墨',tex:'cat_sit',cat:true,task:'talk_amo',talks:[
  ['（阿墨眯起眼睛看了你一眼）','喵——','（它把尾巴卷到爪子前，继续晒太阳）'],
  ['（阿墨蹭了蹭你的脚踝）','呼噜……呼噜……'],
  ['（阿墨盯着池子里的锦鲤，耳朵一动一动）','（看了好久，它打了个哈欠）']]},
 master:{name:'松云师父',tex:'npc_master',task:'talk_master',talks:[
  ['来了啊。山路不好走，先歇一歇再逛。','这院子不大：东边写字，池边看鱼，钟亭听风，都随你。'],
  ['抄经不在快。今天写一句，明天再写一句，字自己会稳下来。'],
  ['那口钟有些年头了。用力不必大，时候对了，声音自然就长。'],
  ['我年轻时也爱钓鱼，看一眼就放回去，它们认得回家的路。']]},
 daozhang:{name:'明溪道长',tex:'npc_daozhang',task:'talk_daozhang',talks:[
  ['山下岔路走右边，就到我们青崖小观了。地方小，随便看。','早上我在当院练一会儿八段锦，你愿意就跟着比划比划，慢一点不要紧。'],
  ['药圃里种的都是常见的草：薄荷、菊、艾草、金银花。','今天种下，等过了一天再来收。急不来的。'],
  ['收来的草药拿去丹房，可以配成茶，也可以缝成香囊。','做好了送给山那边寺里的朋友，他们会高兴的。'],
  ['天黑以后上观星台，二十八宿一宿一宿连起来，看久了就认得了。','香炉前每天放着一句《道德经》，随手带走一句，当个寄语就好。'],
  ['去祈愿亭，可以为牵挂的人点烛送纸，也可以抄一句《道德经》。']]},
};
const $=id=>document.getElementById(id);
const D={NPC,open:false,mode:'closed',session:0,actionVersion:0,actionReadyAt:0,lines:[],i:0,typing:false,shown:0,timer:0,readyAt:0,
 canAdvance(){return !document.hidden&&!['login','lookPicker','trip','exitConfirm','qian','slip','result','journal','bag','map','daoGuide'].some(id=>{const el=$(id);return el&&!el.classList.contains('hidden')})},
 actionContainer(){const el=$('dlgActions');return el&&typeof el.replaceChildren==='function'&&typeof el.appendChild==='function'&&typeof document.createElement==='function'?el:null},
 clearActions(){D.actionVersion++;const el=D.actionContainer();if(el)el.replaceChildren()},
 actions(items){D.clearActions();const el=D.actionContainer();if(!el)return;
  const session=D.session,version=D.actionVersion;
  for(const [label,run,tone] of items){const b=document.createElement('button');b.type='button';b.textContent=label;if(tone)b.className=tone;
   // 对话框本身在 pointerdown 翻页；按钮只能执行自己明确标出的操作。
   b.addEventListener('pointerdown',e=>e.stopPropagation());
   b.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();e.stopPropagation();if(!e.repeat)b.click()});
   b.addEventListener('click',e=>{e.stopPropagation();if(!D.open||D.session!==session||D.actionVersion!==version)return;run()});el.appendChild(b)}
  const first=el.firstElementChild;if(first&&first.focus)first.focus({preventScroll:true})},
 takeAction(modes){if(!D.open||!modes.includes(D.mode)||!D.canAdvance()||performance.now()<D.actionReadyAt)return false;
  D.actionReadyAt=performance.now()+250;return true},
 start(id){const n=NPC[id];if(!n||!D.canAdvance())return;clearInterval(D.timer);D.session++;D.who=id;D.gift=null;D.lines=[];
  D.i=0;D.open=true;D.typing=false;D.readyAt=0;D.actionReadyAt=0;$('dlg').classList.remove('hidden');$('dlgName').textContent=n.name;
  if(n.cat)(Math.random()<.5?Sfx.meow:Sfx.purr)();Game.ui.setAct(null);Game.ui.hint('');
  if(window.Dao&&Dao.GIFT_NPC&&Object.prototype.hasOwnProperty.call(Dao.GIFT_NPC,id)&&D.actionContainer()){
   D.actionReadyAt=performance.now()+250;D.renderChoices()
  }else D.beginChat()},
 renderChoices(){D.mode='choices';D.typing=false;clearInterval(D.timer);$('dlgText').textContent='想和'+NPC[D.who].name+'做些什么？';$('dlgMore').style.visibility='hidden';
  D.actions([['聊一聊',()=>D.chooseChat()],['送一件东西',()=>D.chooseGifts()],['先告辞',()=>D.leave(),'secondary']])},
 showChoices(){if(!D.takeAction(['gifts']))return false;D.renderChoices();return true},
 chooseChat(){if(!D.takeAction(['choices']))return false;D.beginChat();return true},
 beginChat(){const n=NPC[D.who],k='talk_'+D.who,idx=Store.get(k,0);Store.set(k,idx+1);D.beginLines('chat',n.talks[idx%n.talks.length])},
 chooseGifts(){if(!D.takeAction(['choices','gifts']))return false;D.renderGifts();return true},
 renderGifts(){D.mode='gifts';D.typing=false;clearInterval(D.timer);$('dlgMore').style.visibility='hidden';const options=Dao.giftOptions(D.who),items=[];
  if(options===null){$('dlgText').textContent='赠礼清单暂时无法读取，原记录已保留。请稍后重试。';items.push(['重试',()=>D.chooseGifts()])}
  else if(!options.length)$('dlgText').textContent='暂时没有可送给'+NPC[D.who].name+'的成品。可以去丹房做茶或香囊；已摆进小屋或已送过的成品不会列入这里。';
  else{$('dlgText').textContent='选一件送给'+NPC[D.who].name+'，每次送出一份。';for(const g of options)items.push(['送出'+Dao.GOODS[g].name+' ×1',()=>D.chooseGift(g),'primary'])}
  items.push(['返回',()=>D.showChoices(),'secondary'],['先告辞',()=>D.leave(),'secondary']);D.actions(items)},
 chooseGift(g){if(!D.takeAction(['gifts']))return false;
  // 展开清单以后库存或小屋摆放仍可能变化，唯一提交入口会再次校验。
  const r=Dao.give(D.who,g);if(!r.ok){Game.ui.toast(r.reason);D.renderGifts();return false}
  D.gift={g,isNew:r.isNew};D.beginLines('gift',['（你把一份'+Dao.GOODS[g].name+'递给'+NPC[D.who].name+'）',...r.lines]);return true},
 leave(){if(!D.takeAction(['choices','gifts']))return false;D.close();return true},
 beginLines(mode,lines){D.mode=mode;D.lines=lines;D.i=0;D.readyAt=0;D.clearActions();const dlg=$('dlg');if(dlg.focus)dlg.focus({preventScroll:true});D.show()},
 show(){const t=D.lines[D.i];D.typing=true;D.shown=0;$('dlgText').textContent='';$('dlgMore').style.visibility='hidden';clearInterval(D.timer);
  D.timer=setInterval(()=>{D.shown++;$('dlgText').textContent=t.slice(0,D.shown);if(D.shown%2===0)Sfx.type();if(D.shown>=t.length){D.done()}},45)},
 done(){clearInterval(D.timer);D.typing=false;D.readyAt=performance.now()+250;$('dlgText').textContent=D.lines[D.i];$('dlgMore').style.visibility='visible';$('dlgMore').textContent=D.i<D.lines.length-1?'▼':'■'},
 next(){if(!D.open||!['chat','gift'].includes(D.mode)||!D.canAdvance()||performance.now()<D.actionReadyAt)return;if(D.typing){D.done();return}if(performance.now()<D.readyAt)return;D.i++;if(D.i<D.lines.length)D.show();else D.close(true)},
 close(completed=false){if(!D.open)return;clearInterval(D.timer);const n=NPC[D.who],session=D.session,gift=D.gift,name=n&&n.name,goods=gift&&Dao.GOODS[gift.g].name;
  if(completed&&D.mode==='chat'&&n&&n.task)Tasks.hit(n.task);D.open=false;D.mode='closed';D.typing=false;D.closedAt=performance.now();D.clearActions();$('dlg').classList.add('hidden');
  if(gift&&gift.isNew)setTimeout(()=>{if(D.session===session&&!D.open&&Game.started!==false)Game.ui.toast('赠礼图鉴 +1 · <b>'+name+'</b> 收下了'+goods)},300);
  const w=window.__world;if(w)w.hot=null}
};
function keyTargetBlocked(el){
 if(!el)return false;
 const tag=(el.tagName||'').toUpperCase();
 if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||tag==='BUTTON')return true;
 return !!el.isContentEditable;
}
function onKey(e){
 if(!D.open||e.repeat||e.defaultPrevented)return;
 if(e.key!=='Enter'&&e.key!==' '&&e.key!=='e'&&e.key!=='E')return;
 if(keyTargetBlocked(e.target))return;
 e.preventDefault();
 D.next();
}
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('keydown',onKey);
window.Dialog=D;
})();
