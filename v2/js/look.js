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
 const data=draw(mask).data,img=tintSkin(draw(source),data,Look.skin,item.id);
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
const picker=()=>document.getElementById('lookPicker');
const el=id=>document.getElementById(id);
const Look={choices,skins,original,current,bitFor,tintSkin,sourceKey,draft:null,mode:'enter',
 open(mode,old){
  Look.returnFocus=document.activeElement;Look.mode=mode;Look.draft=current();
  if(Look.draft&&Look.draft.id==='original'&&mode==='enter')Look.draft=null;
  Look.skin=Look.draft?Look.draft.skin:'light';Look.previewRow=0;
  el('lookTitle').textContent=mode==='bag'?'更换访客形象':'选择访客形象';
  el('lookSkip').classList.toggle('hidden',!(mode==='enter'&&old));
  el('lookCancel').classList.remove('hidden');el('lookCancel').textContent=mode==='bag'?'取消':'返回';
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
el('lookCancel').onclick=()=>{picker().classList.add('hidden');if(Look.returnFocus)Look.returnFocus.focus()};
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
