// Optional, non-blocking atmosphere. No input/collision handlers or weather changes.
(function(root){
 let serial=0;
 function mode(map,hour,reduced,preview){
  if(map!=='foot'||reduced||preview==='off')return null;
  // World has no weather state. Rain is a dev-only preview, never inferred from daytime.
  if(preview==='rain'||preview==='fireflies')return preview;
  return hour>=19||hour<5?'fireflies':null;
 }
 function mount(scene){
  const reduced=root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)');
  const status=scene.ambientFxStatus={mode:null,state:'disabled'};
  let alive=true,current=null,selected=null,nextHourCheck=0,cachedHour=0,wasAuto=false,wasHidden=false;
  function release(){
   const r=current;current=null;if(!r)return;
   r.image.onload=r.image.onerror=null;r.image.src='';
   // Each resource is registered before configuration, so a partially configured object is owned.
   for(const o of r.objects)o.destroy();
   if(r.mask)r.mask.destroy();if(r.shape)r.shape.destroy();
   if(scene.textures.exists(r.key))scene.textures.remove(r.key);
  }
  function fail(r,error){
   if(!alive||current!==r)return;
   release();status.state='error';status.reason=String(error);status.sprites=0;
  }
  function start(kind){
   release();selected=kind;status.mode=kind;status.state=kind?'loading':'disabled';status.sprites=0;delete status.reason;
   if(!kind)return;
   const r=current={key:'ambient-fx-'+(++serial),image:new Image(),objects:[],shape:null,mask:null,acc:0,index:0,loaded:false,
    frames:kind==='rain'?80:60,interval:kind==='rain'?100:200};
   r.image.onload=()=>{
    if(!alive||current!==r)return;
    try{
     scene.textures.addSpriteSheet(r.key,r.image,{frameWidth:160,frameHeight:kind==='rain'?160:90,endFrame:r.frames-1});
     function sprite(x,y,alpha){
      const o=scene.add.image(x,y,r.key,0);r.objects.push(o);
      o.setOrigin(0).setDepth(8500).setAlpha(alpha);if(r.mask)o.setMask(r.mask);
     }
     if(kind==='rain'){
      r.shape=scene.make.graphics({x:0,y:0,add:false});r.shape.fillStyle(0xffffff);
      [[0,0,300,856],[300,0,180,250],[300,407,180,245],[300,725,180,131],[355,652,125,73]].forEach(a=>r.shape.fillRect(...a));
      r.mask=r.shape.createGeometryMask();
      for(let y=0;y<856;y+=160)for(let x=0;x<480;x+=160)sprite(x,y,.45);
     }else [[35,490],[300,600]].forEach(([x,y])=>sprite(x,y,.65));
     r.loaded=true;status.state='ready';status.sprites=r.objects.length;tick(0,0);
    }catch(error){fail(r,error)}
   };
   r.image.onerror=()=>fail(r,'optional texture unavailable');
   r.image.src='assets/fx/'+kind+'.png';
  }
  function tick(_time,delta){
   if(!alive)return;
   const preview=Store.P.get('fx'),reduce=!!(reduced&&reduced.matches);
   const enabled=scene.mapId==='foot'&&!reduce&&preview!=='off';
   const automatic=enabled&&preview!=='rain'&&preview!=='fireflies';
   // Avoid Intl formatting on every animation frame, other maps, and disabled previews.
   // Wall clock avoids paused/throttled frame deltas delaying a boundary after resume.
   if(automatic&&!document.hidden){
    const now=Date.now();
    if(!wasAuto||wasHidden||now>=nextHourCheck){
     cachedHour=Store.P.has('hour')?Number(Store.P.get('hour')):Store.shanghaiHour();
     nextHourCheck=now+1000;
    }
   }
   wasAuto=automatic;wasHidden=!!document.hidden;
   const next=automatic&&document.hidden?selected:mode(scene.mapId,cachedHour,reduce,preview);
   if(next!==selected)start(next);
   const r=current;if(!r||!r.loaded)return;
   const show=!document.hidden;
   if(show!==r.visible){r.visible=show;for(const o of r.objects)o.setVisible(show)}
   if(!show)return;
   r.acc+=Math.min(Math.max(delta||0,0),250);if(r.acc<r.interval)return;
   r.index=(r.index+Math.floor(r.acc/r.interval))%r.frames;r.acc%=r.interval;
   r.objects.forEach((o,i)=>o.setFrame((r.index+i*13)%r.frames));
  }
  scene.events.on('update',tick);
  scene.events.once('shutdown',()=>{alive=false;scene.events.off('update',tick);release();status.state='disposed';status.sprites=0});
  tick(0,0);
 }
 root.AmbientFX={mode,mount};
 if(typeof module!=='undefined'&&module.exports)module.exports={mode};
})(typeof window==='undefined'?globalThis:window);
