const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
function setup(seed={}){
 const els={},data=structuredClone(seed),writes=[];
 const element=id=>els[id]||(els[id]={textContent:'',innerHTML:'',children:[],style:{},classList:{set:new Set(['hidden']),add(k){this.set.add(k)},remove(k){this.set.delete(k)},contains(k){return this.set.has(k)},toggle(k,on){if(on===undefined)on=!this.set.has(k);on?this.set.add(k):this.set.delete(k)}},appendChild(n){this.children.push(n)},replaceChildren(){this.children=[]},setAttribute(k,v){this[k]=v},addEventListener(){}});
 const Store={read:k=>k in data?{ok:true,found:true,value:structuredClone(data[k])}:{ok:true,found:false},get:(k,d)=>k in data?structuredClone(data[k]):d,set(k,v){data[k]=structuredClone(v);writes.push(k);return true}};
 const Sfx={muted:false,musicId:'copy',recordedMusic:{label:'背景音乐 · 抄经堂',status:'playing'},MUSIC:{copy:{name:'抄经堂'},foot:{name:'山脚岔路口'}},ctx:()=>({state:'running'})};
 const c={window:{},document:{getElementById:element,createElement:()=>element('made-'+Math.random())},Phaser:{Scene:class{}},Store,Sfx,
  Tasks:{today:()=> '2026-11-17',dailyView:()=>({tasks:[],verified:true})},Sit:{summary:()=>({total:129,by:{zen:53,rain:0,jingshi:76},knownTotal:129,delta:0,unassigned:0,excess:0}),total:()=>129,by:()=>({zen:53,rain:0,jingshi:76}),fmt:n=>n+' 秒'},CopyBook:{snapshot:()=>({total:10,today:2,verified:true,pending:false})}};
 const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');vm.createContext(c);vm.runInContext(source.slice(0,source.indexOf('// —— DOM 事件 ——')),c);
 const game=c.window.Game;game.started=true;return {game,c,Sfx,Store,data,writes,element};
}
test('所有登记活动首次提示独立于会刷新的进度文本，重入不重复',()=>{
 const {game,element,data}=setup();
 const ids=Object.keys(game.MG);
 for(const id of ids){game.mg=id;game.ui.mgOpen('测试','加载中',[]);const tip=element('activityTip');assert(tip.textContent.length>5,id+' 缺少操作提示');assert.equal(tip.classList.contains('hidden'),false);game.ui.mgInfo('新的进度');assert(tip.textContent.length>5);game.ui.mgClose();assert(tip.classList.contains('hidden'));game.ui.mgOpen('测试','加载中',[]);assert(tip.classList.contains('hidden'),id+' 已显示过仍重复');game.ui.mgClose();}
 assert.equal(data.activity_tips_seen.length,ids.length);
});
test('首次提示读取失败或坏档时仍可看到操作说明且不覆盖原键',()=>{
 const x=setup({activity_tips_seen:'坏档'});x.game.mg='sweep';x.game.ui.mgOpen('扫叶','',[]);assert.match(x.element('activityTip').textContent,/按住.*拖/);assert.equal(x.data.activity_tips_seen,'坏档');assert.deepEqual(x.writes,[]);
 const y=setup();y.Store.read=()=>({ok:false});y.game.mg='fishing';y.game.ui.mgOpen('钓鱼','',[]);assert.match(y.element('activityTip').textContent,/起竿/);assert.deepEqual(y.writes,[]);
});
test('当前曲名按真实播放器状态显示并同时响应静音和失败回退',()=>{
 const {game,Sfx,element}=setup();game.ui.refreshMusic();assert.match(element('musicStatus').textContent,/抄经堂.*播放/);assert.equal(element('mgMusicStatus').textContent,element('musicStatus').textContent);
 Sfx.muted=true;game.ui.refreshMusic();assert.match(element('musicStatus').textContent,/静音/);
 Sfx.muted=false;Sfx.recordedMusic.status='loading';game.ui.refreshMusic();assert.match(element('musicStatus').textContent,/加载/);
 Sfx.recordedMusic=null;Sfx.musicError='背景音乐暂时无法播放，已切换为程序配乐';game.ui.refreshMusic();assert.match(element('musicStatus').textContent,/程序.*回退/);
 Sfx.musicId=null;Sfx.musicError=null;game.ui.refreshMusic();assert.match(element('musicStatus').textContent,/未播放/);
});
test('札记明确今日抄句、两处合计累计和来源，不改当日事件',()=>{
 const {game,element}=setup();const target=element('journalBody'),s={sitSeconds:0,fish:0,bell:0,copiesTotal:2,copies:[{text:'观自在菩萨',source:'copy'},{text:'道可道',source:'qin'}],goods:[]};game.renderJournal(target,s);const text=target.children.map(n=>n.textContent).join('\n');assert.match(text,/今日抄句 2 句/);assert.match(text,/累计抄句 10 句/);assert.match(text,/抄经堂.*观自在菩萨/);assert.match(text,/祈愿亭.*道可道/);assert.equal(s.copiesTotal,2);
});
test('静坐累计列出静室及未分地点历史差额，不写回存档',()=>{
 const {game,c,element,writes}=setup();game.renderTasks();assert.match(element('sitTotal').innerHTML,/静室 76 秒/);
 c.Sit.summary=()=>({total:129,by:{zen:53,rain:0,jingshi:0},knownTotal:53,delta:76,unassigned:76,excess:0});game.renderTasks();assert.match(element('sitTotal').innerHTML,/未分地点.*76 秒/);assert.deepEqual(writes,[]);
});
test('旧札记缺总数而保留两条真实抄句时，显示今日2句不显示0句',()=>{
 const {game,element}=setup(),target=element('journalBody');game.renderJournal(target,{sitSeconds:0,fish:0,bell:0,copiesTotal:0,copies:[{text:'观自在菩萨',source:'copy'},{text:'道可道',source:'qin'}],goods:[]});assert.match(target.children.map(n=>n.textContent).join('\n'),/今日抄句 2 句/);
});
test('程序分段练习音准确说明内容，不承诺未定档的真人唱诵',()=>{
 const c={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/chant.js'),'utf8'),c);const text=c.window.Chant.audioNote({title:'心经',placeholder:true},true);assert.match(text,/程序合成.*节奏练习/);assert.doesNotMatch(text,/制作中|先用木鱼|之后补/);
});
test('雨声使用实际mode状态，不把已播放的录音雨声显示为未播放',()=>{
 const {game,Sfx,element}=setup();Sfx.recordedMusic=null;Sfx.musicId=null;Sfx.rainStatus={mode:'recorded'};game.ui.refreshMusic();assert.match(element('mgMusicStatus').textContent,/竹林雨声.*播放/);
});
