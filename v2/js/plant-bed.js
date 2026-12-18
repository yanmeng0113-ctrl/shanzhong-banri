// 每块地种两排、每排三株：后排小一点、前排大一点，根部落在垄沟上，脚下一块椭圆阴影（往右下偏，跟地图里树影同方向）。
// 药圃小游戏和道观地图共用这一个画法，保证两边透视一致。
function plantBed(scene,[x0,y0,x1,y1],tex,st,out,depth){const w=x1-x0,h=y1-y0,rows=[[.47,.68,0],[.9,.78,1]];
 rows.forEach(([fy,sc,r])=>{for(let k=0;k<3;k++){const x=x0+w*(k+.5)/3+(r?w*.06:-w*.06),y=y0+h*fy,s=st==='seed'?sc*.9:sc;
  const fr=scene.textures.get(tex).getSourceImage(),sw=fr.width*s;
  const sh=scene.add.ellipse(x+1.5,y-.5,sw*.85,Math.max(3,sw*.28),0x1a0e06,.38);out.push(sh);
  const im=scene.add.image(x,y+.5,tex).setOrigin(.5,1).setScale(s);out.push(im);
  if(depth!=null){sh.setDepth(depth(y)-.5);im.setDepth(depth(y))}
  if(st==='ready')scene.tweens.add({targets:im,angle:{from:-2.5,to:2.5},duration:1400+k*220+r*150,yoyo:true,repeat:-1,ease:'Sine.easeInOut'})}})}
