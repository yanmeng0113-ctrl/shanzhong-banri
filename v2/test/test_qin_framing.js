const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({CopyScene:class{fit(){const W=this.scale.width,H=this.scale.height,cam=this.cameras.main;cam.setZoom(Math.max(W/this.W,H/this.H));cam.centerOn(this.W/2,this.H/2)}},console});vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/qin.js'),'utf8')+'\nglobalThis.QinScene=QinScene',ctx);
for(const [width,height] of [[1280,770],[390,814],[375,637],[1908,888]])test(`祈愿亭保留中央圆窗景深 ${width}x${height}`,()=>{
 let z,cx,cy;const scene=new ctx.QinScene();Object.assign(scene,{W:320,H:320,scale:{width,height},cameras:{main:{setZoom(v){z=v},centerOn(x,y){cx=x;cy=y}}}});scene.fit();
 const p=(x,y)=>({x:(x-cx)*z+width/2,y:(y-cy)*z+height/2});const a=p(120,115),b=p(200,202);
 assert.ok(a.x>=-0.1&&b.x<=width+0.1&&a.y>=-0.1&&b.y<=height+0.1,`center backdrop bounds ${JSON.stringify({a,b,width,height})}`);
});
