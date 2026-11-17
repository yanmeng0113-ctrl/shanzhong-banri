const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'run_fix1112.js'),'utf8');
const helper=source.match(/  const tapWorld=async\(scene,x,y\)=>\{[\s\S]*?\n  \};/);
assert.ok(helper,'tapWorld helper must exist');
const callback=helper[0].match(/pg\.evaluate\((\(\[s,x,y\]\)=>\{[\s\S]*?\n   \}),\[scene,x,y\]\)/);
assert.ok(callback,'tapWorld must evaluate its actual world-to-screen callback');
function project(camera,rect,scale,point){
 const scene={cameras:{main:camera}};
 const context={Game:{game:{scene:{getScene:name=>{assert.equal(name,'Herb');return scene}},scale}},document:{querySelector:selector=>{assert.equal(selector,'#game canvas');return {getBoundingClientRect:()=>rect}}}};
 return vm.runInNewContext('('+callback[1]+')',context)(['Herb',...point]);
}
function close(actual,expected){assert.ok(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`)}
test('wide camera viewport places the second bed center within the viewport',()=>{
 const camera={x:156.8,y:0,zoom:1,worldView:{x:-59.3,y:0}},rect={left:0,top:0,width:1024,height:542};
 const p=project(camera,rect,{width:1024,height:542},[73.5,470.5]);
 close(p.x,289.6);close(p.y,470.5);assert.ok(p.x>=camera.x&&p.x<camera.x+480);
});
test('canvas CSS offset and scaling apply to the camera viewport and zoom',()=>{
 const p=project({x:100,y:20,zoom:2,worldView:{x:10,y:30}},{left:12,top:25,width:400,height:300},{width:800,height:600},[50,70]);
 close(p.x,102);close(p.y,75);
});
test('unscaled 375 desktop geometry preserves existing output',()=>{
 const p=project({x:0,y:0,zoom:1,worldView:{x:12,y:18}},{left:0,top:0,width:375,height:667},{width:375,height:667},[73.5,470.5]);
 close(p.x,61.5);close(p.y,452.5);
});
