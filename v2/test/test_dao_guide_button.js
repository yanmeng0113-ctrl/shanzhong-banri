// 道观首次引导：前两步按钮是「下一步」，最后一步是「开始」，点后关闭并记为已看过。不依赖浏览器。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8');

function setup(){
 const els={},saved=[];
 const element=id=>els[id]||(els[id]={textContent:'',hidden:true,classList:{
  add(v){if(v==='hidden')els[id].hidden=true},remove(v){if(v==='hidden')els[id].hidden=false},toggle(){},contains(v){return v==='hidden'&&els[id].hidden}},
  addEventListener(){}});
 const context={window:{},document:{getElementById:element},Phaser:{Scene:class{}},Mini:{init(){}},Panorama:{init(){}},Sfx:{ui(){}},
  Store:{set:(k,v)=>saved.push([k,v]),get:(k,d)=>d},console};
 vm.createContext(context);vm.runInContext(source.slice(0,source.indexOf("$('btnMap').onclick=")),context);
 return {game:context.window.Game,els,saved};
}

test('第 1、2 步按钮是「下一步」，第 3 步是「开始」',()=>{
 const {game,els}=setup();
 game.daoGuide(0);assert.equal(els.daoNext.textContent,'下一步');assert.equal(els.daoGn.textContent,'1 / 3');
 game.daoGuide(1);assert.equal(els.daoNext.textContent,'下一步');assert.equal(els.daoGn.textContent,'2 / 3');
 game.daoGuide(2);assert.equal(els.daoNext.textContent,'开始');assert.equal(els.daoGn.textContent,'3 / 3');
});

test('点「开始」后引导关闭并记为已看过；跳过同样记录',()=>{
 const {game,els,saved}=setup();
 game.daoGuide(2);assert.equal(els.daoGuide.hidden,false);
 els.daoNext.onclick();
 assert.equal(els.daoGuide.hidden,true);assert.deepEqual(saved,[['dao_guide',1]]);
 saved.length=0;game.daoGuide(0);els.daoSkip.onclick();
 assert.equal(els.daoGuide.hidden,true);assert.deepEqual(saved,[['dao_guide',1]]);
});

test('从第 3 步重新回到第 1 步时按钮文字恢复为「下一步」',()=>{
 const {game,els}=setup();game.daoGuide(2);game.daoGuide(0);
 assert.equal(els.daoNext.textContent,'下一步');
});
