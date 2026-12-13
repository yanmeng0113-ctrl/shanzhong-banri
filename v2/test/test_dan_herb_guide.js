const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('./dom-vm.cjs'),path=require('node:path');
function setup(starter){
 let info='',buttons=[],ended=0,destination=null,blocked=false;
 const c={Phaser:{Scene:class{}},Store:{read:()=>starter},Dao:{GOODS:{bag:{name:'香囊',tex:'spr_bag',need:{mint:1},desc:''}},HERBS:{mint:{name:'薄荷'}},readInventory:()=>({herbs:{},goods:{}})},Game:{mg:'dan',ui:{mgInfo:s=>info=s,mgBtns:b=>buttons=b,blocked:()=>blocked},endMinigame(){ended++;this.mg=null},goGuidedHot:(map,id)=>destination=[map,id]}};
 vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/dan.js'),'utf8')+'\nglobalThis.DanScene=DanScene',c);
 const d=new c.DanScene();d.state='pick';d.sel='bag';d.pick={style:{},innerHTML:'',scrollTop:0,querySelectorAll:()=>[]};
 return{d,c,block:value=>blocked=value,get info(){return info},get buttons(){return buttons},get ended(){return ended},get destination(){return destination}};
}
test('新访客缺材显示领取草药线索和带路入口',()=>{
 const x=setup({ok:true,found:false});x.d.draw();assert.match(x.info,/首次.*药圃/);assert(x.buttons.some(b=>b.id==='herb'));
 x.d.button('herb');assert.deepEqual(x.destination,['dao','herb']);assert.equal(x.ended,0,'由统一旅行入口处理活动退出，不提前跳过守卫');
});
test('已领草药和读取异常不虚称可领取，仍可去药圃',()=>{
 for(const marker of [{ok:true,found:true,value:1},{ok:false}]){const x=setup(marker);x.d.draw();assert.doesNotMatch(x.info,/首次.*药圃/);assert(x.buttons.some(b=>b.id==='herb'))}
});
test('退出确认或结果卡遮挡时丹房旧按钮不能结束活动或导航',()=>{
 const x=setup({ok:true,found:false});x.block(true);x.d.button('herb');assert.equal(x.destination,null);assert.equal(x.ended,0);assert.equal(x.c.Game.mg,'dan');
 x.block(false);x.c.Game.mg='copy';x.d.button('herb');assert.equal(x.destination,null);assert.equal(x.ended,0);
});
test('药圃到丹房的按钮尊重模态层和存档读取失败，合法时委托原旅行入口',()=>{
 const x=setup({ok:true,found:false});vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/herb.js'),'utf8')+'\nglobalThis.HerbScene=HerbScene',x.c);
 const herb=new x.c.HerbScene();x.c.Game.mg='herb';x.block(true);herb.button('dan');assert.equal(x.destination,null);assert.equal(x.ended,0);
 x.block(false);herb.storageError=true;herb.button('dan');assert.equal(x.destination,null);herb.storageError=false;herb.button('dan');assert.deepEqual(x.destination,['dao','dan']);assert.equal(x.ended,0);
});
