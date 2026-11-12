// 袍色系统：累计登录天数解锁；只重映射袍子的 6 个色阶（掩码 hero_robe_mask.png），描边、阴影、皮肤、腰带、行囊不变。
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
  fr=fr||{fw:48,fh:48,n:24,cols:6};RobeTex._shared=RobeTex._shared||{};
  if(scene.textures.exists(outKey)&&RobeTex._shared[outKey]){Object.assign(this,RobeTex._shared[outKey]);return}
  const src=scene.textures.get(srcKey).getSourceImage(),mask=scene.textures.get(maskKey).getSourceImage();
  this.scene=scene;this.srcKey=srcKey;
  this.w=src.width;this.h=src.height;const c=document.createElement('canvas');c.width=this.w;c.height=this.h;const g=c.getContext('2d');
  g.drawImage(src,0,0);this.orig=g.getImageData(0,0,this.w,this.h);g.clearRect(0,0,this.w,this.h);g.drawImage(mask,0,0);
  const md=g.getImageData(0,0,this.w,this.h).data;this.mask=md;this.idx=[];for(let i=0;i<md.length;i+=4)if(md[i+3]>0)this.idx.push(i);
  this.cache={};this.tex=scene.textures.createCanvas(outKey,this.w,this.h);
  for(let f=0;f<fr.n;f++)this.tex.add(f,0,(f%fr.cols)*fr.fw,Math.floor(f/fr.cols)*fr.fh,fr.fw,fr.fh);
  this.lookSig=null;RobeTex._shared[outKey]=this;
 }
 setLook(){const look=Look.current()||Look.original,sig=look.id+':'+look.skin;if(sig===this.lookSig)return;
  const source=this.scene.textures.get(Look.sourceKey(this.srcKey,look)).getSourceImage();
  const c=document.createElement('canvas');c.width=this.w;c.height=this.h;const g=c.getContext('2d');g.drawImage(source,0,0);
  this.orig=Look.tintSkin(g.getImageData(0,0,this.w,this.h),this.mask,look.skin);this.cache={};this.lookSig=sig}
 colorsFor(t){if(this.cache[t.id])return this.cache[t.id];const o=this.orig.data,out=new Uint8ClampedArray(this.idx.length*3);this.idx.forEach((i,k)=>out.set(mapColor([o[i],o[i+1],o[i+2]],t),k*3));return this.cache[t.id]=out}
 apply(from,to,t){this.setLook();const a=this.colorsFor(from),b=this.colorsFor(to),img=new ImageData(new Uint8ClampedArray(this.orig.data),this.w,this.h),d=img.data;
  this.idx.forEach((i,k)=>{for(let j=0;j<3;j++)d[i+j]=Math.round(a[k*3+j]+(b[k*3+j]-a[k*3+j])*t)});this.tex.context.putImageData(img,0,0);this.tex.refresh()}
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
