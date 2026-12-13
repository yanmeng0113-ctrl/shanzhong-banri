// 制作结果的装饰图只跟随本次结果，过期图片请求不得复活旧图或改变游戏记录。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
function setup(){
 const nodes=new Map(),writes=[];
 class Node{
  constructor(tag='DIV'){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.textContent='';this.innerHTML='';this.hidden=true;this.naturalWidth=0;
   const classes=new Set(['hidden']);this.classList={add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v)}}
  replaceChildren(...children){this.children=children}
  appendChild(child){this.children.push(child);return child}
  get firstElementChild(){return this.children[0]||null}
  querySelector(selector){return selector==='img'?this.children.find(n=>n.tagName==='IMG')||null:null}
  removeAttribute(name){delete this.attributes[name]}
  getAttribute(name){return this.attributes[name]??null}
  set src(value){this.attributes.src=value}
  get src(){return this.attributes.src||''}
 }
 const el=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id)};
 el('resArtwork').appendChild(new Node('IMG'));
 const c={window:{},document:{getElementById:el,createElement:tag=>new Node(tag.toUpperCase())},Phaser:{Scene:class{}},
  Store:{P:new URLSearchParams(),read:()=>({ok:true,found:false}),set:(k,v)=>{writes.push([k,v]);return true}},
  Tasks:{today:()=> '2026-12-13',dailyView:()=>({verified:true,tasks:[]})},console};
 vm.createContext(c);vm.runInContext(read('dao'),c);c.Dao=c.window.Dao;
 vm.runInContext(read('main').split('window.Game=Game;')[0]+'window.Game=Game;',c);const game=c.window.Game;c.Game=game;game.renderBag=()=>{};game.renderTasks=()=>{};
 const craft=gift=>game.ui.result({ok:true,why:'做好一份成品',gift,taskId:'dan'});
 const image=()=>el('resArtwork').firstElementChild;
 const load=img=>{img.naturalWidth=22;img.onload?.()};
 return {c,game,el,craft,image,load,writes};
}

test('五种真实制作结果选择现有茶杯或香囊素材，加载成功才显示且不写游戏记录',()=>{
 const x=setup();
 for(const [gift,asset] of [['tea_mint','p_tea'],['tea_ju','p_tea'],['tea_jyh','p_tea'],['sachet_ai','p_sachet'],['sachet_mix','p_sachet']]){
  x.craft(gift);const img=x.image();assert.equal(img.src,'assets/spr/'+asset+'.png');assert.equal(img.alt,'');assert.equal(img.hidden,true);assert.equal(x.el('resArtwork').hidden,true);
  assert.equal(x.el('result').dataset.kind,'crafted');x.load(img);assert.equal(img.hidden,false);assert.equal(x.el('resArtwork').hidden,false);
 }
 assert.deepEqual(x.writes,[]);
});

test('普通结果、未知成品与对象原型名清理旧图及制作标记',()=>{
 const x=setup();
 for(const gift of [undefined,'unknown','toString','__proto__']){
  x.craft('tea_mint');const old=x.image();x.load(old);x.game.ui.result({ok:true,why:'另一件小事',gift});
  assert.equal(x.el('resArtwork').hidden,true);assert.equal(old.hidden,true);assert.equal(old.getAttribute('src'),null);
  assert.equal(x.el('result').dataset.kind,undefined);assert.equal(x.el('resWhy').textContent,'另一件小事');
 }
 assert.deepEqual(x.writes,[]);
});

test('快速切换茶与香囊创建独立节点，旧 load 或 error 不能显示、隐藏或清空新图',()=>{
 const x=setup();x.craft('tea_mint');const old=x.image(),oldLoad=old.onload,oldError=old.onerror;
 x.craft('sachet_mix');const current=x.image();assert.notEqual(old,current);assert.equal(old.getAttribute('src'),null);
 old.naturalWidth=22;oldLoad();assert.equal(x.el('resArtwork').hidden,true,'旧图完成不应揭开新结果');
 x.load(current);oldError();oldLoad();assert.equal(x.el('resArtwork').hidden,false);assert.equal(current.hidden,false);assert.equal(current.src,'assets/spr/p_sachet.png');
});

test('关闭结果清空来源与处理器，延迟 load 不得复活；再次打开普通结果仍无残影',()=>{
 const x=setup();x.craft('tea_mint');const old=x.image(),oldLoad=old.onload;x.game.ui.closeResult();
 assert.equal(x.el('result').classList.contains('hidden'),true);assert.equal(old.getAttribute('src'),null);assert.equal(old.onload,null);assert.equal(old.onerror,null);assert.equal(x.el('result').dataset.kind,undefined);
 old.naturalWidth=22;oldLoad();assert.equal(x.el('resArtwork').hidden,true);
 x.game.ui.result({ok:false,title:'起身了',why:'本次静坐 4 秒',leave:true});oldLoad();assert.equal(x.el('resArtwork').hidden,true);assert.equal(x.game._resultLeave,true);
});

test('当前图片加载失败隐藏并清空，迟到成功不得复活，之后新制作仍可正常展示',()=>{
 const x=setup();x.craft('tea_ju');const bad=x.image(),lateLoad=bad.onload,oldError=bad.onerror;oldError();
 assert.equal(x.el('resArtwork').hidden,true);assert.equal(bad.getAttribute('src'),null);bad.naturalWidth=22;lateLoad();assert.equal(x.el('resArtwork').hidden,true);
 x.craft('sachet_ai');const next=x.image();x.load(next);oldError();assert.equal(x.el('resArtwork').hidden,false);assert.equal(next.src,'assets/spr/p_sachet.png');assert.deepEqual(x.writes,[]);
});

test('结果页成品图在标题后且为默认隐藏的装饰，不重复朗读成品名称',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.match(html,/<div class="qh" id="resTitle">[\s\S]*?<div id="resArtwork" aria-hidden="true" hidden><img alt="" hidden><\/div>\s*<div id="resWhy">/);
});
