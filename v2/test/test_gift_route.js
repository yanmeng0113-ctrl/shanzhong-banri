// 赠礼入口使用真实库存/配方规则，检查前置导航和制作结果的下一步选择。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('./dom-vm.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
function setup(){
 const records={inv:{herbs:{},goods:{}}},errors=new Set(),toasts=[],routes=[],els={};
 const node=()=>({children:[],dataset:{},textContent:'',hidden:true,style:{},classList:{hidden:true,contains(k){return k==='hidden'&&this.hidden},add(k){if(k==='hidden')this.hidden=true},remove(k){if(k==='hidden')this.hidden=false}},replaceChildren(){this.children=[]},appendChild(e){this.children.push(e)},setAttribute(){}});
 const el=id=>els[id]||(els[id]=node());
 const Store={P:new URLSearchParams('date=2026-12-13'),localDate:()=> '2026-12-13',shanghaiHour:()=>12,
  read(k){return errors.has(k)?{ok:false}:k in records?{ok:true,found:true,value:structuredClone(records[k])}:{ok:true,found:false}},
  get(k,d){const r=this.read(k);return r.ok&&r.found?r.value:d},set(k,v){records[k]=structuredClone(v);return true}};
 const c={window:{},document:{getElementById:el,createElement:node},Phaser:{Scene:class{}},Store,Robe:{days:3},Tasks:{today:()=> '2026-12-13'},Sfx:{ui(){}},console};
 vm.createContext(c);for(const name of ['maps','minimap','hut','dao']){vm.runInContext(read(name),c);Object.assign(c,c.window)}
 vm.runInContext(read('main').split('window.Game=Game;')[0]+'window.Game=Game;',c);const game=c.window.Game;c.Game=game;c.window.__world={mapId:'foot'};game.started=true;
 game.ui.toast=s=>toasts.push(s);game.beginGuide=(...a)=>routes.push(a);game.endMinigame=()=>{game.mg=null};
 return{c,game,records,errors,toasts,routes,el};
}
test('新存档赠礼任务无材料时带去药圃，已有材料时带去丹房',()=>{
 const x=setup();x.game.goTask('gift');assert.deepEqual(x.routes[0],['dao','herb','gift',null]);
 x.records.inv.herbs={mint:1,ju:1,ai:1,jyh:1};x.game.goTask('gift');assert.deepEqual(x.routes[1],['dao','dan','gift',null]);assert.match(x.toasts.at(-1),/四味香囊/);
});
test('初始草药已领完且材料不足，仍有可执行药圃路线且不承诺再领一次',()=>{
 const x=setup();x.records.herb_starter=1;x.game.goTask('gift');assert.deepEqual(x.routes[0].slice(0,2),['dao','herb']);assert.doesNotMatch(x.toasts.join(''),/赠送.*各一份|首次.*领取/);
});
test('有成品时沿现有跨图路线去朋友身边，可选择指定朋友',()=>{
 const x=setup();x.records.inv.goods={tea_mint:1};x.game.goTask('gift');assert.deepEqual(x.routes[0],['outer','npc:zhiliao','gift','zhiliao']);
 x.game.goTask('gift','master');assert.deepEqual(x.routes[1],['east','npc:master','gift','master']);assert.equal(x.records.inv.goods.tea_mint,1);
});
test('某朋友已经收过同一件时选择另一位，不修改赠礼记录',()=>{
 const x=setup();x.records.inv.goods={tea_mint:1};x.records.giftbook={'zhiliao:tea_mint':'2026-12-12'};x.game.goTask('gift');assert.deepEqual(x.routes[0],['east','npc:master','gift','master']);assert.equal(x.records.inv.goods.tea_mint,1);
});
test('小屋预留的唯一成品不可被任务带路当成可赠库存',()=>{
 const x=setup();x.records.inv.goods={tea_mint:1};assert.equal(x.c.Hut.place('tea_mint',1,1).ok,true);x.game.goTask('gift');assert.deepEqual(x.routes[0].slice(0,2),['dao','herb']);assert.equal(x.records.inv.goods.tea_mint,1);
});
test('库存/图鉴读取失败保留原数据，不伪装空库存继续带路',()=>{
 for(const key of ['inv','giftbook']){const x=setup();x.records.inv.goods={tea_mint:1};x.errors.add(key);const before=structuredClone(x.records);x.game.goTask('gift');assert.equal(x.routes.length,0);assert.match(x.toasts.at(-1),/无法读取/);assert.deepEqual(x.records,before)}
});
test('十五种赠礼组合已经齐全时说明原因，不引导重复制作或伪造完成',()=>{
 const x=setup();x.records.inv.giftbook={};for(const n of Object.keys(x.c.Dao.GIFT_NPC))for(const g of Object.keys(x.c.Dao.GOODS))x.records.inv.giftbook[n+':'+g]='2026-12-12';x.records.inv.herbs={mint:9,ju:9,ai:9,jyh:9};
 const before=structuredClone(x.records);x.game.goTask('gift');assert.equal(x.routes.length,0);assert.match(x.toasts.at(-1),/已收齐/);assert.deepEqual(x.records,before);
});
test('制成品结果允许选择对象，点击只导航、暂不赠出，旧结果回调失效',()=>{
 const x=setup();x.records.inv.goods={tea_mint:1};x.game.mg='dan';x.el('result').classList.remove('hidden');x.game.ui.renderResultActions({gift:'tea_mint'});
 assert.equal(x.el('resActions').children.length,3);assert.equal(x.el('resClose').textContent,'先收好');const button=x.el('resActions').children.find(b=>b.dataset.friend==='master');
 button.onclick({stopPropagation(){}});assert.deepEqual(x.routes[0],['east','npc:master','gift','master']);assert.equal(x.records.inv.goods.tea_mint,1);assert.equal(x.game.mg,null);
 button.onclick({stopPropagation(){}});assert.equal(x.routes.length,1);
});
test('先收好或高层退出确认不会触发隐藏结果里的送礼导航',()=>{
 const x=setup();x.records.inv.goods={tea_mint:1};x.el('result').classList.remove('hidden');x.game.ui.renderResultActions({gift:'tea_mint'});const button=x.el('resActions').children[0];
 x.el('exitConfirm').classList.remove('hidden');button.onclick({stopPropagation(){}});assert.equal(x.routes.length,0);assert.equal(x.records.inv.goods.tea_mint,1);
 x.el('exitConfirm').classList.add('hidden');x.game.ui.closeResult();button.onclick({stopPropagation(){}});assert.equal(x.routes.length,0);assert.equal(x.records.inv.goods.tea_mint,1);
});
test('丹房按需加载覆盖全部真实配方的成品纹理',()=>{
 const x=setup(),files=vm.runInContext('activityAssets("dan")',x.c),keys=new Set(files.map(f=>f.key));for(const g of Object.values(x.c.Dao.GOODS))assert.equal(keys.has(g.tex),true,g.name+'成品纹理必须先加载');
 for(const f of files)assert.equal(fs.existsSync(path.join(__dirname,'..',f.url)),true,'真实素材存在：'+f.url);
});
