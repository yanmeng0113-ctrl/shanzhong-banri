// 点击寻路使用与 Phaser 角色脚部碰撞框一致的稀疏网格。
// 坐标是精灵原点（脚底），而非图片左上角。
(function(root){
 'use strict';
 const CELL=8, HALF=4;
 function isFree(map,x,y){
  // 额外留出约 2 px，避免每个网格拐点的到达误差擦碰障碍角。
  if(x<10||x>map.w-10||y<11||y>map.h) return false;
  return !(map.blocks||[]).some(([bx,by,bw,bh])=>x>bx-10&&x<bx+bw+10&&y>by-2&&y<by+bh+11);
 }
 function lineFree(map,a,b){
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/3));
  for(let i=1;i<=n;i++) if(!isFree(map,a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n)) return false;
  return true;
 }
 class Heap{
  constructor(){this.a=[]}
  push(v){const a=this.a;a.push(v);let i=a.length-1;while(i){const p=(i-1)>>1;if(a[p].f<=v.f)break;a[i]=a[p];i=p}a[i]=v}
  pop(){const a=this.a,r=a[0],v=a.pop();if(a.length){let i=0;while(true){let j=i*2+1;if(j>=a.length)break;if(j+1<a.length&&a[j+1].f<a[j].f)j++;if(a[j].f>=v.f)break;a[i]=a[j];i=j}a[i]=v}return r}
  get length(){return this.a.length}
 }
 function find(map,start,goal,options={}){
  const cols=Math.floor(map.w/CELL),rows=Math.floor(map.h/CELL),size=cols*rows;
  const pos=id=>({x:(id%cols)*CELL+HALF,y:Math.floor(id/cols)*CELL+HALF});
  const free=new Uint8Array(size);let origin=-1,closest=Infinity;
  const startFree=isFree(map,start.x,start.y);
  for(let id=0;id<size;id++){
   const p=pos(id);if(!isFree(map,p.x,p.y))continue;free[id]=1;
   const d=(p.x-start.x)**2+(p.y-start.y)**2;
   if(d<closest&&(!startFree||lineFree(map,start,p))){origin=id;closest=d}
  }
  if(origin<0)return {points:[],start,recovered:false,reached:false};
  const initial=pos(origin),recovered=!startFree;
  const cost=new Float64Array(size);cost.fill(Infinity);cost[origin]=0;
  const prev=new Int32Array(size);prev.fill(-1);
  const done=new Uint8Array(size),queue=new Heap();
  // 活动与出口可指定矩形站位，距离按矩形最近边而非中心计算。
  const rect=options.rect;
  const distance=id=>{const p=pos(id);if(rect){const dx=Math.max(rect.x-p.x,0,p.x-rect.x-rect.w),dy=Math.max(rect.y-p.y,0,p.y-rect.y-rect.h);return Math.hypot(dx,dy)}return Math.hypot(p.x-goal.x,p.y-goal.y)};
  const reach=Math.max(0,Number(options.reach)||0);
  const goalFree=isFree(map,goal.x,goal.y);
  const isGoal=id=>distance(id)<=Math.max(reach,!rect&&goalFree?CELL*.72:0);
  queue.push({id:origin,f:distance(origin)});let best=origin,bestDist=distance(origin),reached=false;
  while(queue.length){
   const current=queue.pop().id;if(done[current])continue;done[current]=1;
   const d=distance(current);if(d<bestDist){best=current;bestDist=d}
   if(isGoal(current)){best=current;reached=true;break}
   const col=current%cols,row=Math.floor(current/cols);
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=col+dx,y=row+dy;if(x<0||y<0||x>=cols||y>=rows)continue;
    const next=y*cols+x;if(!free[next]||done[next])continue;
    const newCost=cost[current]+CELL;
    if(newCost<cost[next]){cost[next]=newCost;prev[next]=current;queue.push({id:next,f:newCost+distance(next)})}
   }
  }
  const points=[];for(let id=best;id!==-1;id=prev[id])points.push(pos(id));points.reverse();
  return {points,start:initial,recovered,reached};
 }
 const api={find,isFree};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WorldPath=api;
})(typeof window!=='undefined'?window:globalThis);
