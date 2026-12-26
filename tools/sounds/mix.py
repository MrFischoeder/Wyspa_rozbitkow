import sys,types,subprocess,json,wave
import numpy as np
from pathlib import Path
src=open('wdz/tools/sounds/make.py').read().rsplit('\nmain()',1)[0]
m=types.ModuleType('make'); exec(src,m.__dict__)
SR=44100; put=m.put; l=m.Lab(77)
base=next(Path('npm1').glob('x-game*/package/public/sounds'))
used={}
cur=[None]
def load(name,pitch=1.0,ch=1):
    used.setdefault(cur[0],[]).append(name)
    raw=subprocess.run(['ffmpeg','-v','error','-i',str(base/(name+'.mp3')),'-ac',str(ch),'-ar',str(int(SR/pitch)),'-f','f32le','-'],capture_output=True,check=True).stdout
    x=np.frombuffer(raw,'<f4').astype(float).reshape(-1,ch).T
    x=x/(np.abs(x).max()+1e-9)
    return x if ch>1 else x[0]
def loop(x,fade=1.5):
    """Koniec przechodzi płynnie w początek."""
    k=int(fade*SR); x=np.atleast_2d(x); n=x.shape[1]-k; u=np.linspace(0,1,k); out=x[:,:n].copy()
    out[:,:k]=x[:,:k]*np.sqrt(u)+x[:,n:]*np.sqrt(1-u); return out
def seq(parts,secs):
    out=np.zeros(int(secs*SR))
    for x,at,g in parts: put(out,x,at,g)
    return out
def steps(files,beat=.52,count=6,pitch=1,extra=None):
    out=np.zeros(int((beat*count+.6)*SR)); xs=[load(f,pitch*q) for f,q in zip(files,[1,.96,1.03,.98,1.05])]
    for k in range(count):
        put(out,xs[k%len(xs)],.05+k*beat,.9 if k%2 else 1)
        if extra: extra(out,k,.05+k*beat)
    return out
V={}
def v(key,title,group,name,note,lp=False):
    def keep(f): V.setdefault(key,dict(title=title,group=group,v=[]))['v'].append((name,note,lp,f)); return f
    return keep
P='opengameart/';F='freesound/';K='impact-sounds/';R='rpg-audio/'
M,W,S,X,Z='Pogoda i miejsca',0,'Kroki','Praca','Walka i zwierzęta'
v('deszcz','Deszcz w dżungli',M,'A','Nagranie, gęsty deszcz',True)(lambda:loop(load(P+'rain-1',ch=2)))
v('deszcz','Deszcz w dżungli',M,'B','Inne nagranie, krótsza pętla',True)(lambda:loop(load(P+'rain-2',ch=2)))
v('grzmot','Grzmot',M,'A','Nagranie')(lambda:load(P+'thunder-1',ch=2))
@v('grzmot','Grzmot',M,'B','To samo niżej, z długim echem')
def _():
    x=load(P+'thunder-1',.72); out=np.zeros(int(7.5*SR)); put(out,x,0); put(out,x,1.3,.45)
    return l.room(out,3,.35,40,900)[:len(out)]*l.curve(7.5,[(0,1),(.7,1),(1,0)])
@v('noc','Noc w dżungli',M,'A','Świerszcze i żaby',True)
def _():
    x=loop(load(P+'crickets-1',ch=2)).copy()
    for f,at,s in [('frog-1',2,0),('frog-2',5.2,1),('frog-1',8.1,0)]:
        y=load(P+f); [put(x[c],y,at,(.32 if c==s else .16),True) for c in (0,1)]
    return x
@v('noc','Noc w dżungli',M,'B','Inne świerszcze i sowa',True)
def _():
    x=loop(load(P+'crickets-2',ch=2)).copy(); y=l.room(load(F+'owl-2'),1.2,.4,200,3000); [put(x[c],y,4,.22,True) for c in (0,1)]; return x
v('noc','Noc w dżungli',M,'C','Najspokojniejsza, same owady',True)(lambda:loop(load(P+'crickets-4',ch=2)))
def cave(f,q,wind):
    def g():
        x=loop(load(F+f,q),.6)[0]; y=l.room(x,2.8,.7,250,4500,wrap=True); y/=np.abs(y).max()
        return y+l.noise(len(y)/SR,60,300,-1)[:len(y)]*wind
    return g
