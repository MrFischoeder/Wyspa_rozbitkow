// Potwor z glebin - proceduralny renderer SDF (ray marching) w czystym C++.
// Bez modeli, tekstur i bibliotek 3D: caly ksztalt, skora, swiatlo i ruch to wzory ponizej.
// Kompilacja (GCC, CPU z AVX-512):  g++ -Ofast -march=native -pthread creature.cpp -o creature
// Film:  ./creature 1280 720 0 300 2 | ffmpeg -f rawvideo -pix_fmt rgb24 -s 1280x720 -r 30 -i - -crf 16 -pix_fmt yuv420p out.mp4
// Argumenty: szerokosc wysokosc klatka_od klatka_do probki(1..4) [krok]
#include <immintrin.h>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <thread>
#include <atomic>
#include <algorithm>
typedef __m512 F; typedef int I __attribute__((vector_size(64)));
#define IN static inline __attribute__((always_inline))
IN F S(float a){return _mm512_set1_ps(a);}
IN F mn(F a,F b){return _mm512_min_ps(a,b);} IN F mx(F a,F b){return _mm512_max_ps(a,b);}
IN F sq(F a){return _mm512_sqrt_ps(mx(a,S(0)));} IN F ab(F a){return _mm512_abs_ps(a);}
IN F fl(F a){return _mm512_floor_ps(a);} IN F cl(F a,float l=0,float h=1){return mn(mx(a,S(l)),S(h));}
IN F mix(F a,F b,F t){return a+(b-a)*t;}
IN F ss(float a,float b,F x){F t=cl((x-a)/(b-a));return t*t*(3.f-2.f*t);}
IN F sel(I m,F a,F b){return m?a:b;}
IN bool any(I m){return _mm512_test_epi32_mask((__m512i)m,(__m512i)m)!=0;}
IN F ex(F x){x=cl(x*1.442695f,-60,60);F i=fl(x),f=x-i;F p=1.f+f*(.6931f+f*(.2402f+f*(.0555f+f*.0097f)));return _mm512_scalef_ps(p,i);}
IN F lg(F x){F e=_mm512_getexp_ps(x),m=_mm512_getmant_ps(x,_MM_MANT_NORM_1_2,_MM_MANT_SIGN_zero);F y=m-1.f;
 return (e+y*(1.4387f+y*(-.6780f+y*(.3218f-y*.0825f))))*.693147f;}
