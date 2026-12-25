# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
# SPDX-License-Identifier: MIT
# id: er-5c360d91
# Boat, sail rigging, palm, tent: built directly in game axes (x right, y up, z forward)
import numpy as np,pickle
O={}
def add(k,v,f,c): 
    v=np.asarray(v,np.float32); f=np.asarray(f,np.int32); c=np.broadcast_to(np.asarray(c,np.float32),(len(v),3))
    if k in O: a=O[k]; O[k]=(np.vstack([a[0],v]),np.vstack([a[1],f+len(a[0])]),np.vstack([a[2],c]))
    else: O[k]=(v,f,c.copy())
def tube(P,r,n=8,twist=0,cap=True,lobes=0):
    P=np.asarray(P,float); r=np.broadcast_to(np.asarray(r,float),len(P)); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-9; u=np.cross(T[0],[0,1,.01]); 
    if np.linalg.norm(u)<.1: u=np.cross(T[0],[1,0,0])
    v=[]; 
    for i in range(len(P)):
        u=u-T[i]*(u@T[i]); u/=np.linalg.norm(u); w=np.cross(T[i],u); a=np.arange(n)/n*2*np.pi+twist*i; R=r[i]*(1+.16*np.abs(np.cos((a-twist*i)*lobes/2+twist*i*2)) if lobes else np.ones(n)); v.append(P[i]+R[:,None]*(np.cos(a)[:,None]*u+np.sin(a)[:,None]*w))
    v=np.vstack(v); f=[]; m=len(P)
    for i in range(m-1):
        for j in range(n): a,b=i*n+j,i*n+(j+1)%n; f+=[[a,b,a+n],[b,b+n,a+n]]
    if cap: v=np.vstack([v,P[0],P[-1]]); f+=[[m*n,(j+1)%n,j] for j in range(n)]+[[m*n+1,(m-1)*n+j,(m-1)*n+(j+1)%n] for j in range(n)]
    return v,f
def curve(P,n):
    P=np.asarray(P,float); from_=np.linspace(0,1,len(P)); t=np.linspace(0,1,n); from scipy.interpolate import CubicSpline; return CubicSpline(from_,P)(t)
def boxm(c,s,R=np.eye(3),b=.006): # bevelled plank
    v=[];s=np.asarray(s,float)/2
    for x in(-1,1):
        for y in(-1,1):
            for z in(-1,1):
                for k in range(3): q=s-b; q=q.copy(); q[k]=s[k]; v.append(np.array([x,y,z])*q)
    v=np.array(v); from scipy.spatial import ConvexHull; h=ConvexHull(v); f=[]
    for t,e in zip(h.simplices,h.equations): a,B,d=v[t]; f.append(t if np.cross(B-a,d-a)@e[:3]>0 else t[::-1])
    return v@R.T+np.asarray(c),np.array(f)
def flat(v,f): v=np.asarray(v)[np.asarray(f).ravel()]; return v,np.arange(len(v)).reshape(-1,3)
rng=np.random.default_rng(3); wood=np.array([.21,.085,.04]); pale=np.array([.46,.27,.13]); rope=np.array([.42,.29,.16]); iron=np.array([.05,.045,.05])
# hull surface: t along, s from keel(0) to gunwale(1)
def hull(t,s,side):
    z=-1.55+3.55*t; w=.43*np.sin(np.pi*np.clip(.17+t*.83,0,1))**.62+.01; rise=.62*np.clip((t-.52)/.48,0,1)**2.1+.16*np.clip(1-t*3,0,1)**2; a=s*np.pi/2; return np.stack([side*w*np.sin(a)**.8*(1+.05*s),.02+rise*(.55+.45*s)+.27*(1-np.cos(a)**1.0)*1.0,z+.10*s*np.clip((t-.6)/.4,0,1)],-1)
