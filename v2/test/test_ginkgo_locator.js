// 定位圈条件的离线测试；真实遮挡、像素和视觉效果须浏览器验收。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx={Phaser:{Scene:class{}}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/world.js'),'utf8')+'\nthis.ginkgoCoversHero=ginkgoCoversHero;',ctx);
const pixels=new Uint8ClampedArray(480*856*4),mask={width:480,height:856,data:pixels};
function paint(x,y,a=255){pixels[(y*480+x)*4+3]=a}
test('树前景足够遮住角色且位于前景后方时显示定位圈',()=>{
 for(const [dx,dy] of [[-8,-34],[0,-34],[8,-34]])paint(274+dx,465+dy);
 assert.equal(ctx.ginkgoCoversHero(mask,{x:274,y:465},510),true);
});
test('人物走到树前、远离树或透明处时不显示',()=>{
 assert.equal(ctx.ginkgoCoversHero(mask,{x:274,y:510},510),false);
 assert.equal(ctx.ginkgoCoversHero(mask,{x:30,y:480},510),false);
 assert.equal(ctx.ginkgoCoversHero(mask,{x:274,y:465},400),false);
 assert.equal(ctx.ginkgoCoversHero(null,{x:274,y:465},510),false);
});
