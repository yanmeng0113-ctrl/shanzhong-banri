// 访客外观独立于袍色和其他存档；旧存档可保留原貌。
(function(){
const choices=[
 {id:'m_short',gender:'male',name:'短发访客'},
 {id:'m_band',gender:'male',name:'发带访客'},
 {id:'f_buns',gender:'female',name:'双髻访客'},
 {id:'f_long',gender:'female',name:'长发访客'},
];
const skins=[{id:'light',name:'浅肤色'},{id:'medium',name:'中肤色'},{id:'deep',name:'深肤色'}];
const original={id:'original',gender:'original',skin:'light'};
let sessionLook=null;
// 每张动作图共用一张无损遮罩。红通道标记袍子，绿通道标记皮肤。
// 每个访客占一位，位序固定，不随菜单排序改变。
const bits={original:1,m_short:2,m_band:4,f_buns:8,f_long:16};
const bitFor=id=>bits[id]||1;
const byId=id=>choices.find(item=>item.id===id);
const current=()=>{
 const value=sessionLook||Store.get('look',null);
 if(!value||typeof value!=='object'||!skins.some(s=>s.id===value.skin))return null;
 if(value.id==='original'&&value.gender==='original')return {...original,skin:value.skin};
 const item=byId(value.id);
 return item&&item.gender===value.gender?{id:item.id,gender:item.gender,skin:value.skin}:null;
};
function tintSkin(image,mask,skin,id){
 if(skin==='light')return image;
 const factor=skin==='deep'?[.63,.50,.43]:[.86,.76,.68],d=image.data,bit=bitFor(id);
 for(let i=0;i<d.length;i+=4){
  if(!d[i+3]||!(mask[i+1]&bit))continue;
  for(let j=0;j<3;j++)d[i+j]=Math.round(d[i+j]*factor[j]);
 }
 return image;
}
function drawFrame(canvas,item,row){
 const textures=Game.game.textures;
 const source=textures.get(sourceKey('hero_src',item)).getSourceImage();
 const mask=textures.get('hero_mask').getSourceImage();
 const w=source.width/6,h=source.height/4;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 canvas.width=w;canvas.height=h;
 const draw=image=>{
  ctx.clearRect(0,0,w,h);
  ctx.drawImage(image,4*w,row*h,w,h,0,0,w,h);
  return ctx.getImageData(0,0,w,h);
 };
 const data=draw(mask).data,img=draw(source);
 poseVisitor(img,data,item.id,'walk',row);
 tintSkin(img,data,Look.skin,item.id);
 if(Look.mode==='bag'&&Robe.cur.hex){
  const bit=bitFor(item.id),d=img.data,colors=new Map();
  for(let i=0;i<d.length;i+=4){
   if(!(data[i]&bit)||!d[i+3])continue;
   const key=(d[i]<<16)|(d[i+1]<<8)|d[i+2];
   if(!colors.has(key))colors.set(key,Robe.mapColor([d[i],d[i+1],d[i+2]],Robe.cur));
   d.set(colors.get(key),i);
  }
 }
 ctx.putImageData(img,0,0);
}
function sourceKey(base,look){
 if(!look||look.id==='original')return base;
 const kind={hero_src:'walk',sit_src:'sit',lian_src:'exercise'}[base];
 return kind?'look_'+look.id+'_'+kind:base;
}
// 访客站姿：沿每帧原有起伏抬起下颌，在肩线上画出颈窝、交领和颌下阴影。
// 仅在生成预览或切换人物时计算；脚底、手势、碰撞及每帧播放时序均不变。
function poseVisitor(img,mask,id,kind,previewRow){
 if(!['walk','sit','exercise'].includes(kind))return;
 const [fw,fh,nc,nr]=kind==='walk'?[144,144,6,4]:kind==='sit'?[96,126,2,1]:[168,168,5,1];
 const single=previewRow!==undefined,cols=single?1:nc,rows=single?1:nr;
 if(img.width!==fw*cols||img.height!==fh*rows)return;
 const d=img.data,stride=img.width*4,bit=bitFor(id);
 const ink=0x442526,shadow=0xce8766,skin=0xffcfaa,rim=0xffdfbd,linen=0xf9dda7;
 for(let r=0;r<rows;r++)for(let c=cols-1;c>=0;c--){
  const row=single?previewRow:r,col=single?4:c;
  const sit=kind==='sit',walk=kind==='walk',side=walk&&(row===1||row===2),back=walk?row===3:sit&&col===1;
  // 每种动作的领口与原画对应，脖子在领口附近显露 4–7px。
  const cx=c*fw+fw/2,cy=r*fh+(walk?67+[0,-3,0,-3,0,1][col]:sit?63:col===3?105:94);
  const rise=sit?(id==='f_buns'||back?4:6):back&&id==='original'?5:id==='f_buns'?6:7;
  const long=id==='f_long',direction=row===2?-1:1;
  // 从上往下绘制，近处只读下一行及其以下的原像素，保留眼神和发丝的原始细节。
  for(let x=-39;x<=39;x++){
   const a=Math.abs(x),f=x*direction;
   const arm=kind==='exercise'&&((col===1&&a>15)||(col===2&&x>15));
   const gap=side?16:sit?21:kind==='exercise'?19:26;
   const shoulder=-4.6+5.4*(Math.max(0,a-7)/(gap-7))**1.72;
   let edge;
   if(side){
    if(f<-8)edge=-(f+9)*(f+9)*.035;
    else if(f<0)edge=-.25-(f+8)*.5;
    else if(f<6)edge=-4;
    else edge=long?-6:f>15?-4:2-Math.abs(f-8)*.48;
   }
   else if(back)edge=long?6-a*.31:-a*.38;
   else edge=a<=13?.45-.033*a*a:a<=20?-5.3:-6;
   if(long&&!side&&!back)edge=a<6?1:1-(a-5)*.23;
   if(!side&&id==='f_buns'&&a>18)edge=-7;
   if(!side&&back&&id==='m_band'&&x>7)edge=Math.max(edge,1-Math.abs(a-15)*1.35);
   if(side&&id==='m_band'&&f>15)edge=Math.max(edge,2-Math.abs(f-21)*.54);
   if(side&&id==='f_buns'&&f>6)edge=-8;
   const off=(cy*img.width+cx+x)*4;
   const upper=Math.max(r*fh-cy,-71);
   // 举臂与站立共享同一面部轮廓；按列倒序处理，使第 0 列始终保持原样。
   const neutral=arm?c*fw*4:0;
   const cheeks=long&&!side&&!back&&a>=11&&a<=19;
   const tips=long&&(side?f>=5:back||a>=11);
   for(let y=upper;y<=5;y++){
    const i=off+y*stride;
    // 留住垂发和发带的末端；抬手处沿衣袖内缘遮挡。
    // 长发正面的两缕头发紧贴脸，颊边必须与下颌同步，不能把皮肤当成发梢。
    const shift=cheeks?Math.min(-y,rise):tips&&y>-18?Math.max(0,Math.round((-y-4)*rise/14)):rise;
    const j=i+shift*stride-neutral;
    if(tips&&y>=(cheeks?0:-4))continue;
    let color=null,zone=0;
    if((y+shift<=edge||tips)&&(!arm||d[j+3]>64&&!(mask[j]&bit))){
      d[i]=d[j];d[i+1]=d[j+1];d[i+2]=d[j+2];d[i+3]=d[j+3];
      mask[i]=mask[j]&bit;mask[i+1]=mask[j+1]&bit;
      continue;
    }
    if(arm&&a>=13-y*.43){
     if(a>26-y*.46||y<=-39||y>2)continue;
     const inner=a-13+y*.43;
     color=inner<=2?ink:inner<5?0xd89b5b:linen;
     zone=inner<=2?0:1;
    }
    if(side&&id==='m_band'&&f>16&&y>=0&&y<4){color=-1;zone=0}
    else if(color===null&&(y<0||y<=2&&a>gap-5&&a<gap+2)){
     if(y<shoulder)color=long&&!side&&!back&&a<=11?0x352936:-1;
     else if(y<shoulder+2.5)color=ink;
     else if(y<1){
      if(!side&&a>10&&a<14)color=ink;
      else {color=linen;zone=1}
     }
    }
    // 细颈在衣领处自然展开，明暗随朝向变化，反向时保持原有左右发饰。
    const nx=side?f+2+Math.max(0,-y-3)*.39:x,ax=Math.abs(nx);
    const neck=(id==='f_buns'||long?5.0:5.5)+(side?.7:0)+Math.max(0,y+3)*.46;
    const end=(back?3:side?2:4)-ax*(back?.26:side?.39:.77);
    if(y<=end&&ax<=neck+1.7){
     if(ax>neck||y>end-1.3){color=ink;zone=0}
     else {
      zone=2;
      const shade=side?.6+nx*.46:2.5-ax*.15;
      color=y<=-rise+shade||nx>neck-1.8?shadow:nx<-neck+1.8?rim:skin;
     }
    }
    if(color!==null){
     d[i]=color>>16&255;d[i+1]=color>>8&255;d[i+2]=color&255;d[i+3]=color<0?0:255;
     mask[i]=zone===1?bit:0;mask[i+1]=zone===2?bit:0;
    }
   }
  }
 }
}
const picker=()=>document.getElementById('lookPicker');
const el=id=>document.getElementById(id);
const Look={choices,skins,original,current,bitFor,tintSkin,poseVisitor,sourceKey,draft:null,mode:'enter',
 open(mode,old){
  Look.returnFocus=document.activeElement;Look.mode=mode;Look.draft=current();
  if(Look.draft&&Look.draft.id==='original'&&mode==='enter')Look.draft=null;
  Look.skin=Look.draft?Look.draft.skin:'light';Look.previewRow=0;
  el('lookTitle').textContent=mode==='bag'?'更换访客形象':'选择访客形象';
  el('lookSkip').classList.toggle('hidden',!(mode==='enter'&&old));
  el('lookCancel').classList.remove('hidden');el('lookCancel').textContent=mode==='bag'?'取消':'返回';
  if(mode==='enter')el('login').inert=true;
  picker().classList.remove('hidden');Look.render();
  const first=picker().querySelector('.look-choice');if(first)first.focus();
 },
 render(focus){
  const list=el('lookChoices');list.replaceChildren();
  const items=Look.mode==='bag'?[{...original,name:'访客·原貌'},...choices]:choices;
  for(const item of items){
   const button=document.createElement('button');button.type='button';button.className='look-choice';
   button.dataset.lookId=item.id;button.dataset.lookGender=item.gender;
   const selected=Look.draft&&Look.draft.id===item.id;button.setAttribute('aria-pressed',selected?'true':'false');
   const canvas=document.createElement('canvas');drawFrame(canvas,item,0);
   const text=document.createElement('span');text.textContent=(item.gender==='male'?'男 · ':item.gender==='female'?'女 · ':'')+item.name;
   button.append(canvas,text);button.onclick=()=>{Look.draft={id:item.id,gender:item.gender,skin:Look.skin};Look.render({kind:'look',id:item.id})};list.append(button);
  }
  const skinList=el('lookSkins');skinList.replaceChildren();
  for(const skin of skins){const button=document.createElement('button');button.type='button';button.textContent=skin.name;
   button.dataset.skin=skin.id;button.setAttribute('aria-pressed',skin.id===Look.skin?'true':'false');
   button.onclick=()=>{Look.skin=skin.id;if(Look.draft)Look.draft.skin=skin.id;Look.render({kind:'skin',id:skin.id})};skinList.append(button)}
  el('lookConfirm').disabled=!Look.draft;Look.renderPreview();
  if(focus){const target=(focus.kind==='look'?list:skinList).querySelector(focus.kind==='look'?'[data-look-id="'+focus.id+'"]':'[data-skin="'+focus.id+'"]');if(target)target.focus()}
 },
 renderPreview(){
  const canvas=el('lookPreview');
  const item=Look.draft?(byId(Look.draft.id)||original):choices[0];
  el('lookPreviewLabel').textContent=Look.draft?(item.name||'访客·原貌'):'点下方形象试一试';
  for(const button of el('lookDirections').querySelectorAll('button'))button.setAttribute('aria-pressed',Number(button.dataset.row)===Look.previewRow?'true':'false');
  drawFrame(canvas,item,Look.previewRow);
 },
 save(value){
  if(Look.mode==='enter')el('login').inert=false;
  sessionLook=value;Store.set('look',value);picker().classList.add('hidden');
  const stored=Store.get('look',null),saved=stored&&stored.id===value.id&&stored.gender===value.gender&&stored.skin===value.skin;
  if(Look.mode==='enter'){Game.enter();if(!saved)Game.ui.toast('形象未能保存，本次仍可使用');return}
  if(Robe.RobeTex._shared)Object.values(Robe.RobeTex._shared).forEach(tex=>tex.apply(Robe.cur,Robe.cur,1));
  if(Look.returnFocus)Look.returnFocus.focus();
  Game.ui.toast(saved?'已换好访客形象':'形象未能保存，本次仍可使用');
 }
};
el('lookDirections').addEventListener('click',event=>{const button=event.target.closest('button[data-row]');if(!button)return;Look.previewRow=Number(button.dataset.row);Look.renderPreview()});
el('lookConfirm').onclick=()=>{if(Look.draft)Look.save({...Look.draft,skin:Look.skin})};
el('lookSkip').onclick=()=>Look.save({...original});
el('lookCancel').onclick=()=>{picker().classList.add('hidden');if(Look.mode==='enter')el('login').inert=false;if(Look.returnFocus)Look.returnFocus.focus()};
picker().addEventListener('keydown',event=>{
 if(event.key==='Escape'&&Look.mode==='enter'){event.stopPropagation();event.preventDefault();el('lookCancel').click();return}
 if(event.key!=='Tab')return;
 const buttons=[...picker().querySelectorAll('button:not([disabled])')].filter(button=>button.offsetParent!==null);
 if(!buttons.length)return;const first=buttons[0],last=buttons[buttons.length-1];
 if(event.shiftKey&&(document.activeElement===first||!picker().contains(document.activeElement))){event.preventDefault();last.focus()}
 else if(!event.shiftKey&&(document.activeElement===last||!picker().contains(document.activeElement))){event.preventDefault();first.focus()}
});
window.Look=Look;
})();