NP=6
for side in(-1,1):
    for k in range(NP): # clinker planks, each lapping the one below
        s0,s1=k/NP,(k+1.18)/NP; T=np.linspace(0.0,1,46); tone=wood*(.75+.55*rng.random()); a=hull(T,np.clip(np.full(46,s0),0.02,1),side); b=hull(T,np.full(46,min(s1,1.0)),side); m=(a+b)/2+np.array([side*.004,0,0]); n=np.cross(np.gradient(a,axis=0),b-a)*side; n/=np.linalg.norm(n,axis=1)[:,None]+1e-9; n*=np.where((n[:,0]*side<0)&(np.abs(n[:,0])>.05),-1,1)[:,None]
        off=.016; rows=[a+n*off,m+n*(off*.8),b+n*.002,b-n*.012,m-n*.010,a-n*.002]; v=np.vstack(rows); f=[]; R=len(rows)
        for r in range(R):
            for i in range(45): p,q=r*46+i,((r+1)%R)*46+i; f+=[[p,p+1,q],[p+1,q+1,q]] if side>0 else [[p,q,p+1],[p+1,q,q+1]]
        add('hull',v,f,tone*(1+.0*k)); 
        for t in np.linspace(.06,.94,17): c=hull(np.array([t]),np.array([s0+.05]),side)[0]; nn=n[int(t*45)]; vv,ff=tube([c+nn*.014,c+nn*.0225],[.0075,.004],6); add('hull',vv,ff,iron*1.6)
    g=hull(np.linspace(0,1,60),np.ones(60),side)+[0,.012,0]; add('hull',*tube(g,.024,8),pale*.9)
for t in np.linspace(.12,.86,8): # ribs inside
    s=np.linspace(0,1,9); L=hull(np.full(9,t),s[::-1],-1); R=hull(np.full(9,t),s[1:],1) if 0 else hull(np.full(9,t),s,1); add('hull',*tube(np.vstack([L[:-1],R])*[.955,1,1]+[0,.018,0],.016,6),wood*1.25)
for i in range(6): # deck
    x=-.27+i*.108; add('hull',*flat(*boxm((x,.155+rng.random()*.004,-.42+rng.random()*.02),(.100,.022,1.75+rng.random()*.05))),pale*(.70+.4*rng.random()))
for z in(-1.12,.36): add('hull',*flat(*boxm((0,.262,z),(.80-.12*(z<0),.035,.17),b=.01)),pale*.75)
L=hull(np.zeros(9)+.008,np.linspace(0,1,9),-1); Rr=hull(np.zeros(9)+.008,np.linspace(0,1,9),1); vv=np.vstack([L,Rr,L-[0,0,.03],Rr-[0,0,.03]]); ff=[]
for i in range(8): ff+=[[i,i+9,i+1],[i+1,i+9,i+10],[i+18,i+19,i+27],[i+19,i+28,i+27]]
add('hull',*flat(vv,ff),wood*1.1); add('hull',*tube([L[-1]+[0,.015,-.015],Rr[-1]+[0,.015,-.015]],.026,8),pale*.9)
stem=hull(np.array([1.]),np.array([.5]),1)[0]; add('hull',*tube(curve([[0,.03,1.25],[0,.20,1.72],[0,.60,2.05],[0,.86,2.10],[0,.99,1.99],[0,.95,1.88]],34),np.linspace(.045,.024,34)*np.r_[np.ones(28),np.linspace(1,1.25,6)],10),pale*.8)
add('hull',*tube(curve([[0,.02,-1.5],[0,.0,-.4],[0,.0,.6],[0,.05,1.3]],30),.026,8),wood*.8)
for s in(-1,1): # runners, cross-beams, lashings
    add('hull',*tube(curve([[s*.66,.055,-1.42],[s*.68,.022,-.9],[s*.69,.018,0],[s*.68,.03,.95],[s*.66,.15,1.45],[s*.63,.34,1.72],[s*.60,.44,1.70]],60),np.r_[np.linspace(.026,.036,30),np.linspace(.036,.026,30)],10),pale*.85)
for z in(-.80,.62):
    b=curve([[-.72,.075,z],[-.40,.255,z],[0,.285,z],[.40,.255,z],[.72,.075,z]],40); add('hull',*tube(b,.027,9),wood*1.35)
    for x in(-.68,-.40,.40,.68):
        i=np.argmin(abs(b[:,0]-x)); c=b[i]
        for k in range(4): a=np.linspace(0,2*np.pi,17); d=(k-1.5)*.013; add('rope',*tube(np.stack([c[0]+d+.02*np.sin(a),c[1]+.040*np.cos(a)-.004,c[2]+.040*np.sin(a)],1),.0068,5,cap=False),rope*(.8+.3*rng.random()))
