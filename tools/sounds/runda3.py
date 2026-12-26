src=open('wdz/tools/sounds/mix.py').read()
head=src.split("v('deszcz'")[0]; tail=src[src.index("out=Path('dz3')"):].replace("Path('dz3')","Path('dz4')").replace("open('zrodla.json','w')","open('zrodla3.json','w')")
exec(head)
def _fast(n):
    # Najbliższa większa długość wygodna dla szybkiej transformaty.
    k=1<<max(0,int(np.ceil(np.log2(n)))-3); return int(np.ceil(n/k)*k)
def _shape(self,x,lo,hi,steep=2.0):
    n=len(x); size=_fast(n); f=np.maximum(np.fft.rfftfreq(size,1/SR),1e-3)
    return np.fft.irfft(np.fft.rfft(x,size)/np.sqrt((1+(lo/f)**(2*steep))*(1+(f/hi)**(2*steep))),size)[:n]
m.Lab.shape=_shape
def _room(self,x,secs,wet,lo=150,hi=5000,wrap=False):
    t=np.arange(self.n(secs))/SR; tl=self.shape(self.r.standard_normal(len(t)),lo,hi)*np.exp(-6.9*t/secs); tl/=np.sqrt((tl**2).sum())
    n=len(x)+len(tl); size=_fast(n); return np.pad(x,(0,n-len(x)))+wet*np.fft.irfft(np.fft.rfft(x,size)*np.fft.rfft(tl,size),size)[:n]
m.Lab.room=_room
_load=load
def load(name,pitch=1.0,ch=1):
    global base
    if name.startswith('fast/'):
        keep=base; used.setdefault(cur[0],[]).append(name)
        raw=subprocess.run(['ffmpeg','-v','error','-i','npm3/fast/package/sounds/'+name[5:]+'.flac','-ac','1','-ar',str(int(SR/pitch)),'-f','f32le','-'],capture_output=True,check=True).stdout
        x=np.frombuffer(raw,'<f4').astype(float); return x/(np.abs(x).max()+1e-9)
    return _load(name,pitch,ch)
def moving(secs,pts,width=.8):
    """Szum, którego barwa wędruje: pts to (czas 0-1, środek pasma)."""
    n=int(secs*SR); out=np.zeros(n); k=24; hop=n/k; win=int(2*hop)
    for i in range(-1,k):
        u=(i+1)/k; f=np.exp(np.interp(u,[p[0] for p in pts],np.log([p[1] for p in pts])))
        y=l.noise(win/SR+.01,f*(1-width/2),f*(1+width),0)[:win]*np.sin(np.linspace(0,np.pi,win))**2
        s=int(i*hop); a=max(0,-s); y=y[a:]; s=max(0,s); y=y[:n-s]; out[s:s+len(y)]+=y
    return out
def drops(secs,count,lo,hi,late=0):
    """Pojedyncze krople: krótkie tony, które szybko idą w górę."""
    out=np.zeros(int(secs*SR))
    for _ in range(count):
        d=l.r.uniform(.02,.07); t=np.arange(int(d*SR))/SR; f=l.r.uniform(lo,hi)
        put(out,np.sin(2*np.pi*(f*t+f*3*t*t))*np.exp(-t/(d/4))*np.minimum(t/.002,1),late+(secs-late-.1)*l.r.random()**1.7,l.r.uniform(.05,.3))
    return out
def cord(f,secs,bright=.5,damp=.993):
    """Szarpnięta cięciwa (Karplus-Strong)."""
    p=int(SR/f); y=np.zeros(int(secs*SR)); b=l.shape(l.r.standard_normal(p*4),60,f*(4+20*bright))[:p]; y[:p]=b/np.abs(b).max()
    for i in range(p,len(y),p):
        prev=y[i-p:i]; n=min(p,len(y)-i); y[i:i+n]=damp*(.5*prev+.5*np.roll(prev,1))[:n]
    return y*np.exp(-np.arange(len(y))/SR/(secs/6))
S,X,Z='Kroki','Praca','Walka i zwierzęta'
# --- plusk ---
def splash(big):
    def g():
        secs=2.6 if big else 1.9; out=np.zeros(int(secs*SR))
        t=np.arange(int(.35*SR))/SR; put(out,np.sin(2*np.pi*(95*t-90*t*t))*np.exp(-t/.09)*np.minimum(t/.004,1),0,1.3 if big else .8)
        body=moving(1.5,[(0,500),(.12,1500),(1,2600)] if big else [(0,900),(.15,2200),(1,3400)]); put(out,body*l.curve(1.5,[(0,1),(.12,.75),(.35,.35),(1,0)])[:len(body)],.012,2.6)
        hiss=l.noise(1.6,2500,9000); put(out,hiss*l.curve(1.6,[(0,0),(.1,.6),(.4,.3),(1,0)])[:len(hiss)],.06,.9)
        put(out,drops(1.8,38 if big else 26,500,1900,.25),.2,.9); return out
    return g
