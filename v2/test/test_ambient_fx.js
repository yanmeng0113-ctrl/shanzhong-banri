const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{EventEmitter}=require('node:events');
function fixture(hour=12,map='foot',reduced=false,preview=null){
 const images=[],textures=new Set(),objects=[];let now=10000,hourReads=0;let destroyed=0;const media={matches:reduced},fault={alpha:false};
 const root={matchMedia:()=>media};
 const context={Date:{now:()=>now},window:root,document:{hidden:false},Store:{P:{has:()=>false,get:()=>preview},shanghaiHour:()=>{hourReads++;return hour}},Image:class{constructor(){images.push(this)}},console};
 vm.runInNewContext(fs.readFileSync(__dirname+'/../js/ambient-fx.js','utf8'),context);
 const scene={mapId:map,events:new EventEmitter(),textures:{exists:k=>textures.has(k),addSpriteSheet:k=>textures.add(k),remove:k=>textures.delete(k)},make:{graphics:()=>({fillStyle(){},fillRect(){},createGeometryMask:()=>({destroy(){destroyed++}}),destroy(){destroyed++}})},add:{image(){let o={visible:true,frame:0,destroyed:false,setOrigin(){return this},setDepth(){return this},setAlpha(){if(fault.alpha)throw new Error('configure failure');return this},setMask(){return this},setVisible(v){this.visible=v;return this},setFrame(v){this.frame=v;return this},destroy(){this.destroyed=true}};objects.push(o);return o}}};
 root.AmbientFX.mount(scene);return {root,context,scene,images,textures,objects,media,fault,destroyed:()=>destroyed,advance:ms=>{now+=ms},hourReads:()=>hourReads};
}
test('default daytime is dry, night boundaries, explicit dev previews and gating',()=>{let {root}=fixture();for(const [h,m] of [[4,'fireflies'],[5,null],[18,null],[19,'fireflies']])assert.equal(root.AmbientFX.mode('foot',h,false),m);assert.equal(root.AmbientFX.mode('foot',12,false,'rain'),'rain');assert.equal(root.AmbientFX.mode('court',20,false),null);assert.equal(root.AmbientFX.mode('foot',20,true),null);assert.equal(root.AmbientFX.mode('foot',20,false,'off'),null);assert.equal(fixture().images.length,0)});
test('rain preview ready, bounded frame update, hidden tab, clean shutdown',()=>{let f=fixture(12,'foot',false,'rain');assert.equal(f.images.length,1);f.images[0].onload();assert.equal(f.scene.ambientFxStatus.state,'ready');assert.equal(f.objects.length,18);f.scene.events.emit('update',0,100);assert.equal(f.objects[0].frame,1);f.context.document.hidden=true;f.scene.events.emit('update',0,100);assert.equal(f.objects[0].visible,false);assert.equal(f.objects[0].frame,1);f.scene.events.emit('shutdown');assert.equal(f.textures.size,0);assert.ok(f.objects.every(o=>o.destroyed));assert.equal(f.scene.events.listenerCount('update'),0);assert.equal(f.destroyed(),2)});
test('late load cannot create objects after shutdown',()=>{let f=fixture(20);const cb=f.images[0].onload;f.scene.events.emit('shutdown');cb();assert.equal(f.objects.length,0);assert.equal(f.textures.size,0)});
test('image failure is optional and does not retry each frame',()=>{let f=fixture(20);f.images[0].onerror();assert.equal(f.scene.ambientFxStatus.state,'error');assert.equal(f.objects.length,0);f.scene.events.emit('update',0,100);assert.equal(f.images.length,1)});
test('reduced motion and unsupported maps create no requests',()=>{assert.equal(fixture(20,'foot',true).images.length,0);assert.equal(fixture(20,'court').images.length,0)});
test('hour transition enters night and leaves at dawn without reentry',()=>{let f=fixture(18);f.context.Store.shanghaiHour=()=>19;f.advance(1000);f.scene.events.emit('update',0,16);assert.equal(f.images.length,1);f.images[0].onload();assert.equal(f.objects.length,2);f.context.Store.shanghaiHour=()=>5;f.advance(1000);f.scene.events.emit('update',0,16);assert.equal(f.scene.ambientFxStatus.state,'disabled');assert.ok(f.objects.every(o=>o.destroyed));assert.equal(f.textures.size,0)});
test('loading transition cancels stale callbacks',()=>{let f=fixture(20);const cb=f.images[0].onload;f.context.Store.shanghaiHour=()=>5;f.advance(1000);f.scene.events.emit('update',0,16);cb();assert.equal(f.objects.length,0);assert.equal(f.textures.size,0);assert.equal(f.images[0].src,'')});
test('partial onload configuration failure immediately releases objects mask graphics and texture',()=>{let f=fixture(12,'foot',false,'rain');f.fault.alpha=true;f.images[0].onload();assert.equal(f.scene.ambientFxStatus.state,'error');assert.equal(f.objects.length,1);assert.ok(f.objects[0].destroyed);assert.equal(f.destroyed(),2);assert.equal(f.textures.size,0);assert.equal(f.images[0].onload,null);f.scene.events.emit('shutdown');assert.equal(f.destroyed(),2)});
test('runtime reduced motion cleans current effect and can resume',()=>{let f=fixture(20);f.images[0].onload();f.media.matches=true;f.scene.events.emit('update',0,16);assert.ok(f.objects.every(o=>o.destroyed));assert.equal(f.textures.size,0);f.media.matches=false;f.scene.events.emit('update',0,16);assert.equal(f.images.length,2)});

test('automatic hour formatting runs once per second, never for disabled maps or forced previews',()=>{
 const f=fixture(18);assert.equal(f.hourReads(),1);
 for(let i=0;i<60;i++){f.advance(16);f.scene.events.emit('update',0,16)}
 assert.equal(f.hourReads(),1);f.advance(40);f.scene.events.emit('update',0,16);assert.equal(f.hourReads(),2);
 for(const g of [fixture(20,'court'),fixture(20,'foot',true),fixture(20,'foot',false,'off'),fixture(20,'foot',false,'rain'),fixture(20,'foot',false,'fireflies')]){
  for(let i=0;i<10;i++){g.advance(1000);g.scene.events.emit('update',0,1000)}assert.equal(g.hourReads(),0);
 }
});
test('foreground resume refreshes hour immediately even before next scheduled check',()=>{
 const f=fixture(18);f.context.document.hidden=true;f.scene.events.emit('update',0,16);f.context.Store.shanghaiHour=()=>19;
 f.context.document.hidden=false;f.scene.events.emit('update',0,16);assert.equal(f.scene.ambientFxStatus.mode,'fireflies');
});