v('jaskinia','Jaskinia',M,'A','Nagrane krople z echem',True)(cave('drip-1',1,.05))
v('jaskinia','Jaskinia',M,'B','Niższe krople, większa sala',True)(cave('drip-3',.8,.1))
v('ognisko','Ognisko',M,'A','Nagranie ognia',True)(lambda:loop(load(P+'campfire-1',ch=2)))
v('ognisko','Ognisko',M,'B','Małe ognisko, bliżej',True)(lambda:loop(load(P+'campfire-2',ch=2),.7))
v('ognisko','Ognisko',M,'C','Trzeci ogień',True)(lambda:loop(load(P+'campfire-3',ch=2),.7))
def under(f,q,hi):
    def g():
        n=int(12*SR); x=np.zeros(n); y=load(P+f,q)
        for at in (.5,6.3): put(x,y,at,1,True)
        return l.shape(x,60,hi)*.8+l.noise(12,40,260,-1)[:n]*.22
    return g
v('podwoda','Pod wodą',M,'A','Nagrane bąble, głuche',True)(under('bubbles-4',.8,1400))
v('podwoda','Pod wodą',M,'B','Inne bąble, jaśniejsze',True)(under('bubbles-1',.9,2600))
v('krok-piasek','Piasek',S,'A','Miękki chrzęst')(lambda:l.shape(steps([K+f'footstep_snow_00{i}' for i in range(5)],pitch=1.05),120,5500))
v('krok-piasek','Piasek',S,'B','Cichszy, głębszy')(lambda:l.shape(steps([K+f'footstep_carpet_00{i}' for i in range(5)],pitch=.9),60,3500)+.35*l.shape(steps([K+f'footstep_snow_00{i}' for i in range(5)]),1500,8000))
v('krok-trawa','Trawa i liście',S,'A','Nagrana trawa')(lambda:steps([K+f'footstep_grass_00{i}' for i in range(5)]))
@v('krok-trawa','Trawa i liście',S,'B','Trawa i suche liście')
def _():
    y=load(P+'leaves-3'); return steps([K+f'footstep_grass_00{i}' for i in range(5)],pitch=.92,extra=lambda o,k,at:put(o,y[int((k%3)*.15*SR):][:int(.3*SR)]*np.linspace(1,0,int(.3*SR)),at,.35))
v('krok-kamien','Kamień',S,'A','Suchy, twardy')(lambda:steps([K+f'footstep_concrete_00{i}' for i in range(5)]))
v('krok-kamien','Kamień',S,'B','But na kamieniu z echem ruin')(lambda:l.room(steps([R+f'footstep0{i}' for i in range(5)]),.9,.25,250,5000))
v('krok-drewno','Pomost i podłoga',S,'A','Nagrana podłoga')(lambda:steps([K+f'footstep_wood_00{i}' for i in range(5)]))
@v('krok-drewno','Pomost i podłoga',S,'B','Niżej, deski czasem skrzypią')
def _():
    y=load(R+'creak3',.9); return steps([K+f'footstep_wood_00{i}' for i in range(5)],pitch=.8,extra=lambda o,k,at:put(o,y,at+.08,.25) if k in (2,5) else None)
v('krok-woda','Płytka woda',S,'A','Krótkie pluski')(lambda:steps([P+'splash-4',P+'splash-2',P+'splash-4',P+'splash-1'],.62))
@v('krok-woda','Płytka woda',S,'B','Brodzenie, miękkie')
def _():
    y=load(P+'swim-1'); return l.shape(steps([P+'splash-5',P+'splash-1'],.68,pitch=.85),80,5000)+seq([(y,.05+k*.68,.4) for k in range(6)],.68*6+.6)
@v('drzewo','Ścięte drzewo pada',X,'A','Trzask, liście, upadek')
def _():
    a,b,c,d,e=load(P+'twig_snap-2',.7),load(R+'creak2',.6),load(P+'leaves-4'),load(P+'ground_slam-1',.7),load(P+'leaves-1',.8)
    return l.room(seq([(b,0,.6),(a,.5,.8),(a,.85,1),(c*l.curve(len(c)/SR,[(0,.2),(.6,1),(1,.2)])[:len(c)],1.0,.8),(d,2.35,1.6),(e,2.4,1)],4),.8,.2,80,3000)
@v('drzewo','Ścięte drzewo pada',X,'B','Cięższe, z pękającym pniem')
def _():
    a,b,c,d,p=load(K+'impactWood_heavy_000',.6),load(R+'creak1',.45),load(P+'leaves-2',.75),load(P+'ground_slam-4',.5),load(P+'twig_snap-1',.55)
    return l.room(seq([(p,0,.8),(b,.2,.7),(p,.9,1),(a,1.0,.8),(c,1.1,.9),(d,2.4,1.7),(a,2.42,.8),(c,2.45,.8)],4.6),1,.22,60,2500)
