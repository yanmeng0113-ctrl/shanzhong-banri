import json,sys,os,numpy as np
from PIL import Image
from scipy import ndimage
def run(sfdir,sheet,rows,cols,names,outdir,eye=(23,17,14),band=0.42):
    j=json.load(open(sfdir+'/scale-frames.json'))
    im=np.asarray(Image.open(sheet).convert('RGBA')).astype(int)
    H,W=im.shape[0]//rows,im.shape[1]//cols
    sc=j['scale']; ax,ay=j['source_anchor']; ox,oy=j['anchor_px']
    os.makedirs(outdir,exist_ok=True)
    for fr,name in zip(j['frames'],names):
        r,c=fr['cell']; cell=im[r*H:(r+1)*H,c*W:(c+1)*W]
        x0,y0,x1,y1=fr['measure']['bbox']; bh=y1-y0
        dark=(cell[...,3]>0)&(cell[...,:3].max(-1)<60)
        dark[:y0+int(bh*0.12)]=0; dark[y0+int(bh*band):]=0
        out=np.asarray(Image.open(os.path.join(sfdir,fr['output']['path'])).convert('RGBA')).copy()
        lab,n=ndimage.label(dark)
        pts=[]
        for i in range(1,n+1):
            ys,xs=np.nonzero(lab==i)
            if len(ys)<12 or len(ys)>90: continue
            m=lab==i; ring=ndimage.binary_dilation(m,iterations=3)&~ndimage.binary_dilation(m,iterations=1)
            rp=cell[ring]; skin=((rp[:,0]>200)&(rp[:,1]>140)&(rp[:,1]<215)&(rp[:,2]<190)).mean()
            if skin<0.35: continue
            pts.append((xs.mean(),ys.mean(),len(ys)))
        if pts:
            my=min(p[1] for p in pts); pts=[p for p in pts if p[1]<my+(14 if band<0.3 else 6)]
        for (sx,sy,area) in pts:
            px=int(round((sx-ax)*sc+ox+fr['shift'][0]-0.5)); py=int(round((sy-ay)*sc+oy+fr['shift'][1]-0.5))
            if 0<=px<48 and 0<=py<48 and out[py,px,3]>0:
                out[py,px,:3]=eye
                if py+1<48: out[py+1,px,:3]=eye
        Image.fromarray(out.astype(np.uint8)).save(os.path.join(outdir,name+'.png'))
        print(name,[(round(p[0]),round(p[1]),p[2]) for p in pts])
run('sf3/fb','gen/hero_frontback_key.png',2,4,[f'down-{i}' for i in range(4)]+[f'up-{i}' for i in range(4)],'eyes3',band=0.42)
run('sf3/side','gen/hero_side_t2_key.png',2,2,[f'right-{i}' for i in range(4)],'eyes3',band=0.25)
