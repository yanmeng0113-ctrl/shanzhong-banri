// Exercise the real scene logic with Phaser rendering mocked; browser playtests
// cover actual input coordinates and scene manager integration separately.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const source=fs.readFileSync(path.join(__dirname,'../js/star.js'),'utf8');
function setup(){
 let night=false,readable=true,writable=true;const lit=[];const info=[];const results=[];const toasts=[];
 const groups=[{dir:'东方',xiang:'青龙',xiu:['角','亢']}];
 const display={setDepth(){return this},setOrigin(){return this},setBlendMode(){return this},destroy(){}};
 const pick={id:'',remove(){},querySelectorAll(){return []}};
 const ctx=vm.createContext({
  window:{},document:{createElement:()=>pick,getElementById:()=>({appendChild(){}})},
  Phaser:{Scene:class{},BlendModes:{ADD:1}},
  Dao:{xiu:{groups},isNight:()=>night,hour:()=>night?20:10,lit:()=>readable?lit:[],starState:()=>({ok:readable,stars:readable?lit:[]}),light:n=>{if(!readable||!writable)return {ok:false};if(!lit.includes(n))lit.push(n);return {ok:true,count:lit.length}}},
  Tasks:{hit(){}},Sfx:{ambient(){},music(){},qin(){},chime(){},ui(){}},
  Store:{get:(k,d)=>d,set(){}},
  Game:{ui:{mgOpen(){},mgInfo:s=>info.push(s),blocked:()=>false,toast:s=>toasts.push(s),result:r=>results.push(r)},renderBag(){},onCanvas:()=>true},
  Math
 });
 vm.runInContext(source+'\nglobalThis.StarScene=StarScene',ctx);
 const scene=new ctx.StarScene();
 Object.assign(scene,{
  cameras:{main:{setBackgroundColor(){},fadeIn(){}}},
  add:{rectangle:()=>Object.create(display),image:()=>Object.create(display),graphics:()=>Object.create(display),circle:()=>Object.create(display)},
  scale:{on(){},off(){}},events:{once(){}},input:{on(){}},tweens:{add(){}},
  fit(){this.sk=1},build(){this.S={'角':{pts:[[26,36],[36,28],[48,31],[60,36]],cx:42,cy:36},'亢':{pts:[[100,36]],cx:100,cy:36}}},draw(){}
 });
 return {scene,lit,info,results,toasts,setNight(value){night=value},setReadable(value){readable=value},setWritable(value){writable=value}};
}

test('白天退出后夜间重入可连接星点',()=>{
 const {scene,setNight}=setup();scene.create();assert.equal(scene.preview,true);
 setNight(true);scene.create();assert.equal(scene.night,true);assert.ok(!scene.preview,'夜间不能保留白天预览');
 scene.tap(26,36);assert.equal(scene.k,1);
});

test('未连完退出重入时从第一颗重新开始',()=>{
 const {scene,setNight}=setup();setNight(true);scene.create();scene.tap(26,36);assert.equal(scene.k,1);
 scene.create();assert.equal(scene.k||0,0);scene.tap(26,36);assert.equal(scene.k,1);
});

test('连续点击同一星点不重复算作下一颗',()=>{
 const {scene,setNight}=setup();setNight(true);scene.create();scene.tap(26,36);assert.equal(scene.k,1);
 scene.tap(26,36);assert.equal(scene.k,1,'相同坐标不能算作第二颗星');
 scene.tap(36,28);assert.equal(scene.k,2,'点击第二颗应继续');
});

test('按顺序点击不同星点可以完成一宿',()=>{
 const {scene,setNight,lit,results}=setup();setNight(true);scene.create();
 for(const [x,y] of [[26,36],[36,28],[48,31],[60,36]])scene.tap(x,y);
 assert.deepEqual(lit,['角']);assert.equal(results.length,1);assert.match(results[0].why,/角/);
});

test('保存失败不显示成功或计入星图，恢复后可重新点亮',()=>{
 const {scene,setNight,setWritable,lit,results,toasts}=setup();setNight(true);setWritable(false);scene.create();
 for(const [x,y] of [[26,36],[36,28],[48,31],[60,36]])scene.tap(x,y);
 assert.deepEqual(lit,[]);assert.equal(results.length,0);assert.equal(scene.k,0);assert.match(toasts.at(-1),/未能保存/);
 setWritable(true);for(const [x,y] of [[26,36],[36,28],[48,31],[60,36]])scene.tap(x,y);
 assert.deepEqual(lit,['角']);assert.equal(results.length,1);
});

test('存档读取失败时点击不推进或显示成功',()=>{
 const {scene,setNight,setReadable,lit,results}=setup();setNight(true);setReadable(false);scene.create();
 scene.tap(26,36);assert.equal(scene.k,0);assert.deepEqual(lit,[]);assert.equal(results.length,0);
});

test('另一页完成当前宿后从下一宿的首颗开始，不使用过期点位',()=>{
 const {scene,setNight,lit,results}=setup();setNight(true);scene.create();
 scene.tap(26,36);scene.tap(36,28);assert.equal(scene.k,2);
 lit.push('角');scene.tap(100,36);
 assert.deepEqual(lit,['角','亢']);assert.equal(results.length,1);
});
