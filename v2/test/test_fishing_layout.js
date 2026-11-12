// 量条布局的边界检查；不创建浏览器，真实渲染由 run_fishing_p2.js 验证。
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../js/fishing.js'),'utf8');
function layout(width,height,heroX,heroY){
 const ctx={Phaser:{Scene:class{}},innerWidth:width};vm.createContext(ctx);
 vm.runInContext(code+'\nglobalThis.FishingScene=FishingScene;',ctx);
 const scene=new ctx.FishingScene(),canvasHeight=height-24;
 const zoom=width>=700?width/480:width/240;
 const cam={width,height:canvasHeight,worldView:{x:0,y:486},zoom};
 scene.cameras={main:cam};scene.game={canvas:{getBoundingClientRect:()=>({left:0,top:0,right:width,bottom:canvasHeight,width,height:canvasHeight})}};
 scene.hero={x:heroX,y:heroY,displayWidth:48};scene.bar={style:{}};scene.prog={style:{}};scene.reelLabel={style:{}};
 scene.layoutReel();return {bar:scene.bar.style,prog:scene.prog.style,label:scene.reelLabel.style,heroScreen:heroX*zoom};
}
test('用户指定的三种视口中拉力条和说明在画布范围内且靠近角色',()=>{
 for(const [w,h] of [[1280,800],[390,844],[375,667]]){
  const {bar,prog,label,heroScreen}=layout(w,h,128,646);
  const x=parseFloat(bar.left),y=parseFloat(bar.top),height=parseFloat(bar.height),px=parseFloat(prog.left),ly=parseFloat(label.top);
  assert.ok(x>=0&&x+34<=w&&y>=0&&y+height<=h-24,`${w}x${h}: bar outside`);
  assert.ok(px>=0&&px+8<=w&&ly>=0,`${w}x${h}: progress or label outside`);
  assert.ok(Math.abs(x+17-heroScreen)<150,`${w}x${h}: bar too far`);
 }
});
test('角色靠近右侧时量条换到另一侧且不越界',()=>{
 const {bar,prog}=layout(375,667,225,646);
 assert.ok(parseFloat(bar.left)>=10&&parseFloat(prog.left)+8<=365);
});
