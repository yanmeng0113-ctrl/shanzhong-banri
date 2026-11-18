// Offline build. Supply PIXELFX_ROOT pointing to the reviewed 5294518 source checkout.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.env.PIXELFX_ROOT;if(!root)throw Error('PIXELFX_ROOT is required');
const imp=p=>import(pathToFileURL(path.join(root,p)).href);
const {createFrame,clearFrame,createFx,composite}=await imp('src/core/index.js');
const {encodePNG}=await imp('tools/lib/png.mjs');
fs.mkdirSync(new URL('../assets/fx/',import.meta.url),{recursive:true});
for(const [name,count,h] of [['rain',80,160],['fireflies',60,90]]){
 const source=await imp('src/fx/weather/'+name+'.js');
 const opts=name==='rain'?{density:.65,palette:['#26352e','#3b4a40','#526257','#69796c','#879488','#a2b1a5','#c3cfc0','#d9e0d1']}:{};
 const frame=createFrame(320,180),fx=createFx({...source,drawBack:undefined},{x:160,y:170,...opts});
 const w=160,cols=8,rows=Math.ceil(count/cols),out=new Uint8ClampedArray(w*cols*h*rows*4);
 for(let i=0;i<count;i++){
  clearFrame(frame);if(i)fx.update(name==='rain'?.1:.2);fx.draw(frame,'front');const rgba=composite(frame,new Uint8ClampedArray(320*180*4),null);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const src=(name==='rain'?(y*320+x+80):(y*2*320+x*2))*4,dst=((Math.floor(i/cols)*h+y)*w*cols+(i%cols)*w+x)*4;
   out.set(rgba.subarray(src,src+4),dst);
  }
 }
 fs.writeFileSync(new URL('../assets/fx/'+name+'.png',import.meta.url),encodePNG(w*cols,h*rows,out));
 console.log(name,{frames:count,width:w*cols,height:h*rows});
}
