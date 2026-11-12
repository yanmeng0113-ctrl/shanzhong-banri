# 原创合成无词哼唱（"嗯/m" 鼻音），五声音阶原创旋律，不引用任何既有曲调；不用 TTS、不用录音
import numpy as np, scipy.signal as ss, wave, subprocess
SR=44100; rng=np.random.default_rng(7)
def notes_to_f0(seq,base,dur_unit):
    # seq: [(degree, beats)]，degree 为五声音级序号（可负），None=换气
    P=[0,2,4,7,9]
    f=[];amp=[]
    for d,b in seq:
        n=int(b*dur_unit*SR)
        if d is None: f+= [f[-1] if f else base]*n; amp+=[0]*n; continue
        o,i=divmod(d,5); fr=base*2**((P[i]+12*o)/12)
        f+=[fr]*n; a=np.ones(n); amp+=list(a)
    f=np.array(f); amp=np.array(amp,float)
    # 音高滑音（滑过 ~120ms）与包络平滑
    k=int(.12*SR); f=np.convolve(np.pad(f,(k,k),'edge'),np.ones(k)/k,'same')[k:-k]
    ka=int(.25*SR); amp=np.convolve(np.pad(amp,(ka,ka),'edge'),np.ones(ka)/ka,'same')[ka:-ka]
    return f,amp
def voice(f0,amp,bright=1.0,vib=0.004):
    t=np.arange(len(f0))/SR
    f=f0*(1+vib*np.sin(2*np.pi*5.1*t+rng.random()*6)+0.002*np.convolve(rng.standard_normal(len(t)),np.ones(4000)/4000,'same')*30)
    ph=np.cumsum(f)/SR
    src=sum((1/h**1.6)*np.sin(2*np.pi*h*ph) for h in range(1,30) if h*f.max()<SR/2.2)
    # 鼻音 m：共振峰 ~260Hz（强）、~1000Hz（弱），反共振 ~ 750Hz；整体低通
    out=np.zeros_like(src)
    for fc,bw,g in [(260,80,1.0),(1050,200,.18*bright),(2300,300,.05*bright)]:
        b,a=ss.iirpeak(fc,fc/bw,SR); out+=g*ss.lfilter(b,a,src)
    b,a=ss.iirnotch(760,3,SR); out=ss.lfilter(b,a,out)
    b,a=ss.butter(2,1800,fs=SR); out=ss.lfilter(b,a,out)
    breath=ss.lfilter(*ss.butter(2,[300,2500],'band',fs=SR),rng.standard_normal(len(t)))*0.015
    return (out+breath)*amp
def reverb(x,sec=3.0,mix=.3):
    n=int(sec*SR); ir=rng.standard_normal(n)*np.exp(-np.arange(n)/SR*3/sec*2.3)
    ir=ss.lfilter(*ss.butter(1,3000,fs=SR),ir)
    w=ss.fftconvolve(x,ir)[:len(x)]; w/=np.abs(w).max()+1e-9; d=x/(np.abs(x).max()+1e-9)
    return (1-mix)*d+mix*w
def drone(n,base):
    t=np.arange(n)/SR
    d=sum(g*np.sin(2*np.pi*base*m*t+0.3*np.sin(2*np.pi*.05*t)) for m,g in [(.5,.5),(1,.3),(1.5,.12)])
    return d*0.12*np.minimum(1,t/3)*np.minimum(1,(n/SR-t)/3)
def save(name,x):
    x=x/np.abs(x).max()*0.5  # 约 -6 dBFS 峰值，线上会再压低
    fade=int(2*SR); x[:fade]*=np.linspace(0,1,fade); x[-fade:]*=np.linspace(1,0,fade)
    with wave.open(name+'.wav','wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((x*32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',name+'.wav','-codec:a','libmp3lame','-b:a','96k',name+'.mp3'],check=True)
# A 心经风（原创）：D 宫，舒缓上行再回落，每句 4 小节后换气
A=[(0,2),(1,1),(2,3),(None,.6),(2,1),(3,1),(4,2),(3,1),(2,3),(None,.6),(4,1.5),(3,.5),(2,1),(1,1),(2,2),(1,1),(0,3),(None,.8),
   (-1,1),(0,1),(1,2),(2,1),(1,1),(0,4),(None,1)]
# B 大悲咒风（原创）：近似"念诵调"——以一个持续诵音为主，小幅上下环绕，循环往复
B=[]
for k in range(4):
    B+= [(2,.5),(2,.5),(2,.5),(3,.5),(2,1),(1,.5),(2,.5),(2,.5),(2,.5),(1,1),(0,1.5),(None,.4)]
    B+= [(1,.5),(2,.5),(3,.5),(4,1),(3,.5),(2,.5),(2,2),(None,.5)]
# C 单音持诵：一口气一个长音，配低持续音（最中性，可垫在念经下面）
C=[(0,6),(None,1),(1,5),(None,1),(0,6),(None,1),(-1,5),(None,1),(0,8),(None,1.5)]
for nm,seq,base,unit,voices in [('hum_A_xinjing_style',A,146.8,0.75,1),('hum_A2_xinjing_style_trio',A,146.8,0.75,3),
                                ('hum_B_dabei_style',B,130.8,0.42,1),('hum_C_single_tone',C,130.8,0.8,2)]:
    f0,amp=notes_to_f0(seq,base,unit)
    x=voice(f0,amp)
    if voices>1:
        for v in range(1,voices):
            sh=int(rng.uniform(.03,.09)*SR); fv,av=f0*(2**(rng.uniform(-8,8)/1200)),amp
            if v==2: fv=fv/2  # 低八度
            x+= .6*np.roll(voice(fv,av,bright=.8),sh)
    x=x+drone(len(x),base)*np.abs(x).max()
    save(nm,reverb(x))
    print(nm,round(len(x)/SR,1),'s')