@v('glaz','Głaz pęka',X,'A','Uderzenie i odłamki')
def _():
    r=[load(K+f'impactMining_00{i}') for i in range(5)]; return l.room(seq([(load(K+'impactMining_000',.55),0,1.2),(load(P+'ground_slam-2',.7),.02,1)]+[(r[i%5],.3+i*.17,.5-.07*i) for i in range(6)],2.4),.6,.15,150,5000)
@v('glaz','Głaz pęka',X,'B','Głębszy, kruszy się jak lód')
def _(): return l.room(seq([(load(P+'ground_slam-3',.55),0,1.4),(load(K+'impactMining_003',.45),.01,1),(load(P+'ice-2',.6),.12,.8)],3.2),.7,.2,80,4000)
v('skrzynia','Otwarcie skrzyni',X,'A','Zasuwka i wieko')(lambda:seq([(load(R+'metalLatch'),0,.7),(load(R+'doorOpen_1'),.3,1)],1.5))
v('skrzynia','Otwarcie skrzyni',X,'B','Skrzypienie i stuk')(lambda:seq([(load(R+'creak2'),0,.8),(load(R+'doorClose_2'),.85,1)],1.7))
v('piesc','Cios pięścią',Z,'A','Mocne ciosy')(lambda:seq([(load(K+f'impactPunch_heavy_00{i}'),.02+i*.65,1) for i in range(3)],2.2))
v('piesc','Cios pięścią',Z,'B','Krótsze, z klaśnięciem')(lambda:seq([(load(K+f'impactPunch_medium_00{i}',.9),.02+i*.65,1) for i in range(3)]+[(load(K+f'impactSoft_heavy_00{i}'),.02+i*.65,.7) for i in range(3)],2.2))
v('luk','Strzał z łuku',Z,'A','Nagranie')(lambda:load(P+'arrow-1'))
v('luk','Strzał z łuku',Z,'B','Inne nagranie')(lambda:load(P+'arrow-2'))
v('luk','Strzał z łuku',Z,'C','Cięciwa, świst, trafienie w drewno')(lambda:seq([(load(R+'creak3',1.2),0,.3),(load(P+'whip-1',.8),.55,.8),(m.whoosh(l,.3,1200,4500),.6,1.2),(load(K+'impactWood_medium_000',1.15),1.0,1)],1.9))
v('plusk','Skok do wody',Z,'A','Nagranie')(lambda:load(P+'splash-3'))
v('plusk','Skok do wody',Z,'B','Głęboki plusk i bąble')(lambda:seq([(load(P+'splash-1',.55),0,1.2),(load(P+'splash-3',.8),.05,.8),(l.shape(load(P+'bubbles-1'),80,1800),.7,.6)],3.2))
v('dzik','Dzik',Z,'A','Chrumkanie, obniżone')(lambda:load(F+'pig-2',.72))
v('dzik','Dzik',Z,'B','Inne chrumkanie')(lambda:load(F+'pig-3',.75))
v('dzik','Dzik',Z,'C','Dłuższe, groźniejsze')(lambda:l.room(load(F+'pig-1',.62),.4,.15,80,3000))
out=Path('dz3'); out.mkdir(exist_ok=True); about=[]
for key,o in V.items():
    vs=[]
    for name,note,lp,f in o['v']:
        n=f'{key}-{name.lower()}'; cur[0]=n; x=np.atleast_2d(f())
        x=x-x.mean(axis=1,keepdims=True)
        # Podobna głośność wszystkich wersji: najgłośniejsze pół sekundy na tym samym poziomie.
        p=np.convolve((x**2).mean(axis=0),np.ones(SR//4)/(SR//4),'same')[::200].max()**.5
        x=np.tanh(x*(.15 if lp else .2)/p); x*=min(1,.95/np.abs(x).max())
        if not lp: k=int(.03*SR); x[:,-k:]*=np.linspace(1,0,k)
        with wave.open(str(out/(n+'.wav')),'wb') as w: w.setnchannels(x.shape[0]); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x.T*32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg','-y','-v','error','-i',out/(n+'.wav'),'-c:a','libmp3lame','-q:a','4',out/(n+'.mp3')],check=True)
        b=[float(q.max()) for q in np.array_split(np.abs(x).max(axis=0),64)]; secs=round(x.shape[1]/SR,1)
        vs.append(dict(v=name,file=n,note=note,loop=lp,secs=secs,bars=[round(t/max(b),2) for t in b])); print(n,secs,round(float((x**2).mean()**.5),3),round(np.abs(x).max(),2),end=' | ')
    about.append(dict(key=key,title=o['title'],group=o['group'],vs=vs))
json.dump(about,open(out/'lista.json','w'),ensure_ascii=False); json.dump(used,open('zrodla.json','w'),indent=1)
