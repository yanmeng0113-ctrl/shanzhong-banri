// Inspect all release frames, not just the idle frames visible in the picker.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,path.resolve(__dirname,'../../test')]}));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const url=new URL('?dev&reset&days=30',process.argv[2]||'http://127.0.0.1:18956/');
  await p.goto(url.href);
  await p.waitForFunction(()=>window.__booted&&!window.__assetErrors.length);
  const result=await p.evaluate(async()=>{
   const ids=[Look.original,...Look.choices].map(item=>item.id);
   const checks=[];
   const data=async(url,w,h)=>{
    const img=new Image();img.src='assets/'+url+'.png';await img.decode();
    if(img.width!==w||img.height!==h)throw Error('size '+url);
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
    return ctx.getImageData(0,0,w,h);
   };
   for(const [kind,base,maskKey,fw,fh,cols,rows] of [
    ['walk','sheet','robe',144,144,6,4],['sit','sit','sit',96,126,2,1],['exercise','lian','lian',168,168,5,1]
   ]){
    const w=fw*cols,h=fh*rows,mask=(await data('hero_'+maskKey+'_mask',w,h)).data;
    for(const id of ids){
     const bit=Look.bitFor(id),source=await data(id==='original'?'hero_'+base:'looks/'+id+'_'+kind,w,h);
     const pixels=source.data;
     const posed=mask.slice();
     const frame={width:w,height:h,data:new Uint8ClampedArray(pixels)};
     Look.poseVisitor(frame,posed,id,kind);
     for(let i=0;i<rows*cols;i++){
      const left=i%cols*fw,top=Math.floor(i/cols)*fh;
      const collar=kind==='walk'?[67,64,67,64,67,68][i%cols]:kind==='sit'?63:i===3?105:94;
      const back=(kind==='sit'&&i===1)||(kind==='walk'&&i>=18);
      // Require visible neck between chin and collar, not skin hidden under a robe.
      if(!back)for(let y=collar-3;y<collar;y++){
       let width=0;
       for(let x=-6;x<=6;x++){
        const k=((top+y)*w+left+fw/2+x)*4;
        if((posed[k+1]&bit)&&!(posed[k]&bit)&&frame.data[k+3]>=128)width++;
       }
       if(width<6)throw Error('missing neck '+JSON.stringify({kind,id,i,y,width}));
      }
      for(let y=0;y<fh;y++)for(let x=0;x<fw;x++){
       const k=((top+y)*w+left+x)*4;
       if((posed[k]&bit)&&(posed[k+1]&bit))throw Error('posed mask overlap '+kind+id);
       if(frame.data[k+3]>=128&&(!x||!y||x===fw-1||y===fh-1))throw Error('posed clip '+kind+id);
       if(!frame.data[k+3]&&((posed[k]|posed[k+1])&bit))throw Error('empty mask '+kind+id);
       if(y>collar+5&&frame.data[k+3]!==pixels[k+3])throw Error('moved anchor '+kind+id);
      }
     }
     const bins=Array.from({length:rows*cols},()=>({lit:0,robe:0,skin:0,clip:0}));
     const before=new Uint8ClampedArray(pixels);
     Look.tintSkin(source,mask,'deep',id);
     for(let i=0;i<pixels.length;i+=4){
      const x=(i/4)%w,y=Math.floor(i/4/w),bin=bins[Math.floor(y/fh)*cols+Math.floor(x/fw)];
      const cloth=mask[i]&bit,skin=mask[i+1]&bit;
      if(cloth&&skin)throw Error('overlap '+kind+id);
      if((!skin&&(pixels[i]!==before[i]||pixels[i+1]!==before[i+1]||pixels[i+2]!==before[i+2]))||pixels[i+3]!==before[i+3])throw Error('skin spill '+id);
      if(pixels[i+3]<128)continue;
      bin.lit++;
      if(x%fw===0||x%fw===fw-1||y%fh===0||y%fh===fh-1)bin.clip++;
      if(cloth)bin.robe++;
      if(skin&&pixels[i]<before[i])bin.skin++;
     }
     bins.forEach(({lit,robe,skin,clip},i)=>{
      const back=(kind==='sit'&&i===1)||(kind==='walk'&&i>=18);
      if(clip||lit<2400||robe<350||(!back&&skin<150))throw Error(JSON.stringify({kind,id,i,lit,robe,skin,clip}));
     });
     checks.push(bins.length);
    }
   }
   return checks.reduce((a,b)=>a+b,0);
  });
  assert.equal(result,155);
  console.log('PASS 155 player frames, posed necks, anchors, borders, clothing and skin masks');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