# cargo: rolled rug, bundle under rope, two jars, coil
def lathe(P,c,n=20): P=np.asarray(P,float); a=np.arange(n)/n*2*np.pi; v=np.vstack([np.stack([p[0]*np.cos(a),np.full(n,p[1]),p[0]*np.sin(a)],1) for p in P])+c; f=[]; 
rug=[]
for k in range(1): 
    a=np.linspace(0,7*np.pi,110); r=.012+.0042*a; pts=np.stack([0*a,r*np.cos(a),r*np.sin(a)],1); W=np.linspace(-.27,.27,14); v=np.vstack([pts+[w,.300,-1.17] for w in W]); m=len(pts); f=[]
    for i in range(13):
        for j in range(m-1): p=i*m+j; f+=[[p,p+1,p+m],[p+1,p+m+1,p+m],[p,p+m,p+1],[p+1,p+m,p+m+1]] if 0 else [[p,p+1,p+m],[p+1,p+m+1,p+m]]
    st=np.array([[.50,.10,.05],[.60,.36,.16],[.10,.12,.22],[.50,.10,.05]])[(np.abs(np.repeat(W,m))*13).astype(int)%4]; add('soft',v,f,st)
def lathe(P,c,k,col,n=22):
    P=curve(np.c_[P],26); a=np.arange(n)/n*2*np.pi; v=np.vstack([np.stack([max(p[0],.001)*np.cos(a),np.full(n,p[1]),max(p[0],.001)*np.sin(a)],1) for p in P])+np.asarray(c); f=[]
    for i in range(25):
        for j in range(n): p,q=i*n+j,i*n+(j+1)%n; f+=[[p,p+n,q],[q,p+n,q+n]]
    add(k,v,f,col)
for x,z,s,c in((-.17,.86,1,[.42,.17,.08]),(.12,.93,.82,[.36,.20,.11])): lathe([[.0,0],[.07*s,.005],[.105*s,.11*s],[.075*s,.20*s],[.036*s,.235*s],[.046*s,.27*s]],(x,.16,z),'soft',np.array(c))
g=np.random.default_rng(2); a=np.linspace(0,np.pi,16); b=np.linspace(0,2*np.pi,28); v=[]
for i in a:
    for j in b: q=np.array([.20*np.sign(np.cos(j)*np.sin(i))*abs(np.cos(j)*np.sin(i))**.7,.115*np.sign(np.cos(i))*abs(np.cos(i))**.6,.17*np.sign(np.sin(j)*np.sin(i))*abs(np.sin(j)*np.sin(i))**.7]); q*=1+.05*np.sin(j*3+i*4)-.10*np.exp(-(q[0]/.018)**2)-.07*np.exp(-(q[2]/.018)**2); v.append(q+[.0,.285,.62-.02])
f=[]
for i in range(15):
    for j in range(27): p=i*28+j; f+=[[p,p+1,p+28],[p+1,p+29,p+28]]
v=np.array(v)+[0,0,-.0]; v[:,2]+=.0; add('soft',v*1.0+[.0,.0,-.0],f,[.33,.24,.15])
for k in range(5): a=np.linspace(0,2*np.pi,40); add('rope',*tube(np.stack([.24*0+(.085+.006*(k%2))*np.cos(a)+.20,np.full(40,.180+k*.0135),(.085+.006*(k%2))*np.sin(a)+.10],1),.0085,6,cap=False),rope)
# stern lantern on a crook
add('rope',*tube(curve([[-.26,.30,-1.36],[-.27,.85,-1.44],[-.27,1.28,-1.50],[-.27,1.42,-1.62],[-.27,1.36,-1.74],[-.27,1.29,-1.75]],30),.011,8),iron*1.5)
for y in(1.00,1.235): lathe([[.0,0],[.062,.0],[.066,.012],[.03,.03],[.008,.045]] if y>1.1 else [[0,0],[.05,0],[.066,.01],[.062,.024],[.0,.026]],(-.27,y,-1.75),'rope',iron*2)
for k in range(6): a=k/6*2*np.pi; add('rope',*tube([[-.27+.054*np.cos(a),1.02,-1.75+.054*np.sin(a)],[-.27+.054*np.cos(a),1.24,-1.75+.054*np.sin(a)]],.0042,5),iron*2)
lathe([[.0,0],[.036,.01],[.044,.09],[.036,.17],[.0,.18]],(-.27,1.035,-1.75),'glow',[1,.6,.2])
# mast (own group, origin at its foot)
add('mast',*tube(curve([[0,0,0],[0,1.8,.0],[0,3.95,-.02]],30),np.linspace(.043,.022,30),12),wood*1.4); add('mast',*tube(curve([[0,.62,.04],[0,.60,-1.0],[0,.63,-2.12]],20),np.linspace(.026,.019,20),10),wood*1.4); add('mast',*tube(curve([[0,3.92,.10],[0,3.70,-.30],[0,3.36,-.62]],14),.0165,8),wood*1.4)
for y in(.62,1.3,2.0,2.7,3.35,3.85):
    for k in range(3): a=np.linspace(0,2*np.pi,15); r=.047-.005*y; add('mast',*tube(np.stack([r*np.cos(a),np.full(15,y+k*.014),r*np.sin(a)],1),.007,5,cap=False),rope)
