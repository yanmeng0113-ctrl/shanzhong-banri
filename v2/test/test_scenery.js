const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {EventEmitter}=require('node:events');
const src=fs.readFileSync(__dirname+'/../js/ambient-fx.js','utf8');
function sample(mapId,{fail=false,reduced=false}={}){
 const media={matches:reduced},document={hidden:false},preview=new Map(),textures=new Set(),objects=[];
 const root={matchMedia:()=>media};let redraws=0,uploads=0,warnings=0;
 const scene={mapId,events:new EventEmitter(),textures:{
  createCanvas(key){
   textures.add(key);
   return {context:{createRadialGradient:()=>({addColorStop(){}}),fillRect(){}},
    refresh(){uploads++;if(fail)throw Error('canvas unavailable')}};
  },
  exists:key=>key==='spr_leaf_ginkgo'||textures.has(key),remove:key=>textures.delete(key)
 }};
 function make(type,x,y,value){
  const o={scene,type,x,y,value,visible:true,
   setOrigin(){return this},setDepth(v){this.depth=v;return this},setAlpha(){return this},setScale(){return this},setAngle(){return this},
   setVisible(v){this.visible=v},clear(){redraws++},fillStyle(){},fillRect(){},destroy(){delete this.scene}};
  objects.push(o);return o;
 }
 scene.add={image:(...args)=>make('image',...args),text:(...args)=>make('text',...args),graphics:()=>make('layer')};
 vm.runInNewContext(src,{window:root,Store:{P:preview,shanghaiHour:()=>12},document,console:{warn(){warnings++}}});
 root.AmbientFX.mount(scene);
 return {scene,document,media,preview,textures,objects,redraws:()=>redraws,uploads:()=>uploads,warnings:()=>warnings,
  tick:dt=>scene.events.emit('update',0,dt),stop:()=>scene.events.emit('shutdown')};
}
test('五处山景共用各自的檐灯纹理，切场无残留，家园不额外覆盖',()=>{
 for(const [map,n] of Object.entries({foot:1,outer:2,court:1,east:2,dao:3,home:0})){
  const f=sample(map);assert.equal(f.warnings(),0,map);assert.equal(f.textures.size,n,map);
  if(n)assert.equal(f.objects.filter(o=>o.value==='scenery-1').length,map==='outer'?2:4);
  f.stop();assert.equal(f.textures.size,0);assert.equal(f.scene.events.listenerCount('update'),0);
  assert.ok(f.objects.every(o=>!o.scene));
 }
});
test('山脚石碑文字、檐灯与门洞分离，降低动态效果时保留静态路标',()=>{
 const f=sample('foot',{reduced:true});
 assert.ok(f.objects.some(o=>o.type==='text'&&o.value.replaceAll('\n','')==='山中半日'&&o.depth===2));
 const gate=f.objects.filter(o=>o.depth>712&&o.depth<713);assert.equal(gate.length,2);
 assert.ok(gate.every(o=>Math.abs(o.x+20-324)>24));
 for(let i=0;i<6;i++)f.tick(200);assert.equal(f.redraws(),0);
 f.media.matches=false;f.tick(125);assert.equal(f.redraws(),1);
 f.stop();
});
test('水纹与烟气每秒最多重绘八次，后台与动态偏好变更时停止，不上传新纹理',()=>{
 const f=sample('court'),layer=f.objects.find(o=>o.type==='layer');
 for(let i=0;i<100;i++)f.tick(10);
 assert.equal(f.redraws(),8);assert.equal(f.uploads(),1);
 f.document.hidden=true;f.tick(125);assert.equal(layer.visible,false);
 f.document.hidden=false;f.media.matches=true;f.tick(125);assert.equal(layer.visible,false);
 assert.equal(f.redraws(),8);f.media.matches=false;f.tick(125);assert.equal(f.redraws(),9);
 assert.equal(layer.visible,true);assert.equal(f.uploads(),1);f.stop();
});
test('关闭特效即时释放，恢复后只重建一次，绘制失败时不阻塞行走',()=>{
 const f=sample('east');
 f.preview.set('fx','off');f.tick(125);assert.equal(f.textures.size,0);
 f.preview.delete('fx');f.tick(125);f.tick(125);assert.equal(f.uploads(),4);f.stop();
 const g=sample('outer',{fail:true});g.tick(125);g.tick(125);
 assert.equal(g.warnings(),1);assert.equal(g.textures.size,0);assert.equal(g.redraws(),0);g.stop();
});
test('新袍庆贺只移动光效，不触碰传送和活动加载使用的角色脚点',()=>{
 const hero={x:240,y:780,depth:780},effects=[];
 let robe=null;
 const context={
  Phaser:{Scene:class{},Display:{Color:{HexStringToColor(){return{color:0xddddaa}}}},BlendModes:{ADD:1}},
  Sfx:{chime(){}},Game:{setRobe(r){robe=r}}
 };
 vm.runInNewContext(fs.readFileSync(__dirname+'/../js/world.js','utf8')+'\nthis.World=WorldScene;',context);
 const shape=()=>({setDepth(){return this},setStrokeStyle(){return this},setBlendMode(){return this}});
 const prize={hex:'#ddddaa'};
 context.World.prototype.celebrate.call({hero,add:{circle:shape,rectangle:shape},tweens:{add(t){effects.push(t)}}},[prize]);
 assert.equal(robe,prize);assert(effects.length>0);
 assert.equal(effects.some(e=>[e.targets].flat().includes(hero)),false);
 assert.deepEqual([hero.x,hero.y],[240,780]);
});
