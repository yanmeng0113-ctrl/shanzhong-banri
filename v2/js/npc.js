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
const D={NPC,open:false,lines:[],i:0,typing:false,shown:0,timer:0,readyAt:0,
 canAdvance(){return !['login','lookPicker','trip','exitConfirm','qian','slip','result','bag','map','daoGuide'].some(id=>{const el=$(id);return el&&!el.classList.contains('hidden')})},
 start(id){const n=NPC[id];if(!n)return;D.who=id;D.gift=null;
  const g=window.Dao&&Dao.giftFor(id);
  const r=g&&Dao.give(id,g);
  if(r&&r.ok){D.gift={g,isNew:r.isNew};D.lines=['（你把一份'+Dao.GOODS[g].name+'递给'+n.name+'）',...r.lines]}
  else{if(g&&r&&!r.ok)Game.ui.toast(r.reason);const k='talk_'+id,idx=Store.get(k,0);Store.set(k,idx+1);D.lines=n.talks[idx%n.talks.length]}
 D.i=0;D.open=true;D.readyAt=0;$('dlg').classList.remove('hidden');$('dlgName').textContent=n.name;
  if(n.cat)(Math.random()<.5?Sfx.meow:Sfx.purr)();D.show();Game.ui.setAct(null);Game.ui.hint('')},
 show(){const t=D.lines[D.i];D.typing=true;D.shown=0;$('dlgText').textContent='';$('dlgMore').style.visibility='hidden';clearInterval(D.timer);
  D.timer=setInterval(()=>{D.shown++;$('dlgText').textContent=t.slice(0,D.shown);if(D.shown%2===0)Sfx.type();if(D.shown>=t.length){D.done()}},45)},
 done(){clearInterval(D.timer);D.typing=false;D.readyAt=performance.now()+250;$('dlgText').textContent=D.lines[D.i];$('dlgMore').style.visibility='visible';$('dlgMore').textContent=D.i<D.lines.length-1?'▼':'■'},
 next(){if(!D.open||!D.canAdvance())return;if(D.typing){D.done();return}if(performance.now()<D.readyAt)return;D.i++;if(D.i<D.lines.length)D.show();else D.close()},
 close(){clearInterval(D.timer);D.open=false;D.closedAt=performance.now();$('dlg').classList.add('hidden');const n=NPC[D.who];if(n&&n.task)Tasks.hit(n.task);
  if(D.gift&&D.gift.isNew)setTimeout(()=>Game.ui.toast('赠礼图鉴 +1 · <b>'+n.name+'</b> 收下了'+Dao.GOODS[D.gift.g].name),300);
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