lathe([[.0,0],[.03,.0],[.034,.03],[.01,.05],[.018,.08],[.0,.13]],(0,3.93,-.02),'mast',[.5,.3,.08])
# ---- palm: trunk of old leaf bases; fronds of folded leaflets. Metres, 7.5 tall
H=60; t=np.linspace(0,1,H); C=np.stack([.9*t**2.0,7.4*t,.35*np.sin(t*2.4)],1); r=.17-.055*t+.07*np.exp(-t*22)+.03*np.exp(-((t-1)/.05)**2); r=r*(1+.16*((np.arange(H)%3)/2)); add('palm',*tube(C,r,11,.35),np.array([.20,.125,.075])); top=C[-1]
for k in range(34):
    a=k*2.39996; up=1.15-k*.062; L=3.0+.7*rng.random(); n=17; d=np.array([np.cos(a),0,np.sin(a)]); s=np.linspace(0,1,n); drop=np.stack([s*L*np.cos(up*.75)*(1-.12*s),s*L*np.sin(up)*.95-1.55*s**2.1*(1.0+.35*(k>22)),0*s],1); P=top+drop[:,:1]*d+drop[:,1:2]*[0,1,0]; dry=k>27; col=np.array([.30,.20,.09]) if dry else np.array([.055,.105,.035])*(.8+.5*rng.random()); add('palm',*tube(P,np.linspace(.030,.007,n),4,cap=False),col*1.3); side=np.cross(d,[0,1,0])
    for i in range(2,n*3-3):
        u=i/(n*3-3); q=np.array([np.interp(u,s,P[:,j]) for j in range(3)]); q2=np.array([np.interp(min(1,u+.03),s,P[:,j]) for j in range(3)]); fw=(q2-q)/np.linalg.norm(q2-q+1e-9); ll=.72*np.sin(np.pi*(.12+.84*u))**.8
        for sd in(-1,1): tip=q+(side*sd*.80+fw*.62+np.array([0,.20-.42*u-.3*dry,0]))*ll*(.85+.3*rng.random()); w=fw*.030+np.array([0,.012,0]); mid=(q+tip)/2+[0,.05*ll,0]; add('palm',[q-w,q+w,mid-w*1.2,mid+w*1.2,tip],[[0,1,2],[1,3,2],[2,3,4]],col*(.85+.3*rng.random()))
# ---- tent: cloth hung on poles, sagging between them
U,Vv=np.meshgrid(np.linspace(-1,1,45),np.linspace(-1,1,37),indexing='ij'); ridge=2.35*(1-np.abs(Vv)**.86)+.12; sag=-.30*(1-(np.abs(U)*1.0)**2)*(1-np.abs(Vv))**.8; peak=.30*np.exp(-((np.abs(U)-.72)/.13)**2)*np.exp(-(Vv/.16)**2); y=ridge+sag+peak+.030*np.sin(U*31)*np.abs(Vv)**.7+.02*np.sin(Vv*18+U*5); y=np.maximum(y,.06); v=np.stack([U*3.1,y,Vv*2.5+.05*np.sin(U*31)*np.abs(Vv)],-1).reshape(-1,3); f=[]
for i in range(44):
    for j in range(36): p=i*37+j; f+=[[p,p+1,p+37],[p+1,p+38,p+37]]
st=np.where(((np.abs(U)*7).astype(int)%2)[...,None]>0,np.array([.62,.46,.30]),np.array([.44,.085,.045])).reshape(-1,3); add('tent',v,f,st)
for x in(-2.25,2.25): add('tent',*tube([[x,0,0],[x,2.75,0]],.045,8),wood*1.5)
for x in(-3.1,-1.1,1.1,3.1):
    for z in(-1,1): add('tent',*tube(curve([[x,.35,z*2.35],[x*1.08,.13,z*3.1],[x*1.14,.0,z*3.7]],8),.012,5),rope); add('tent',*tube([[x*1.14,-.1,z*3.7],[x*1.16,.24,z*3.82]],.028,6),wood)

pickle.dump(O,open('boat.pkl','wb'))