v('plusk','Skok do wody',Z,'A','Ciężki: ciało wpada, woda opada')(splash(True))
v('plusk','Skok do wody',Z,'B','Lżejszy, krótszy')(splash(False))
v('plusk','Skok do wody',Z,'C','Nagranie z dodaną głębią')(lambda:seq([(load('fast/everyday-props/props-splash',.72),0,1),(splash(True)(),0,.45),(load(P+'splash-2',.7),.06,.5)],2.6))
# --- brodzenie ---
def wade(slow,rec):
    def g():
        beat=.62 if slow else .52; out=np.zeros(int((beat*6+.8)*SR)); y=load('fast/everyday-props/props-splash',1.25) if rec else None; r=load(P+'water_flow-1',1.1) if rec else None
        for k in range(6):
            at=.05+k*beat; q=.9 if k%2 else 1.08
            if rec: put(out,y[:int(.4*SR)]*np.linspace(1,0,len(y[:int(.4*SR)]))**1.4,at,.55*q); a=int(l.r.uniform(0,max(1,len(r)-.5*SR))); c=r[a:a+int(.42*SR)]; put(out,c*np.sin(np.linspace(0,np.pi,len(c))),at+.06,.6)
            else:
                d=.42 if slow else .3; x=moving(d,[(0,650*q),(.35,1500*q),(1,900*q)]); put(out,x*l.curve(d,[(0,0),(.12,1),(.45,.45),(1,0)])[:len(x)],at,1.6)
                z=moving(.22,[(0,1800),(1,3000)]); put(out,z*np.sin(np.linspace(0,np.pi,len(z))),at+.17,.5)
                put(out,drops(.4,6,700,2000),at+.1,.5)
        return out
    return g
v('krok-woda','Płytka woda',S,'A','Krótkie chlupnięcia przy brzegu')(wade(False,False))
v('krok-woda','Płytka woda',S,'B','Wolniejsze, woda po kolana')(wade(True,False))
v('krok-woda','Płytka woda',S,'C','Z prawdziwych nagrań wody')(wade(False,True))
# --- łuk ---
def bow(f,hit):
    def g():
        secs=1.7 if hit else 1.1; out=np.zeros(int(secs*SR)); c=load(R+'creak3',1.5)
        put(out,c[:int(.35*SR)],0,.16)
        put(out,cord(f,.5,.35,.975),.42,.9); put(out,l.modes(.2,[f*1.9,f*3.1,620],[.05,.03,.012],[.5,.25,.5]),.42,.9)
        a=load('fast/whooshes/whoosh-fast-medium',1.35); put(out,a,.43,.55)
        if hit: put(out,load(K+'impactWood_medium_002',1.2),1.02,.9); put(out,cord(150,.35,.2,.96),1.03,.25)
        return out
    return g
v('luk','Strzał z łuku',Z,'A','Cięciwa i świst strzały')(bow(82,False))
v('luk','Strzał z łuku',Z,'B','Mocniejszy łuk, grot wbija się w drewno')(bow(62,True))
v('luk','Strzał z łuku',Z,'C','Sam krótki brzdęk')(lambda:seq([(cord(105,.45,.25,.97),.02,1),(load('fast/whooshes/whoosh-fast-soft',1.6),.03,.6)],.8))
# --- drzewo ---
def crack(n,span):
    out=np.zeros(int((span+.3)*SR))
    for k in range(n):
        at=span*(k/n)**.75; d=.05; x=l.noise(d,700,5200)*np.exp(-np.arange(int(d*SR))/SR/.007); put(out,x,at,l.r.uniform(.8,2.4)); put(out,l.modes(.14,[190,420,870],[.03,.02,.01],[1,.6,.4]),at,l.r.uniform(.2,.6))
    return out
def timber(kind):
    def g():
        secs=4.6; out=np.zeros(int(secs*SR)); fall=2.55
        if kind!='b': put(out,l.shape(load(R+'creak2',.5),60,1600),0,.5)
        put(out,crack(14 if kind!='b' else 22,1.5),.25,.8)
        sw=moving(1.7,[(0,500),(.8,1500),(1,900)],1.2); put(out,sw*l.curve(1.7,[(0,0),(.75,.8),(.95,1),(1,.2)])[:len(sw)],fall-1.6,1.1)
        if kind=='c': a=load(P+'leaves-4',.8); put(out,a*np.linspace(.2,1,len(a)),fall-1.2,.6)
        t=np.arange(int(.9*SR))/SR; put(out,np.sin(2*np.pi*(62*t-14*t*t))*np.exp(-t/.17)*np.minimum(t/.005,1),fall,2)
        put(out,l.noise(.7,60,420,-1)*l.env(.7,.004,.12),fall,4); put(out,load(K+'impactWood_heavy_001',.55),fall,.8); put(out,load(K+'impactWood_heavy_003',.6),fall+.28,.35)
        r=l.noise(1.4,1800,6500); put(out,r*l.curve(1.4,[(0,1),(.25,.5),(1,0)])[:len(r)],fall+.02,1.1)
        return l.room(out,.9,.14,80,2500)[:len(out)]
    return g
v('drzewo','Ścięte drzewo pada',X,'A','Skrzypienie, trzask, ciężki upadek')(timber('a'))
v('drzewo','Ścięte drzewo pada',X,'B','Pień długo pęka, bez skrzypienia')(timber('b'))
v('drzewo','Ścięte drzewo pada',X,'C','Z szumem prawdziwych liści')(timber('c'))
tail=tail.replace("np.convolve((x**2).mean(axis=0),np.ones(SR//4)/(SR//4),'same')[::200].max()**.5","(np.diff(np.concatenate([[0],np.cumsum((x**2).mean(axis=0))])[::SR//40],n=1).reshape(-1)[:].max()*0+max(np.convolve(np.diff(np.concatenate([[0],np.cumsum((x**2).mean(axis=0))])[::SR//40]),np.ones(10)))/(SR//4))**.5")
exec(tail)
