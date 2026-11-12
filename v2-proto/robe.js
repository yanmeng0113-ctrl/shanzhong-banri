// 袍色系统：累计登录天数解锁袍子颜色；只重映射袍子像素（掩码 hero_robe_mask.png），描边/阴影层次保留。
(function(){
const TIERS=[
 {id:'cream',name:'米白',days:1, hex:null},          // 原画
 {id:'greyblue',name:'灰蓝',days:3, hex:'#8ea4bd'},
 {id:'tea',name:'茶褐',days:7, hex:'#a07a58'},
 {id:'bamboo',name:'竹青',days:14,hex:'#7fa785'},
 {id:'ochre',name:'赭红',days:30,hex:'#b85f45'},
];
const P=new URLSearchParams(location.search);
const TEST=P.has('days');                 // 测试模式：用独立命名空间，不污染真实数据
const NS=TEST?'yq_test_':'yq_';
if(P.has('reset')) Object.keys(localStorage).filter(k=>k.startsWith(NS)).forEach(k=>localStorage.removeItem(k));
const ls={get:(k,d)=>{try{const v=localStorage.getItem(NS+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
          set:(k,v)=>localStorage.setItem(NS+k,JSON.stringify(v))};
function localDate(d=new Date()){const z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())}
// 记录登录日（本地日期去重）
function recordLogin(){
  const dates=ls.get('login_dates',[]);const t=localDate();
  if(!dates.includes(t)){dates.push(t);ls.set('login_dates',dates)}
  return dates.length;
}
function loginDays(){
  const real=recordLogin();
  if(TEST){const n=Math.max(1,parseInt(P.get('days'))||1);return n}
  return real;
}
const unlocked=n=>TIERS.filter(t=>n>=t.days);
// ---- 颜色工具 ----
const hex2rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function rgb2hsl([r,g,b]){r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b);let h=0,s=0,l=(M+m)/2;
 if(M!==m){const d=M-m;s=l>.5?d/(2-M-m):d/(M+m);h=M===r?(g-b)/d+(g<b?6:0):M===g?(b-r)/d+2:(r-g)/d+4;h/=6}return[h,s,l]}
function hsl2rgb([h,s,l]){if(!s)return[l,l,l].map(v=>Math.round(v*255));const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;
 const f=t=>{t<0&&(t+=1);t>1&&(t-=1);return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p};return[f(h+1/3),f(h),f(h-1/3)].map(v=>Math.round(v*255))}
const BASE_L=rgb2hsl(hex2rgb('#f8dcab'))[2]; // 原袍主色亮度
// 原色 -> 目标色：保留原像素相对亮度（明暗层次），换色相/饱和度
function mapColor(rgb,tier){
  if(!tier.hex)return rgb;
  const [th,ts,tl]=rgb2hsl(hex2rgb(tier.hex));const l=rgb2hsl(rgb)[2];
  const nl=Math.max(0.08,Math.min(0.95,l*(tl/BASE_L)));
  return hsl2rgb([th,ts*(0.75+0.5*(1-l)),nl]);
}
// ---- 纹理重映射 ----
class RobeTex{
  constructor(scene,srcKey,maskKey,outKey){
    const src=scene.textures.get(srcKey).getSourceImage(),mask=scene.textures.get(maskKey).getSourceImage();
    this.w=src.width;this.h=src.height;
    const c=document.createElement('canvas');c.width=this.w;c.height=this.h;const g=c.getContext('2d');
    g.drawImage(src,0,0);this.orig=g.getImageData(0,0,this.w,this.h);
    g.clearRect(0,0,this.w,this.h);g.drawImage(mask,0,0);const md=g.getImageData(0,0,this.w,this.h).data;
    this.idx=[];this.cache={};
    for(let i=0;i<md.length;i+=4) if(md[i+3]>0) this.idx.push(i);
    this.tex=scene.textures.createCanvas(outKey,this.w,this.h);
    for(let f=0;f<24;f++)this.tex.add(f,0,(f%6)*48,Math.floor(f/6)*48,48,48);
    this.apply(TIERS[0],TIERS[0],1);
  }
  colorsFor(tier){if(this.cache[tier.id])return this.cache[tier.id];const o=this.orig.data,out=new Uint8ClampedArray(this.idx.length*3);
    this.idx.forEach((i,k)=>{const m=mapColor([o[i],o[i+1],o[i+2]],tier);out.set(m,k*3)});return this.cache[tier.id]=out}
  apply(from,to,t){ // t∈[0,1] 渐变
    const a=this.colorsFor(from),b=this.colorsFor(to);const img=new ImageData(new Uint8ClampedArray(this.orig.data),this.w,this.h);const d=img.data;
    this.idx.forEach((i,k)=>{for(let j=0;j<3;j++)d[i+j]=Math.round(a[k*3+j]+(b[k*3+j]-a[k*3+j])*t)});
    this.tex.context.putImageData(img,0,0);this.tex.refresh();
  }
}
// ---- 音效：合成的清亮铃声（Web Audio，无外部素材） ----
let AC=null;
function audio(){if(!AC){const C=window.AudioContext||window.webkitAudioContext;if(C)AC=new C()}if(AC&&AC.state==='suspended')AC.resume();return AC}
function chime(){
  const ac=audio();if(!ac)return;const t0=ac.currentTime+0.02;
  [[784,0],[1046.5,0.12],[1318.5,0.24]].forEach(([f,dt])=>{
    [1,2.76].forEach((m,j)=>{const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=f*m;
      const t=t0+dt;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(j?0.03:0.12,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+(j?0.6:1.6));
      o.connect(g).connect(ac.destination);o.start(t);o.stop(t+1.7)});
  });
}
window.Robe={TIERS,TEST,ls,localDate,loginDays,unlocked,RobeTex,chime,audio,mapColor,hex2rgb};
})();
