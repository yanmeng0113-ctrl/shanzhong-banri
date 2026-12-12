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
const skinColors=new Set(['248,211,161','237,169,119','219,147,98','170,117,81']);
// 角色脸部还用了与衣服共用的暖色阶，只在各动作的头部范围内处理。
const faceShades=new Set(['227,192,143','213,181,134','201,166,121','236,204,155',
 '244,219,169','187,154,113','179,142,102','154,124,89','166,133,95']);
const byId=id=>choices.find(item=>item.id===id);
const current=()=>{
 const value=sessionLook||Store.get('look',null);
 if(!value||typeof value!=='object'||!skins.some(s=>s.id===value.skin))return null;
 if(value.id==='original'&&value.gender==='original')return {...original,skin:value.skin};
 const item=byId(value.id);
 return item&&item.gender===value.gender?{id:item.id,gender:item.gender,skin:value.skin}:null;
};
function tintSkin(image,mask,skin){
 if(skin==='light')return image;
 const factor=skin==='deep'?[.61,.56,.52]:[.81,.76,.70],d=image.data;
 // 行走表为 6×4 个 48×48 帧，选角预览为单帧；坐姿为 2×32×42，晨练为 5×56×56。
 const sit=image.height===42,exercise=image.height===56;
 const fw=sit?32:exercise?56:48,fh=sit?42:exercise?56:48;
 const bounds=sit?{top:9,bottom:20}:exercise?{top:16,bottom:29}:{top:10,bottom:21};
 // 表中裙摆和坐垫也使用了肤色色阶。只在脸、露出的手及腿部范围染色。
 const legStart=[38,32,38,33,38,38,36,38,36,35,38,38,36,38,36,38,38,38,38,37,37,37,38,38];
 for(let i=0;i<d.length;i+=4){
  const color=d[i]+','+d[i+1]+','+d[i+2],p=i/4,x0=p%image.width,y0=Math.floor(p/image.width);
  const x=x0%fw,y=y0%fh,frame=Math.floor(y0/fh)*(image.width/fw)+Math.floor(x0/fw);
  const face=y>=bounds.top&&y<bounds.bottom;
  const raised=exercise&&(frame===1||frame===2)&&y>=8&&y<16&&((x>=18&&x<=22)||(x>=32&&x<=36));
  const hands=sit?frame===0&&y>=27&&y<=30&&x>=11&&x<=23:
   exercise?y>=29&&y<=40&&(x<=20||x>=35):y>=28&&y<=34&&(x<=18||x>=31);
  const legs=!sit&&(exercise?frame!==3&&y>=46:y>=legStart[frame]);
  const selected=(face||raised)?skinColors.has(color)||faceShades.has(color):(hands||legs)&&skinColors.has(color);
  if(!d[i+3]||mask[i+3]||!selected)continue;
  for(let j=0;j<3;j++)d[i+j]=Math.round(d[i+j]*factor[j]);
 }
 return image;
}
function sourceKey(base,look){
 if(!look||look.id==='original')return base;
 const kind={hero_src:'walk',sit_src:'sit',lian_src:'exercise'}[base];
 return kind?'look_'+look.id+'_'+kind:base;
}
const picker=()=>document.getElementById('lookPicker');
const el=id=>document.getElementById(id);
const Look={choices,skins,original,current,tintSkin,sourceKey,draft:null,mode:'enter',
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
   const canvas=document.createElement('canvas');canvas.width=48;canvas.height=48;
   const source=Game.game.textures.get(sourceKey('hero_src',item)).getSourceImage();
   const mask=Game.game.textures.get('hero_mask').getSourceImage();
   const ctx=canvas.getContext('2d');ctx.drawImage(source,192,0,48,48,0,0,48,48);
   const m=document.createElement('canvas');m.width=48;m.height=48;const mc=m.getContext('2d');mc.drawImage(mask,192,0,48,48,0,0,48,48);
   ctx.putImageData(tintSkin(ctx.getImageData(0,0,48,48),mc.getImageData(0,0,48,48).data,Look.skin),0,0);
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
  const canvas=el('lookPreview'),ctx=canvas.getContext('2d');ctx.clearRect(0,0,48,48);
  const item=Look.draft?(byId(Look.draft.id)||original):choices[0];
  el('lookPreviewLabel').textContent=Look.draft?item.name:'点下方形象试一试';
  for(const button of el('lookDirections').querySelectorAll('button'))button.setAttribute('aria-pressed',Number(button.dataset.row)===Look.previewRow?'true':'false');
  if(!item)return;
  const source=Game.game.textures.get(sourceKey('hero_src',item)).getSourceImage(),mask=Game.game.textures.get('hero_mask').getSourceImage();
  const m=document.createElement('canvas');m.width=48;m.height=48;const mc=m.getContext('2d');
  ctx.drawImage(source,192,Look.previewRow*48,48,48,0,0,48,48);mc.drawImage(mask,192,Look.previewRow*48,48,48,0,0,48,48);
  ctx.putImageData(tintSkin(ctx.getImageData(0,0,48,48),mc.getImageData(0,0,48,48).data,Look.skin),0,0);
 },
 save(value){
  sessionLook=value;Store.set('look',value);picker().classList.add('hidden');
  const stored=Store.get('look',null),saved=stored&&stored.id===value.id&&stored.gender===value.gender&&stored.skin===value.skin;
  if(Look.mode==='enter'){Game.enter();if(!saved)Game.ui.toast('形象未能保存，本次仍可使用');return}
  if(Robe.RobeTex._shared)Object.values(Robe.RobeTex._shared).forEach(tex=>tex.apply(Robe.cur,Robe.cur,1));
  const w=window.__world;if(w&&w.robe)w.robe.apply(Robe.cur,Robe.cur,1);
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
