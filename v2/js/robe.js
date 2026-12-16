// 袍色按登录天数解锁。掩码的红、绿通道分别记录各访客的衣料和肤色范围。
(function(){
const TIERS=[
 {id:'cream',name:'米白',days:1,hex:null},
 {id:'greyblue',name:'灰蓝',days:3,hex:'#8ea4bd'},
 {id:'tea',name:'茶褐',days:7,hex:'#a07a58'},
 {id:'bamboo',name:'竹青',days:14,hex:'#7fa785'},
 {id:'ochre',name:'赭红',days:30,hex:'#b85f45'},
];
const hex2rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function rgb2hsl([r,g,b]){r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b);let h=0,s=0,l=(M+m)/2;if(M!==m){const d=M-m;s=l>.5?d/(2-M-m):d/(M+m);h=M===r?(g-b)/d+(g<b?6:0):M===g?(b-r)/d+2:(r-g)/d+4;h/=6}return[h,s,l]}
function hsl2rgb([h,s,l]){if(!s)return[l,l,l].map(v=>Math.round(v*255));const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;const f=t=>{t<0&&(t+=1);t>1&&(t-=1);return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p};return[f(h+1/3),f(h),f(h-1/3)].map(v=>Math.round(v*255))}
const BASE_L=rgb2hsl(hex2rgb('#f4dba9'))[2];
function mapColor(rgb,tier){if(!tier.hex)return rgb;const[th,ts,tl]=rgb2hsl(hex2rgb(tier.hex));const l=rgb2hsl(rgb)[2];
  return hsl2rgb([th,Math.min(1,ts*(0.8+0.5*(1-l))),Math.max(.1,Math.min(.93,l*(tl/BASE_L)))])}
class RobeTex{
 constructor(scene,srcKey,maskKey,outKey,fr){
  const textures=scene.textures;
  RobeTex._shared=RobeTex._shared||Object.create(null);
  const shared=RobeTex._shared[outKey];
  // 同一张纹理只维护一份外观与调色状态，不保留已退出的场景。
  if(shared&&textures.exists(outKey)&&textures.get(outKey)===shared.tex)return shared;
  this.textures=textures;this.srcKey=srcKey;
  const src=textures.get(srcKey).getSourceImage(),mask=textures.get(maskKey).getSourceImage();
  this.w=src.width;this.h=src.height;
  const {n,cols}=fr||{n:24,cols:6},fw=this.w/cols,fh=this.h/Math.ceil(n/cols);
  this.tex=textures.createCanvas(outKey,this.w,this.h);
  // 只对缩小显示的人物纹理采样，地图、道具仍保持像素边缘。
  this.tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  for(let f=0;f<n;f++)this.tex.add(f,0,(f%cols)*fw,Math.floor(f/cols)*fh,fw,fh);
  const g=this.tex.context;
  g.drawImage(mask,0,0);this.mask=g.getImageData(0,0,this.w,this.h).data;
  g.clearRect(0,0,this.w,this.h);
  this.lookSig=null;RobeTex._shared[outKey]=this;
 }
 setLook(){
  const look=Look.current()||Look.original,sig=look.id+':'+look.skin;
  if(sig===this.lookSig)return;
  const source=this.textures.get(Look.sourceKey(this.srcKey,look)).getSourceImage();
  const g=this.tex.context,md=this.mask.slice(),bit=Look.bitFor(look.id);
  g.clearRect(0,0,this.w,this.h);g.drawImage(source,0,0);
  this.orig=g.getImageData(0,0,this.w,this.h);
  Look.poseVisitor(this.orig,md,look.id,{hero_src:'walk',sit_src:'sit',lian_src:'exercise'}[this.srcKey]);
  Look.tintSkin(this.orig,md,look.skin,look.id);
  const d=this.orig.data;
  // Phaser 已为 CanvasTexture 分配 ImageData。换形象时才复制底图，渐变只改衣料。
  this.tex.imageData.data.set(d);
  let count=0;
  for(let i=0;i<md.length;i+=4)if(md[i]&bit)count++;
  this.idx=new Uint32Array(count);this.colorOffsets=new Uint32Array(count);
  const offsets=new Map();this.palette=[];
  for(let i=0,k=0;i<md.length;i+=4){
   if(!(md[i]&bit))continue;
   const rgb=(d[i]<<16)|(d[i+1]<<8)|d[i+2];
   let offset=offsets.get(rgb);
   if(offset===undefined){
    offset=this.palette.length*3;offsets.set(rgb,offset);
    this.palette.push([d[i],d[i+1],d[i+2]]);
   }
   this.idx[k]=i;this.colorOffsets[k++]=offset;
  }
  this.cache=Object.create(null);this.colors=new Uint8ClampedArray(this.palette.length*3);
  this.lookSig=sig;this.painted=false;
 }
 colorsFor(t){
  if(this.cache[t.id])return this.cache[t.id];
  const out=new Uint8ClampedArray(this.colors.length);
  this.palette.forEach((rgb,k)=>out.set(mapColor(rgb,t),k*3));
  return this.cache[t.id]=out;
 }
 apply(from,to,t){
  this.setLook();
  const a=this.colorsFor(t===1?to:from),b=t===0?a:this.colorsFor(to),colors=this.colors;
  // 只在调色板上插值。相邻帧四舍五入后同色时无需重写和上传整张图集。
  let changed=!this.painted;
  for(let j=0;j<colors.length;j++){
   const v=Math.round(a[j]+(b[j]-a[j])*t);
   if(colors[j]!==v){colors[j]=v;changed=true}
  }
  if(!changed)return;
  const img=this.tex.imageData,d=img.data;
  for(let k=0;k<this.idx.length;k++){
   const i=this.idx[k],j=this.colorOffsets[k];
   d[i]=colors[j];d[i+1]=colors[j+1];d[i+2]=colors[j+2];
  }
  this.tex.context.putImageData(img,0,0);this.tex.refresh();this.painted=true;
 }
}
const Robe={TIERS,mapColor,hex2rgb,RobeTex,
 days:1,cur:TIERS[0],
 init(days){Robe.days=days;const un=Robe.unlocked();let id=Store.get('robe','cream');if(!un.find(t=>t.id===id))id='cream';Robe.cur=TIERS.find(t=>t.id===id);
   const seen=Store.get('robe_seen',['cream']);Robe.pending=un.filter(t=>!seen.includes(t.id))},
 unlocked(){return TIERS.filter(t=>Robe.days>=t.days)},
 markSeen(){const seen=Store.get('robe_seen',['cream']);Robe.pending.forEach(t=>seen.includes(t.id)||seen.push(t.id));Store.set('robe_seen',seen);Robe.pending=[]},
 chipColor(t){return t.hex?'rgb('+mapColor(hex2rgb('#f4dba9'),t).join(',')+')':'#f4dba9'}
};
window.Robe=Robe;
})();