IN F pw(F a,float b){return ex(lg(mx(a,S(1e-6f)))*b);}
IN F sn(F x){x=x*.1591549f;x=x-fl(x+.5f);F y=x*(8.f-16.f*ab(x));return y*(.775f+.225f*ab(y));}
struct V{F x,y,z;}; struct v3{float x,y,z;};
IN V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};} IN V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
IN V operator*(V a,F b){return{a.x*b,a.y*b,a.z*b};} IN V operator*(V a,float b){return{a.x*b,a.y*b,a.z*b};}
IN V operator*(V a,V b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
IN V vv(v3 a){return{S(a.x),S(a.y),S(a.z)};} IN V vv(float a,float b,float c){return{S(a),S(b),S(c)};}
IN V operator-(V a,v3 b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
IN F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} IN F len(V a){return sq(dot(a,a));}
IN V nrm(V a){return a*(1.f/(len(a)+1e-9f));} IN V mix(V a,V b,F t){return a+(b-a)*t;}
static v3 operator+(v3 a,v3 b){return{a.x+b.x,a.y+b.y,a.z+b.z};} static v3 operator-(v3 a,v3 b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
static v3 operator*(v3 a,float s){return{a.x*s,a.y*s,a.z*s};} static float dt(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static v3 nm(v3 a){return a*(1/sqrtf(dt(a,a)));} static v3 cr(v3 a,v3 b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
static float sst(float a,float b,float x){float t=std::min(1.f,std::max(0.f,(x-a)/(b-a)));return t*t*(3-2*t);}
static float hs(float n){float s=sinf(n*127.1f)*43758.547f;return s-floorf(s);}
IN F smin(F a,F b,F k){F h=mx(k-ab(a-b),S(0))/k;return mn(a,b)-h*h*k*.25f;} IN F smin(F a,F b,float k){return smin(a,b,S(k));}
IN F smax(F a,F b,float k){F h=mx(k-ab(a-b),S(0))/k;return mx(a,b)+h*h*k*.25f;}
IN F ell(V p,v3 c,v3 r){V q=p-c;V a={q.x/r.x,q.y/r.y,q.z/r.z},b={a.x/r.x,a.y/r.y,a.z/r.z};F k=len(a);return k*(k-1.f)/(len(b)+1e-6f);}
IN F cone(V p,v3 a,v3 b,float r0,float r1){v3 d=b-a;V q=p-a;F h=cl((q.x*d.x+q.y*d.y+q.z*d.z)*(1/dt(d,d)));return len(q-vv(d)*h)-(r0+(r1-r0)*h);}
IN F sph(V p,v3 c,float r){return len(p-c)-r;}
// ---- szum ----
IN F h3(I x,I y,I z){I h=x*374761393+y*668265263+z*1274126177;h=(h^((h>>13)&0x7ffff))*1274126177;h=h^((h>>16)&0xffff);
 return _mm512_cvtepi32_ps((__m512i)(h&0xffffff))*(1.f/16777216.f);}
IN I ti(F a){return (I)_mm512_cvttps_epi32(a);}
IN F noise(V p){F fx=fl(p.x),fy=fl(p.y),fz=fl(p.z);I x=ti(fx),y=ti(fy),z=ti(fz);F a=p.x-fx,b=p.y-fy,c=p.z-fz;
 a=a*a*(3.f-2.f*a);b=b*b*(3.f-2.f*b);c=c*c*(3.f-2.f*c);
 return mix(mix(mix(h3(x,y,z),h3(x+1,y,z),a),mix(h3(x,y+1,z),h3(x+1,y+1,z),a),b),mix(mix(h3(x,y,z+1),h3(x+1,y,z+1),a),mix(h3(x,y+1,z+1),h3(x+1,y+1,z+1),a),b),c);}
IN F fbm(V p,int o){F s=S(0);float a=.5f;for(int i=0;i<o;i++){s+=noise(p)*a;p=p*2.03f+vv(3.1f,1.7f,5.3f);a*=.5f;}return s;}
static F voro(V p){V f={fl(p.x),fl(p.y),fl(p.z)};I x=ti(f.x),y=ti(f.y),z=ti(f.z);V q=p-f;F m=S(9),m2=S(9);
 for(int k=-1;k<2;k++)for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){I X=x+i,Y=y+j,Z=z+k;F h=h3(X,Y,Z);F h2=h*17.31f;h2-=fl(h2);F h4=h*91.7f;h4-=fl(h4);
  V r={h+(float)i-q.x,h2+(float)j-q.y,h4+(float)k-q.z};F d=dot(r,r);m2=mn(m2,mx(d,m));m=mn(m,d);}return sq(m2)-sq(m);}
// ---- poza potwora w danej klatce ----
const int NS=14,NT=18,NQ=9;
struct Tooth{v3 a,b;float r;};
struct Pose{float t;v3 H,ax,ay,az;float jc,js,open;v3 sp[NS+1],fx[NS+1],fn[NS+1];float rad[NS+1],al[NS+1];v3 spA[9],spB[9];v3 td[NT][NQ+1];v3 tc[NT];float tr[NT];
 v3 cam,cx,cy,cz;float foc;float f1,f2,fade,glow;}P;
static std::vector<Tooth> up,lo;
static const v3 hinge={0,-.12f,-.12f};
static const v3 eyeC[3]={{.345f,.235f,.60f},{.485f,.265f,.30f},{.565f,.23f,.02f}}; static const float eyeR[3]={.085f,.125f,.075f};
static v3 toW(v3 q){return P.H+P.ax*q.x+P.ay*q.y+P.az*q.z;}
static v3 jawToHead(v3 j){v3 q=j-hinge;return hinge+v3{q.x,P.jc*q.y-P.js*q.z,P.js*q.y+P.jc*q.z};}
static void initTeeth(){for(int k=0;k<2;k++)for(int i=0;i<11;i++){float u=(i+.25f+.5f*hs(i+k*40))/11.f,a=u*1.75f;
  float x=.335f*sinf(std::min(a,1.57f))*(k?.93f:1.f),z=.62f+.80f*cosf(a)*(k?.95f:1.f);float big=(i%3==1?1.75f:.8f)*(1-.45f*u)*(.65f+.7f*hs(i*3+k*7));
  float L=.19f*big;float y=k?-.17f:-.10f;Tooth T;T.a={x,y+(k?-.03f:.05f),z};T.b={x*(k?1.04f:.93f)+.015f,y+(k?L*1.05f:-L),z+(.07f-.15f*hs(i+9+k))};T.r=.011f+.0085f*big;(k?lo:up).push_back(T);}}
static void setPose(float t){P.t=t;auto nz=[&](float f,float s){return sinf(t*f+s)*.6f+sinf(t*f*1.73f+s*2.1f)*.4f;};
 float roar=sst(5.5f,6.15f,t)*(1-sst(8.1f,8.9f,t));float turn=sst(3.7f,5.2f,t);float ant=sst(4.9f,5.4f,t)*(1-sst(5.5f,5.9f,t));
 float yaw=.95f-.62f*turn+.07f*nz(.9f,1)+roar*.035f*sinf(t*31),pitch=.10f*nz(.8f,2)+.16f*ant-.26f*roar+roar*.02f*sinf(t*43+1),roll=.10f*nz(.6f,4)+.10f*turn-.16f*roar;
 P.open=.10f+.05f*nz(1.3f,0)+.80f*roar+roar*.035f*sinf(t*37);P.jc=cosf(P.open);P.js=sinf(P.open);
 P.H=v3{.10f*nz(.5f,3)+.18f*turn,.35f+.06f*nz(.7f,1)-.12f*ant+.12f*roar,.1f+.10f*nz(.6f,5)-.25f*ant+.38f*roar};
 v3 z={sinf(yaw)*cosf(pitch),-sinf(pitch),cosf(yaw)*cosf(pitch)};v3 x=nm(cr({0,1,0},z));v3 y=cr(z,x);P.ax=x*cosf(roll)+y*sinf(roll);P.ay=y*cosf(roll)-x*sinf(roll);P.az=z;
 v3 p0=toW({0,-.02f,-.35f}),p1=toW({0,.10f,-1.35f}),p2={-1.25f,-.55f,-2.0f},p3={-1.35f,-3.0f,-.9f};
 for(int i=0;i<=NS;i++){float u=i/(float)NS,w=1-u;P.sp[i]=p0*(w*w*w)+p1*(3*w*w*u)+p2*(3*w*u*u)+p3*(u*u*u);P.rad[i]=.36f+.62f*sst(0.05f,1,u)+.03f*sinf(t*1.8f-u*5);}
 P.al[0]=0;for(int i=1;i<=NS;i++){v3 q=P.sp[i]-P.sp[i-1];P.al[i]=P.al[i-1]+sqrtf(dt(q,q))/.30f;}
 for(int i=0;i<=NS;i++){v3 T=nm(P.sp[std::min(i+1,NS)]-P.sp[std::max(i-1,0)]);v3 X=nm(P.ax-T*dt(P.ax,T));P.fx[i]=X;P.fn[i]=cr(X,T);if(dt(P.fn[i],P.ay)<0&&i<3)P.fn[i]=P.fn[i]*-1;}
 for(int i=0;i<9;i++){int k=i+1;v3 T=nm(P.sp[k+1]-P.sp[k-1]);v3 n=P.ay*(1-k/12.f)+v3{-.5f,.35f,-.9f}*(k/12.f);n=nm(n-T*dt(n,T));float L=.30f+.20f*sinf(i*.55f+.4f);
  P.spA[i]=P.sp[k]+n*(P.rad[k]*.9f);P.spB[i]=P.spA[i]+n*L+T*(L*.75f);}
 for(int i=0;i<NT;i++){float s=(i&1)?-1.f:1.f;int r=i/2;bool U=r>=6;v3 b={s*(.09f+.05f*r),-.37f+.035f*r,1.12f-.21f*r};if(U)b=v3{s*(.27f+.10f*(r-6)),.02f-.03f*(r-6),1.12f-.36f*(r-6)};v3 a=toW(U?b:jawToHead(b));v3 dir=nm(P.ay*(U?-.1f:-1.f)+P.ax*(s*(U?1.f:.35f))+P.az*.25f);
  float L=(U?.75f:.70f+.60f*hs(i*5+2))/NQ;P.td[i][0]=a;for(int k=1;k<=NQ;k++){float f=k/(float)NQ;dir=nm(dir+v3{.34f*sinf(t*1.7f+i*1.9f-k*.6f)+roar*.12f*sinf(t*14+i-k),-.24f,.30f*cosf(t*1.4f+i*2.3f-k*.5f)+f*.12f});P.td[i][k]=P.td[i][k-1]+dir*L;}
  P.tc[i]=P.td[i][NQ/2];float m=0;for(int k=0;k<=NQ;k++){v3 q=P.td[i][k]-P.tc[i];m=std::max(m,sqrtf(dt(q,q)));}P.tr[i]=m+.06f;}
 float ca=.42f-.30f*sst(0,7,t)+.02f*sinf(t),cd=4.35f-.55f*sst(0,5.5f,t)-.10f*roar;v3 tg={-.14f+.12f*turn,.10f-.10f*roar,.15f};
 P.cam=tg+v3{sinf(ca)*cd,-.10f+.25f*sst(0,6,t),cosf(ca)*cd};float sh=roar*.012f;P.cam=P.cam+v3{sh*sinf(t*53),sh*sinf(t*61+2),0};
 P.cz=nm(tg-P.cam);P.cx=nm(cr(P.cz,{0,1,0}));P.cy=cr(P.cx,P.cz);P.foc=2.45f;
 P.f1=-.2f+7.2f*sst(.9f,3.4f,t);P.f2=-.3f+7.4f*sst(2.0f,4.9f,t);P.fade=sst(0,.5f,t)*(1-sst(9.3f,9.95f,t));P.glow=.65f+.35f*sinf(t*2.1f)+1.3f*roar;}
struct M{F d,mat,fl,s;V r;F em;V en;}; // mat 0 skora 1 zab 2 oko 3 macka 4 jezyk
IN V toH(V p){V q=p-P.H;return{dot(q,vv(P.ax)),dot(q,vv(P.ay)),dot(q,vv(P.az))};}
template<bool FULL> static __attribute__((noinline)) F map(V p,M*m){
 V h=toH(p);V q={sq(h.x*h.x+1e-4f),h.y,h.z};
 // szyja
 F dn=S(1e9),bs=S(0);V bo=vv(0,0,0);
 F ws=S(1e-20f);
 for(int i=0;i<NS;i++){v3 a=P.sp[i],d=P.sp[i+1]-a;V w=p-a;F u=cl((w.x*d.x+w.y*d.y+w.z*d.z)*(1/dt(d,d)));V o=w-vv(d)*u;F e=len(o)-(P.rad[i]+(P.rad[i+1]-P.rad[i])*u);dn=smin(dn,e,.03f);
  F g=ex(e*-16.f);ws+=g;bs+=g*(P.al[i]+(P.al[i+1]-P.al[i])*u); // miekkie wagi: brak szwow miedzy segmentami
  if(FULL){V fx=mix(vv(P.fx[i]),vv(P.fx[i+1]),u),fn=mix(vv(P.fn[i]),vv(P.fn[i+1]),u);bo.x+=g*dot(o,fx);bo.y+=g*dot(o,fn);}}
 bs=bs/ws;bo=bo*(1.f/ws);
 F fold=sn(bs*5.2f+.9f*sn(p.x*4.f)+.7f*sn(p.y*5.f));dn-=.020f*fold*ss(.8f,2.5f,bs);
 for(int i=0;i<9;i++)dn=smin(dn,cone(p,P.spA[i],P.spB[i],.085f,.004f),.10f);
 F d=dn;F mat=S(0),flesh=S(0);
 F hb=len(h-v3{0,0,.25f})-1.75f;
 V j=q;
 if(any(hb<d+.31f)){
  F u=ell(q,{0,.10f,-.12f},{.60f,.46f,.72f});
  u=smin(u,ell(q,{0,.05f,.72f},{.40f,.24f,.78f}),.28f);
  u=smin(u,cone(q,{.20f,.24f,.98f},{.50f,.40f,.05f},.05f,.105f),.13f);
  u=smin(u,cone(q,{.50f,.40f,.05f},{.44f,.44f,-.45f},.105f,.08f),.13f);
  u=smin(u,cone(q,{.42f,.04f,.62f},{.60f,.0f,-.10f},.06f,.17f),.14f);
  u=smin(u,cone(q,{.0f,.28f,1.05f},{.0f,.56f,-.35f},.03f,.07f),.12f);
  u=smin(u,cone(q,{.34f,.44f,-.35f},{.50f,.86f,-1.02f},.11f,.006f),.11f);
  u=smin(u,cone(q,{.50f,.26f,-.38f},{.92f,.46f,-1.02f},.11f,.006f),.11f);
  u=smin(u,cone(q,{.55f,.0f,-.32f},{.98f,-.04f,-.88f},.10f,.006f),.11f);
  for(int i=0;i<3;i++){float k=eyeR[i];u=smin(u,sph(q,eyeC[i],k*1.22f),.07f);v3 o=eyeC[i]+nm({.9f,.05f,.45f})*(k*.62f);u=smax(u,-sph(q,o,k*.98f),.035f);}
  u=smax(u,-sph(q,{.115f,.215f,1.36f},.035f),.04f);
  u=smax(u,-ell(q,{.52f,.07f,.82f},{.17f,.10f,.36f}),.10f);u=smax(u,-ell(q,{.22f,.50f,.45f},{.11f,.13f,.5f}),.12f);
  F c1=ell(q,{0,-.20f,.66f},{.29f,.21f,.80f});u=smax(u,-c1,.05f);
  V w=q-hinge;j={w.x,P.jc*w.y+P.js*w.z+hinge.y,-P.js*w.y+P.jc*w.z+hinge.z};
  F l=ell(j,{0,-.24f,.60f},{.37f,.19f,.80f});l=smax(l,-ell(j,{.46f,-.33f,.52f},{.12f,.10f,.42f}),.09f);l=smin(l,cone(j,{.30f,-.26f,.75f},{.50f,-.12f,-.12f},.07f,.15f),.12f);
  F c2=ell(j,{0,-.10f,.66f},{.285f,.18f,.74f});l=smax(l,-c2,.05f);
  F k=.015f+.20f*ss(.30f,-.15f,q.z);
  F hd=smin(u,l,k);
  F c3=ell(q,{0,-.16f,.12f},{.24f,.20f,.62f});hd=smax(hd,-c3,.06f);
  // sciegna w kacikach paszczy
  for(int i=0;i<3;i++){float z=.10f+.13f*i;v3 a={.43f-.03f*i,-.02f,z},b=jawToHead({.40f-.03f*i,-.22f,z+.02f});hd=smin(hd,cone(q,a,b,.022f-.004f*i,.022f-.004f*i),.09f);}
  flesh=1.f-ss(.0f,.05f,mn(ab(c1),mn(ab(c2),ab(c3))));flesh=mx(flesh,ss(.02f,-.03f,mn(c1,mn(c2,c3))));
  d=smin(d,hd,.30f);
  // jezyk
  float ly=.05f*sinf(P.t*3),lift=.22f*P.open;F tg=ell(j,{0,-.23f+.03f,.35f},{.15f,.07f,.45f});tg=smin(tg,cone(j,{0,-.20f,.60f},{ly,-.17f+lift*.7f,1.02f},.085f,.03f),.12f);tg+=.05f*mx(S(0),.05f-q.x);
  if(FULL)mat=sel(tg<d,S(4),mat);d=mn(d,tg);
  F tb=len(q-v3{0,-.12f,.75f})-1.05f;
  if(any(tb<d)){F e=S(1e9);for(auto&T:up)e=mn(e,cone(q,T.a,T.b,T.r,.0025f));for(auto&T:lo)e=mn(e,cone(j,T.a,T.b,T.r,.0025f));
   if(FULL)mat=sel(e<d,S(1),mat);d=mn(d,e);}
  for(int i=0;i<3;i++){F e=sph(q,eyeC[i],eyeR[i]);if(FULL){I c=e<d;mat=sel(c,S(2),mat);V n=(q-eyeC[i])*(1/eyeR[i]);m->en.x=sel(c,n.x,m->en.x);m->en.y=sel(c,n.y,m->en.y);m->en.z=sel(c,n.z,m->en.z);}d=mn(d,e);}
 }
 F tt=S(0);
 for(int i=0;i<NT;i++){F b=len(p-P.tc[i])-P.tr[i];if(!any(b<d+.04f))continue;F e=S(1e9),es=S(0);
  for(int k=0;k<NQ;k++){float br=.040f+.022f*hs(i*3+1),r0=br*(1-k/(float)NQ*.85f),r1=br*(1-(k+1)/(float)NQ*.85f);v3 a=P.td[i][k],dd=P.td[i][k+1]-a;V w=p-a;F u=cl((w.x*dd.x+w.y*dd.y+w.z*dd.z)*(1/dt(dd,dd)));F g=len(w-vv(dd)*u)-(r0+(r1-r0)*u);es=sel(g<e,(u+(float)k)/(float)NQ,es);e=smin(e,g,.02f);}
  e=smin(e,sph(p,P.td[i][NQ],.017f),.02f);
  if(FULL){I c=e<d;mat=sel(c,S(3),mat);tt=sel(c,es,tt);}d=smin(d,e,.04f);}
 if(FULL){m->d=d;m->mat=mat;m->fl=flesh;F wn=ss(.1f,1.5f,bs);V nr={bo.x,bo.y,-.35f-bs*.30f};m->r=mix(h,nr,wn);m->s=mix(1.5f-h.z,1.85f+bs*.30f,wn);
  // punkty bioluminescencyjne wzdluz linii bocznej
  F gx=bs*1.6f,ci=fl(gx),fx=(gx-ci-.5f)*.19f;F yy=bo.y+.10f-.07f*sn(ci*2.4f);F e1=(ex(-(fx*fx+yy*yy)*1500.f)+.10f*ex(-(fx*fx+yy*yy)*160.f))*ss(1.6f,2.6f,bs);
  m->em=sel(mat==3.f,ss(.80f,1.f,tt)*ss(.80f,1.f,tt)*1.0f,sel(mat==0.f,e1*1.3f,S(0)));}
 return d;}
static F detail(V r,F fl_,F mat){ // mikrorzezba skory
 V w=r+vv(1,1,1)*(fbm(r*3.f,2)*.25f);F v=voro(V{w.x*11.f,w.y*11.f,w.z*8.f});F sc=ss(.0f,.32f,v)*.0060f;F v2=voro(w*29.f);sc+=ss(0,.35f,v2)*.0028f;
 F n=noise(V{w.x*9.f,w.y*9.f,w.z*3.2f});F wr=1.f-ab(n*2.f-1.f);sc-=wr*wr*wr*wr*.019f;sc+=fbm(r*5.f,2)*.03f;sc+=noise(r*85.f)*.0016f;
 F f=noise(V{r.x*8.f,r.y*8.f,r.z*26.f});F me=(1.f-ab(f*2.f-1.f))*.012f+noise(r*34.f)*.007f+noise(r*80.f)*.0018f;
 F h=mix(sc,me,cl(fl_));h=sel(mat==4.f,voro(r*30.f)*.0022f+noise(r*9.f)*.010f,h);h=sel(mat==1.f,noise(V{r.x*40.f,r.y*7.f,r.z*40.f})*.002f,h);h=sel(mat==3.f,noise(r*45.f)*.004f+voro(r*26.f)*.004f,h);return sel(mat==2.f,S(0),h);}
static F mapD(V p){M m;m.en=vv(0,0,1);F d=map<true>(p,&m);return d-detail(m.r,m.fl,m.mat);}
static F shadow(V p,v3 l,float k,F jit){F t=.03f+jit*.03f,r=S(1);for(int i=0;i<20;i++){F h=map<false>(p+vv(l)*t,0);r=mn(r,.5f+.5f*h*k/t);t+=cl(h,.02f,.22f);if(!any((r>0.f)&(t<3.2f)))break;}r=cl(r);return r*r*(3.f-2.f*r);}
static const v3 L1=nm({-.55f,.85f,-.50f}),L2=nm({.85f,.50f,.55f}),L3=nm({-.8f,-.05f,.55f});
IN F ggx(V n,V v,v3 l,F a){V L=vv(l);V h=nrm(L+v);F nh=cl(dot(n,h)),nl=cl(dot(n,L)),nv=cl(dot(n,v))+.05f,vh=cl(dot(v,h));F a2=a*a,dd=nh*nh*(a2-1.f)+1.f;F k=a*.5f;F D=a2/(3.1416f*dd*dd);F G=.25f/((nl*(1.f-k)+k)*(nv*(1.f-k)+k));F f=1.f-vh;F fr=.045f+.955f*f*f*f*f*f;return D*G*fr*nl;}
IN V env(V r,F ro){ // softboxy odbijajace sie w mokrej skorze
 F e=.12f+ro*.5f;auto box=[&](v3 c,v3 u,float a,float b){v3 w=cr(c,u);F z=dot(r,vv(c));F x=ab(dot(r,vv(u)))/mx(z,S(.05f)),y=ab(dot(r,vv(w)))/mx(z,S(.05f));return cl((a+e-x)/(2.f*e))*cl((b+e-y)/(2.f*e))*ss(0,.2f,z);};
 v3 a=nm({-.3f,.9f,-.2f}),b=nm({.9f,.35f,.45f}),c=nm({-.95f,.1f,.35f});F A=box(a,nm(cr(a,{0,0,1})),.9f,.25f)*3.0f,B=box(b,nm(cr(b,{0,1,0})),.16f,.9f)*.9f,C=box(c,nm(cr(c,{0,1,0})),.12f,1.f)*1.1f;F sky=.05f+.06f*cl(r.y*.5f+.5f);
 return{A*.75f+B*1.f+C*.35f+sky*.6f,A*.92f+B*.80f+C*.75f+sky*.9f,A*1.05f+B*.60f+C*.90f+sky*1.1f};}
static V bg(F sx,F sy){F d=sq((sx+.35f)*(sx+.35f)*.7f+(sy-.45f)*(sy-.45f));F g=ex(-d*1.9f);F fo=fbm(V{sx*1.7f+P.t*.05f,sy*2.3f-P.t*.03f,S(P.t*.12f)},4);g=g*(.35f+1.3f*fo);F ray=noise(V{(sx+.35f)/(1.35f-sy)*7.f,S(P.t*.15f),S(2)});g*=.7f+.6f*ray;return{.003f+g*.014f,.005f+g*.030f,.007f+g*.038f};}
static V trace(F sx,F sy,F jit,F*dep){
 V rd=nrm(vv(P.cx)*sx+vv(P.cy)*sy+vv(P.cz)*P.foc),ro=vv(P.cam);F t=S(1.1f);I act=(t>0.f);V col=bg(sx,sy);F md=S(9);
 for(int i=0;i<110;i++){F d=map<false>(ro+rd*t,0);act=act&(d>.0009f*t*.5f)&(t<9.5f);if(!any(act))break;t=sel(act,t+d*.80f,t);}
 I hit=(t<9.5f)&(map<false>(ro+rd*t,0)<.02f);*dep=sel(hit,t,S(20));if(!any(hit))return col;
 V p=ro+rd*t;M m;m.en=vv(0,0,1);map<true>(p,&m);
 auto grad=[&](auto f,float e){V a=vv(e,-e,-e),b=vv(-e,-e,e),c=vv(-e,e,-e),d=vv(e,e,e);F A=f(p+a),B=f(p+b),C=f(p+c),D=f(p+d);return nrm(V{A-B-C+D,C+D-A-B,B+D-A-C});};
 V ng=grad([](V x){return map<false>(x,0);},.004f);V v=rd*-1.f;
 // --- 1. siatka
 F stage=m.s;F w1=ss(P.f1+.02f,P.f1-.02f,stage),w2=ss(P.f2+.05f,P.f2-.05f,stage+.12f*(noise(m.r*9.f)-.5f));
 F px=t*(1.f/(P.foc*400.f));auto ln=[&](F c,float f,F nn){F d=ab(c*f-fl(c*f+.5f))/f;F g=sq(1.f-nn*nn)+.12f;return ss(1.5f,.4f,d/(px*g));};
 V nh={dot(ng,vv(P.ax)),dot(ng,vv(P.ay)),dot(ng,vv(P.az))};F fr=1.f-cl(dot(ng,v));
 F li=mx(ln(m.r.z,11.f,nh.z),ln(m.r.y,11.f,nh.y)*.8f);li=sel((m.mat==1.f)|(m.mat==2.f),S(.5f),li);li=li*(.35f+.65f*cl(1.3f-fr))+fr*fr*fr*.45f;V wire={li*.05f+.002f,li*.55f+.005f,li*.40f+.006f};
 // --- 2. glina
 F ao=S(0);{float sc=1;for(int i=1;i<6;i++){float h=.012f+.075f*i*i*.28f;ao+=(h-map<false>(p+ng*h,0))*sc;sc*=.62f;}ao=cl(1.f-1.7f*ao);}
 V ps=p+ng*.012f;F s1=shadow(ps,L1,9,jit),s2=shadow(ps,L2,7,jit);
 V full=vv(0,0,0),clay;{F a=cl(dot(ng,vv(L1)))*s1,b=cl(dot(ng,vv(L2)))*s2;F c=(a*1.2f+b*.75f+.10f*ao+cl(dot(ng,vv(L3)))*.12f*ao);clay={c*.27f,c*.29f,c*.31f};}
 // --- 3. skora
 if(any(w2>0.f)){V n=grad(mapD,.0022f);n=nrm(mix(ng,n,cl(1.35f-t*.05f)));V r=m.r;
  F a=fbm(r*2.6f,4),b=fbm(r*9.f+vv(4,4,4),3);F cells=voro(V{(r.x)*11.f,r.y*11.f,r.z*8.f});F belly=ss(.05f,-.35f,r.y);
  V sk=mix(vv(.030f,.052f,.060f),vv(.135f,.165f,.155f),ss(.32f,.62f,a));sk=mix(sk,vv(.20f,.17f,.13f),belly*.55f);sk=mix(sk,vv(.10f,.030f,.040f),ss(.45f,.65f,b)*.45f);sk=sk*(.25f+.50f*ss(0,.35f,cells));sk=sk*(.55f+.6f*ss(.35f,.6f,fbm(r*1.6f+vv(7,7,7),3)));
  V fle=mix(vv(.085f,.010f,.014f),vv(.17f,.045f,.042f),ss(.3f,.6f,b));fle=mix(fle,vv(.09f,.012f,.030f),ss(.45f,.65f,a));
  V al=mix(sk,fle,m.fl);F rough=mix(.36f+.22f*(b-.4f),S(.20f),m.fl);
  I T=m.mat==1.f,E=m.mat==2.f,K=m.mat==3.f,J=m.mat==4.f;auto pick=[&](I c,V x){al={sel(c,x.x,al.x),sel(c,x.y,al.y),sel(c,x.z,al.z)};};
  pick(T,mix(vv(.30f,.26f,.19f),vv(.07f,.04f,.025f),ss(.35f,.6f,noise(r*24.f))));pick(K,mix(vv(.030f,.045f,.052f),vv(.085f,.030f,.036f),ss(.35f,.7f,a))*(.5f+.7f*noise(r*22.f)));pick(J,mix(vv(.085f,.014f,.020f),vv(.03f,.007f,.013f),a));
  rough=sel(T,S(.22f),rough);rough=sel(K|J,S(.24f),rough);rough=sel(E,S(.06f),rough);rough=sel(J,S(.42f),rough);
  V emi=vv(.10f,.85f,.75f)*(m.em*P.glow*.9f);
  // oko: teczowka + szczelinowa zrenica
  {v3 g=nm({.80f,.05f,.60f});V c=nrm(m.en);F z=dot(c,vv(g));v3 ux=nm(cr({0,1,0},g)),uy=cr(g,ux);F x=dot(c,vv(ux)),y=dot(c,vv(uy));F rr=sq(x*x+y*y);rr=sel(z>0.f,rr,S(1.5f));
   F st=noise(V{x/(rr+.05f)*9.f,y/(rr+.05f)*9.f,rr*4.f});V ir=mix(vv(.85f,.50f,.12f),vv(.35f,.10f,.02f),ss(.15f,.68f,rr))*(.45f+.9f*st);F pu=ss(.03f,.0f,ab(x)-.115f*sq(1.f-y*y*2.6f))*ss(.66f,.6f,rr);ir=mix(ir,vv(.035f,.012f,.010f),ss(.70f,.80f,rr));pick(E,ir*.10f);F gl=pu*P.glow+ss(.62f,.2f,rr)*.10f*P.glow*st;emi=emi+V{sel(E,gl*1.9f,S(0)),sel(E,gl*.62f,S(0)),sel(E,gl*.08f,S(0))};}
  // cienkosc -> przeswitywanie (SSS)
  F th=cl(map<false>(p-n*.09f,0)*-9.f);F thin=1.f-th;F back=pw(cl(dot(rd,vv(L1))*.6f+.45f),2.f)*thin;
  V sst_=mix(vv(.30f,.10f,.07f),vv(.32f,.04f,.025f),m.fl);I dk=K|J;sst_=V{sel(dk,sst_.x*.22f,sst_.x),sel(dk,sst_.y*.3f,sst_.y),sel(dk,sst_.z*.4f,sst_.z)};sst_=V{sel(T,S(.30f),sst_.x),sel(T,S(.22f),sst_.y),sel(T,S(.12f),sst_.z)};
  F d1=cl((dot(n,vv(L1))+.12f)/1.12f)*s1,d2=cl((dot(n,vv(L2))+.15f)/1.15f)*s2,d3=cl(dot(n,vv(L3)))*ao;
  V k1=vv(2.3f,3.0f,3.3f),k2=vv(.62f,.50f,.37f),k3=vv(.10f,.24f,.29f);
  F ao2=ao*ao;V dif=k1*d1+k2*d2+k3*d3+vv(.05f,.075f,.09f)*(ao2*(.6f+.4f*n.y));
  F al2=mx(rough*rough,S(.012f));V sp=k1*(ggx(n,v,L1,al2)*s1*3.f)+k2*(ggx(n,v,L2,al2)*s2*3.f)+k3*(ggx(n,v,L3,al2)*ao*3.f);
  F nv=cl(dot(n,v));V rf=rd+n*(2.f*nv);F f5=1.f-nv;f5=f5*f5*f5*f5*f5;V ev=env(nrm(rf),rough)*((.045f+.60f*f5*(1.f-rough))*ao2*mix(S(.35f),S(1),mx(s1,s2)));
  F wet=ss(.42f,.60f,fbm(r*4.f+vv(9,2,1),3));wet=mx(wet,m.fl);sp=sp*(.45f+.9f*wet);ev=ev*(.6f+1.2f*wet);
  full=al*dif+sst_*al*k1*(back*1.1f)+sst_*k2*(thin*.035f*s2)+sp+ev*sel(E,S(2.2f),S(1))+emi;
  F fog=1.f-ex(-mx(t-3.9f,S(0))*.42f);full=mix(full,col*1.1f,cl(fog));}
 {F fog=1.f-ex(-mx(t-3.9f,S(0))*.42f);clay=mix(clay,col*1.1f,cl(fog));}
 V c=mix(mix(wire,clay,w1),full,w2);
 F e1=ex(-ab(stage-P.f1)*26.f)*(1.f-w2),e2=ex(-ab(stage-P.f2)*22.f);c=c+vv(.10f,1.1f,.8f)*(e1*.8f)+vv(.5f,.9f,.8f)*(e2*.5f);
 return{sel(hit,c.x,col.x),sel(hit,c.y,col.y),sel(hit,c.z,col.z)};}
int main(int c,char**v){int W=atoi(v[1]),H=atoi(v[2]),f0=atoi(v[3]),f1=atoi(v[4]),sp=atoi(v[5]),stp=c>6?atoi(v[6]):1;initTeeth();
 std::vector<float> b(W*H*3),dep(W*H);std::vector<unsigned char> o(W*H*3);const float jx[4]={-.125f,.375f,-.375f,.125f},jy[4]={-.375f,-.125f,.125f,.375f},kx[2]={-.25f,.25f},ky[2]={-.25f,.25f};
 for(int f=f0;f<f1;f+=stp){std::atomic<int> row{0};
  // rozmycie ruchu: kazda probka ma wlasny moment w czasie otwarcia migawki
  std::fill(b.begin(),b.end(),0);
  for(int s=0;s<sp;s++){setPose((f+(sp>1?.32f*s/sp:0))/30.f);row=0;auto work=[&]{for(int y;(y=row.fetch_add(4))<H;)for(int x=0;x<W;x+=4){float X[16],Y[16],J[16];
    for(int i=0;i<16;i++){float ox=sp==4?jx[s]:sp==2?kx[s]:0,oy=sp==4?jy[s]:sp==2?ky[s]:0;X[i]=(2*(x+(i&3)+.5f+ox)-W)/H;Y[i]=(H-2*(y+(i>>2)+.5f+oy))/H;J[i]=hs((x+(i&3))*1.37f+(y+(i>>2))*7.77f+s);}
    F d;V r=trace(_mm512_loadu_ps(X),_mm512_loadu_ps(Y),_mm512_loadu_ps(J),&d);float R[16],G[16],B[16],D[16];_mm512_storeu_ps(R,r.x);_mm512_storeu_ps(G,r.y);_mm512_storeu_ps(B,r.z);_mm512_storeu_ps(D,d);
    for(int i=0;i<16;i++){int xx=x+(i&3),yy=y+(i>>2);if(xx<W&&yy<H){float*q=&b[(yy*W+xx)*3];q[0]+=std::min(R[i],6.f)/sp;q[1]+=std::min(G[i],6.f)/sp;q[2]+=std::min(B[i],6.f)/sp;dep[yy*W+xx]=D[i];}}}};
   std::thread t1(work);work();t1.join();}
  // drobinki w wodzie
  for(int i=0;i<110;i++){float t=P.t;v3 p={(hs(i)-.5f)*7+.15f*sinf(t*.5f+i),fmodf(hs(i+500)*5+t*(.05f+.08f*hs(i+9)),5.f)-2.5f,(hs(i+900)-.5f)*7};v3 q=p-P.cam;float z=dt(q,P.cz);if(z<.8f)continue;float sx=dt(q,P.cx)*P.foc/z,sy=dt(q,P.cy)*P.foc/z;
   float r=(.0016f+.012f*fabsf(1/z-1/4.3f)*4)*H*.5f+.7f,cx=(sx*H+W)*.5f,cy=(H-sy*H)*.5f,I0=.45f/(r*r+2)*(.5f+hs(i+77));int R=r+2;
   for(int y=std::max(0,(int)cy-R);y<=std::min(H-1,(int)cy+R);y++)for(int x=std::max(0,(int)cx-R);x<=std::min(W-1,(int)cx+R);x++){if(dep[y*W+x]<z)continue;float d=sqrtf((x-cx)*(x-cx)+(y-cy)*(y-cy));float a=std::max(0.f,std::min(1.f,(r-d)/1.5f+.5f))*I0;float*q2=&b[(y*W+x)*3];q2[0]+=a*.45f;q2[1]+=a*.75f;q2[2]+=a*.8f;}}
  // poswiata (bloom) w 1/4 rozdzielczosci
  int w=W/4,h=H/4;std::vector<float> g(w*h*3),g2(w*h*3);for(int y=0;y<h*4;y++)for(int x=0;x<w*4;x++)for(int k=0;k<3;k++){float q=b[(y*W+x)*3+k];g[((y/4)*w+x/4)*3+k]+=std::max(0.f,q-.35f)/16;}
  int rr=std::max(1,H/90);for(int it=0;it<3;it++){for(int y=0;y<h;y++)for(int k=0;k<3;k++){float s=0;for(int x=-rr;x<w;x++){if(x+rr<w)s+=g[(y*w+x+rr)*3+k];if(x-rr-1>=0)s-=g[(y*w+x-rr-1)*3+k];if(x>=0)g2[(y*w+x)*3+k]=s/(2*rr+1);}}
   for(int x=0;x<w;x++)for(int k=0;k<3;k++){float s=0;for(int y=-rr;y<h;y++){if(y+rr<h)s+=g2[((y+rr)*w+x)*3+k];if(y-rr-1>=0)s-=g2[((y-rr-1)*w+x)*3+k];if(y>=0)g[(y*w+x)*3+k]=s/(2*rr+1);}}}
  unsigned sd=f*7919+1;for(int y=0;y<H;y++)for(int x=0;x<W;x++){float gx=std::min(std::max((x-1.5f)/4,0.f),w-1.01f),gy=std::min(std::max((y-1.5f)/4,0.f),h-1.01f);int ix=gx,iy=gy;gx-=ix;gy-=iy;sd=sd*1664525+1013904223;float gr=((sd>>8)&0xffff)/65536.f-.5f;
   float vx=(2.f*x-W)/W,vy=(2.f*y-H)/H,vg=1-.38f*(vx*vx+vy*vy)*.8f;for(int k=0;k<3;k++){float*G=&g[(iy*w+ix)*3+k];float bl=(G[0]*(1-gx)+G[3]*gx)*(1-gy)+(G[w*3]*(1-gx)+G[w*3+3]*gx)*gy;
    float q=(b[(y*W+x)*3+k]+bl*.55f)*vg*P.fade*1.15f;q=(q*(2.51f*q+.03f))/(q*(2.43f*q+.59f)+.14f);q=powf(std::max(0.f,std::min(1.f,q)),1/2.2f)*255+gr*(3.5f);o[(y*W+x)*3+k]=std::max(0.f,std::min(255.f,q+.5f));}}
  fwrite(o.data(),1,o.size(),stdout);}
}
