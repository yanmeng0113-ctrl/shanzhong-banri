// Optional, non-blocking atmosphere. No input/collision handlers or weather changes.
(function(root){
 let serial=0;
 // Light fixtures use native map pixels. The last number matches the beam's
 // existing depth, so the hero can still pass in front of each structure.
 const scenery={
  foot:{lamps:[[291,660,712],[352,663,712],[360,321,407],[421,329,407]],paper:true},
  outer:{lamps:[[146,108,229],[332,108,229]],incense:[240,249],water:[[281,739],[329,779],[346,823]]},
  court:{lamps:[[178,730,802],[304,730,802],[151,193,274],[327,193,274]],incense:[240,307],water:[[38,596],[45,677],[95,581]]},
  east:{lamps:[[153,144,250],[306,144,250],[369,314,368],[437,314,368]],paper:true,water:[[290,553]]},
  dao:{lamps:[[190,659,738],[286,659,738],[351,510,560],[406,510,560]],paper:true,incense:[175,264],water:[[378,654],[405,646]]}
 };
 // Small paper lantern with lacquered frame, ribs, brass cap and silk tassel.
 // The same 41px texture is shared by all the lamps in one scene.
 function paintLantern(c,paper){
  const light=c.createRadialGradient(20,19,3,20,19,19);
  light.addColorStop(0,'rgba(255,172,64,.36)');light.addColorStop(1,'rgba(255,184,70,0)');
  c.fillStyle=light;c.fillRect(0,0,41,41);
  const ink=['','#38291e','#a06a39','#f3c66a',...(paper?['#8c4927','#d37f39','#edb250','#ffe094','#fff3b9']:['#72251d','#b33b23','#e65f28','#fc9d45','#ffe080'])];
  const rows=['0000001000000','0000002000000','0000001000000','0000111110000',
   '0001233321000','0014555554100','0146676766410','0157687876510',
   '1457687876541','1467787877651','1468787877651','1457787876551',
   '0157687876510','0146676766410','0014555554100','0001233321000',
   '0000111110000','0000002000000','0000035200000','0000004000000','0000045400000','0000054400000','0000040400000'];
  rows.forEach((row,y)=>{for(let x=0;x<row.length;x++){const color=ink[row[x]];if(color){c.fillStyle=color;c.fillRect(x+14,y+9,1,1)}}});
 }
 // Deterministic fine moss and windblown gold under the eastern ginkgo.
 // Hand-bounded patches keep the walking paths and doors clear.
 function paintGarden(c){
  let seed=379;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // The canopy is a separate foreground sprite. Anchor it with an offset,
  // dappled shadow on the new turf, without obscuring the nearby tea table.
  for(let i=0;i<2000;i++){
   const a=random()*6.283,r=Math.sqrt(random()),x=Math.round(335+58*r*Math.cos(a)),y=Math.round(496+20*r*Math.sin(a));
   c.fillStyle=i%2?'#24352226':'#2b341825';c.fillRect(x,y,2+Math.round(random()*5),2);
  }
  for(let i=0;i<56;i++){
   const x=Math.round(298+(random()-.5)*195),y=Math.round(516+(random()-.5)*76);
   if((x<268&&y<540)||(x<318&&y>535))continue;
   c.fillStyle='#8468299c';c.fillRect(x,y,3,2);
   c.fillStyle=i%2?'#ffdc68':'#e8ab37';c.fillRect(x,y-1,2,2);c.fillRect(x+2,y,1,1);
  }
 }
 // Layer distant hills into the open valley, keeping the stairway unobscured.
 function paintValley(c){
  const shades=['#97a687','#78937b','#5a7967'];
  shades.forEach((shade,i)=>{
   c.fillStyle=shade;
   for(let x=0;x<480;x+=2){
    const edge=Math.min(x,479-x);if(edge>188)continue;
    const wave=8*Math.cos(.046*x+3*i)+5*Math.sin(.087*x+i)+Math.sin(x*17)*2;
    const y=Math.floor(Math.max(18+edge*.4,21+edge*.37+i*18+wave));
    c.globalAlpha=Math.min(1,(188-edge)/35)*.66;
    c.fillRect(x,y,2,96);
    if(i&&x%6===0)c.fillRect(x,y-3,1,4);
   }
  });
 }
 // A worn stone roundel fits the existing practice circle (not a new target).
 function paintRoundel(c){
  for(let y=-19;y<=19;y++)for(let x=-19;x<=19;x++){
   const d=x*x+y*y;if(d>19*19)continue;
   const upper=x*x+(y+8)**2,lower=x*x+(y-8)**2;
   const dark=d>18*18||upper<=5||(lower>5&&(lower<=64||x<0&&upper>64));
   c.fillStyle=dark?'#645a4e8a':'#fff3d58c';
   if((x*3+y*5)%31)c.fillRect(19+x,19+y,1,1);
  }
 }
 // A pair of matching woven borders and a mountain crest on the gate banners.
 function paintBanner(c){
  c.fillStyle='#e7aa63a3';
  for(const x of [0,18])c.fillRect(x,0,1,109);
  for(const y of [0,108]){
   c.fillRect(0,y,19,1);
   for(const x of [1,15])c.fillRect(x,y?105:1,3,3);
  }
  for(let i=0;i<=16;i++){
   const y=51-Math.round(8*Math.sin(Math.PI*i/16));
   c.fillRect(i+1,y,1,2);c.fillRect(i+1,102-y,1,2);
   c.fillRect(i+1,52-Math.max(0,5-Math.abs(i-6),3-Math.abs(i-11)),1,1);
  }
  c.fillRect(11,47,2,2);c.fillRect(5,54,9,1);
 }
 // A single low-frequency graphics layer. No timers, tweens, input zones or
 // texture uploads per frame. Draw below the actor and all existing signs.
 function paintWaterAndSmoke(g,plan,t){
  g.clear();
  if(plan.incense){
   const [x,y]=plan.incense;
   for(let i=0;i<26;i++){
    const drift=Math.sin(i*.34-t)*(.45+i*.16)+i*.1;
    g.fillStyle(0xfff2cd,.37*(1-i/26));g.fillRect(x+Math.round(drift),y-i*2,1+Math.floor(i/8),2);
   }
  }
  if(plan.water)plan.water.forEach(([x,y],i)=>{
   const p=(t*.26+i*.36)%1,r=Math.round(2+p*10),h=Math.round(r*.32),w=Math.floor(r*.56);
   g.fillStyle(0xfff4c9,.44*Math.sin(Math.PI*p));
   for(const s of [-1,1]){
    g.fillRect(x-w,y+h*s,2*w+1,1);
    if(r>4)g.fillRect(x-w-2,y+(h-1)*s,3,1);
    g.fillRect(x+r-1,y+(h-1)*s,2,1);g.fillRect(x-r-1,y+(h-1)*s,3,1);
   }
  });
  if(plan===scenery.foot){
   for(let i=0;i<12;i++){
    const p=(i*.39+t*.78)%1;
    g.fillStyle(0xd7f5ee,Math.sin(p*Math.PI)*.31);
    g.fillRect(Math.round(234+5*(i%4)+7*p),Math.round(238+58*p),1,3+i%4);
   }
   for(let i=0;i<15;i++){
    const p=(i*.29+t*.55)%1;
    g.fillStyle(0xe2f8ee,(1-p)*.2);
    g.fillRect(Math.round(229+3*i+Math.sin(3*p+i)*4),Math.round(306-p*13),4+i%6,1+i%3);
   }
  }
 }
 function mountScenery(scene){
  const plan=scenery[scene.mapId];
  if(!plan||!scene.textures.createCanvas||!scene.add.graphics)return;
  const objects=[],keys=[];
  function texture(w,h,paint){
   const key='scenery-'+(++serial),texture=scene.textures.createCanvas(key,w,h);
   keys.push(key);paint(texture.context);texture.refresh();return key;
  }
  function keep(o){objects.push(o);return o}
  function dispose(){
   for(const o of objects)if(o.scene)o.destroy();
   for(const key of keys)if(scene.textures.exists(key))scene.textures.remove(key);
  }
  try{
   const lamp=texture(41,41,c=>paintLantern(c,plan.paper));
   for(const [x,y,z] of plan.lamps)keep(scene.add.image(x-20,y-9,lamp)).setOrigin(0).setDepth(z+.1);
   if(scene.mapId==='dao'){
    keep(scene.add.image(193,418,texture(39,39,paintRoundel))).setOrigin(0).setDepth(.5);
    keep(scene.add.image(0,760,texture(480,96,paintValley))).setOrigin(0).setDepth(.5);
   }
   if(scene.mapId==='outer'){
    const border=texture(19,109,paintBanner);
    for(const x of [70,390])keep(scene.add.image(x,106,border)).setOrigin(0).setDepth(1);
   }
   if(scene.mapId==='court'&&scene.textures.exists('spr_leaf_ginkgo')){
    [[56,496],[66,492],[134,450],[140,487],[103,511],[108,508],[157,512],[182,539],[226,554],[190,581],[273,617]].forEach(([x,y],i)=>{
     keep(scene.add.image(x,y,'spr_leaf_ginkgo')).setDepth(1).setAlpha(.72).setScale(.46,.34).setAngle(i*137);
    });
   }
   if(scene.mapId==='east')keep(scene.add.image(0,0,texture(480,610,paintGarden))).setOrigin(0).setDepth(.5);
   const lettering={fontFamily:'"LXGW WenKai Sub","KaiTi",serif',fontSize:'8px',resolution:5,color:'#ffe0a0',stroke:'#372617',strokeThickness:1};
   if(scene.mapId==='dao')keep(scene.add.text(238,668,'青崖小观',lettering)).setOrigin(.5).setDepth(738.2);
   if(scene.mapId==='foot')keep(scene.add.text(210,446,'山\n中\n半\n日',{...lettering,strokeThickness:0,color:'#493e29',lineSpacing:0})).setOrigin(.5).setDepth(2);
   const layer=keep(scene.add.graphics()).setDepth(2);
   let elapsed=0,acc=0,moving=null;
   return {dispose,update(delta,reduced,hidden){
    const run=!reduced&&!hidden;
    if(moving!==run){moving=run;layer.setVisible(run)}
    if(!run)return;
    acc+=Math.min(Math.max(delta||0,0),250);if(acc<125)return;
    elapsed+=Math.floor(acc/125)*.125;acc%=125;paintWaterAndSmoke(layer,plan,elapsed);
   }};
  }catch(error){dispose();console.warn('山景装饰已降级',error)}
 }
 function mode(map,hour,reduced,preview){
  if(map!=='foot'||reduced||preview==='off')return null;
  // World has no weather state. Rain is a dev-only preview, never inferred from daytime.
  if(preview==='rain'||preview==='fireflies')return preview;
  return hour>=19||hour<5?'fireflies':null;
 }
 function mount(scene){
  const reduced=root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)');
  let details,decorated=false;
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
   const showDetails=preview!=='off';
   if(decorated!==showDetails){
    decorated=showDetails;
    if(details)details.dispose();
    details=decorated?mountScenery(scene):null;
   }
   if(details)details.update(delta,reduce,document.hidden);
   const enabled=scene.mapId==='foot'&&!reduce&&showDetails;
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
  scene.events.once('shutdown',()=>{alive=false;scene.events.off('update',tick);if(details)details.dispose();release();status.state='disposed';status.sprites=0});
  tick(0,0);
 }
 root.AmbientFX={mode,mount};
 if(typeof module!=='undefined'&&module.exports)module.exports={mode};
})(typeof window==='undefined'?globalThis:window);
