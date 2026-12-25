# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
# SPDX-License-Identifier: MIT
# id: er-5c360d91
import numpy as np,pickle,sys
from sdf import *
from scipy.ndimage import gaussian_filter,zoom
import trimesh
R=np.random.default_rng(7)
def n3(shape,cell,seed): # smooth 3D noise -1..1
    r=np.random.default_rng(seed); s=[int(np.ceil(k/cell))+3 for k in shape]; g=r.uniform(-1,1,s).astype(np.float32); o=zoom(g,[ (k*1.0/cell+2.01)/a if 0 else cell for k,a in zip(shape,s)],order=3,mode='nearest'); return o[:shape[0],:shape[1],:shape[2]]
def fb(shape,cell,seed,o=4):
    d=np.zeros(shape,np.float32); a=1
    for i in range(o):
        if cell<1.6: break
        d+=a*n3(shape,cell,seed+i); a*=.5; cell/=2
    return d
import bpy
def dec(v,f,target):
    m=bpy.data.meshes.new('x'); m.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new('x',m); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
    d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,target/len(f)); t=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.modifier_apply(modifier='t'); m=o.data
    a=np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get('co',a); b=np.empty(len(m.polygons)*3,np.int32); m.polygons.foreach_get('vertices',b); bpy.data.objects.remove(o); return a.reshape(-1,3),b.reshape(-1,3)
bpy.ops.wm.read_factory_settings(use_empty=True); rocks={}; ruins={}
def biggest(v,f):
    m=trimesh.Trimesh(v,f,process=False); c=m.split(only_watertight=False); m=max(c,key=lambda x:len(x.faces)); return np.array(m.vertices),np.array(m.faces)
# ---- rocks, z up, one unit wide at the foot. Hard layers stand out, soft ones are eaten back; cracks run down
def strata(z,seed,k):
    r=np.random.default_rng(seed); e=np.sort(r.uniform(0,1,k)); h=r.uniform(-1,1,k+1); d=np.zeros_like(z)
    for i in range(k): d+=(h[i+1]-h[i])*(1/(1+np.exp(-(z-e[i])*r.uniform(60,220))))
    return d+h[0]
from scipy.spatial import cKDTree
def blocks(p,seed,cell,stretch=(1,1,1.0)): # broken along joints: each block sits a little further in or out, with a gap between
    r=np.random.default_rng(seed); q=(p.reshape(-1,3)*np.array(stretch,np.float32)); lo,hi=q.min(0)-cell,q.max(0)+cell; n=int(np.prod((hi-lo)/cell)); c=r.uniform(lo,hi,(n,3)); d,i=cKDTree(c).query(q,k=2,workers=-1); o=r.uniform(-1,1,n)[i[:,0]]; tilt=r.normal(0,.6,(n,3))[i[:,0]]; o=o+((q-c[i[:,0]])*tilt).sum(1)/cell; gap=np.exp(-(((d[:,1]-d[:,0])/cell)/.05)**2); return o.reshape(p.shape[:3]).astype(np.float32),gap.reshape(p.shape[:3]).astype(np.float32)
def rock(name,seed,tall,shape,targets,h=.022,amp=.13,crack=.10):
    ax,p=grid((-1.7,-1.7,-.25),(1.7,1.7,tall+.4),h*max(1,tall/3)); hh=h*max(1,tall/3); s=p.shape[:3]; w=np.stack([fb(s,34,seed+k*9,3) for k in(0,1)],-1)*.16; q=p.copy(); q[...,:2]+=w; z=(p[...,2]+.10*fb(s,60,seed+30,2)+.05*p[...,0])/tall; d=shape(q,p,z)
    tilt=p.copy(); tilt[...,:2]+=w*.6; o1,g1=blocks(tilt,seed+5,.95,(1,1,.55)); o2,g2=blocks(tilt,seed+6,.42,(1,1,1.5)); o3,g3=blocks(tilt,seed+7,.17,(1,1,2.2))
    d-=amp*1.05*strata(np.clip(z,0,1),seed,15); d-=amp*(.75*o1+.42*o2+.17*o3); d+=crack*(.8*g1+.30*g2+.10*g3); d-=amp*.35*fb(s,40,seed+40,4); d-=.012*fb(s,6,seed+70,2); d=gaussian_filter(d,.45); d=np.maximum(d,-.2-p[...,2]); v,f=biggest(*mesh(ax,d,hh)); v/= [1,1,tall]
    for i,t in enumerate(targets): rocks[f'{name}{i}']=dec(v*[1,1,tall],f,t); a=rocks[f'{name}{i}']; rocks[f'{name}{i}']=(a[0]/[1,1,tall],a[1])
    print(name,len(f),flush=True)
rad=lambda q:np.linalg.norm(q[...,:2],axis=-1)
rock('pillar',3,4.2,lambda q,p,z:np.maximum(rad(q)-(1.0-.52*np.clip(z*1.25,0,1)**.8+.10*np.exp(-((z-.86)/.10)**2)),p[...,2]-4.1),(11000,900))
rock('fin',11,3.0,lambda q,p,z:np.maximum(ell(q*np.array([1,1.75,1],np.float32),(0,0,.6),(1.05,1.0,2.5))*.8,p[...,2]-2.8),(9000,900),crack=.13)
rock('mesa',21,1.15,lambda q,p,z:np.maximum(rad(q)-(1.32-.42*np.clip(z,0,1)**.55+.05*np.sin(np.arctan2(q[...,1],q[...,0])*5+2)),p[...,2]-1.05),(15000,2600),h=.018,amp=.09,crack=.12)
rock('boulder',31,.95,lambda q,p,z:ell(q,(0,0,.25),(1,.85,.72)),(2600,300),h=.026,amp=.09,crack=.06)
def arch(q,p,z):
    a=su(np.maximum(rad(q-np.array([-.95,0,0],np.float32))-.52,p[...,2]-1.9),np.maximum(rad(q-np.array([.95,.1,0],np.float32))-.42,p[...,2]-1.9),.1); t=np.sqrt(p[...,0]**2+((p[...,2]-1.25))**2)-1.05; t=np.maximum(np.sqrt(t**2+(q[...,1]*1.0)**2)-.40,1.1-p[...,2]); return su(a,t,.3)
rock('arch',41,2.8,arch,(12000,1400),amp=.10)
# ---- ruins: an order of builders long gone. Metres
def worn(d,s,seed,a=.03): return gaussian_filter(d+a*.7*fb(s,14,seed,4)+a*2.2*np.maximum(fb(s,30,seed+9,2)-.75,0)*3,.6)
def col(seed,tall,h=.045):
    ax,p=grid((-1.1,-1.1,-.6),(1.1,1.1,tall+.7),h); s=p.shape[:3]; r=rad(p); an=np.arctan2(p[...,1],p[...,0]); z=p[...,2]; shaft=np.maximum(r-(.56-.012*z)+.035*np.abs(np.cos(an*8))**.6*0+.03*(1-np.abs(np.sin(an*8))),z-tall); joint=.03*np.exp(-(((z%1.35)-.68)/.03)**2); shaft+=joint; d=np.minimum(shaft,np.minimum(box(p,(0,0,-.2),(.85,.85,.35),.04),np.maximum(r-.74,np.abs(z-.25)-.12))); brk=z-(tall-.4+.55*fb(s,16,seed,3)+.4*p[...,0]); d=np.maximum(d,brk); d=worn(d,s,seed); return biggest(*mesh(ax,d,h))
ruins['column0']=dec(*col(5,6.2),5200); ruins['column1']=dec(*col(8,2.6),3000); print('columns',flush=True)
h=.07; ax,p=grid((-4.6,-1.5,-.8),(4.6,1.5,9.2),h); s=p.shape[:3]; z=p[...,2]; bl=lambda c,b:box(p,c,b,.05)
g=np.minimum(bl((-3.1,0,3.1),(1.05,1.0,4.0)),bl((3.1,0,2.4),(1.05,1.0,3.4))); g=np.minimum(g,bl((-.6,0,7.35),(3.9,1.05,.55))); g=np.minimum(g,bl((-.9,0,8.2),(3.5,1.3,.22))); g=np.maximum(g,(p[...,0]*.9+z*.35-(5.2+.9*fb(s,22,77,3))))
jz=np.abs(((z+.3)%1.1)-.55); jx=np.abs(((p[...,0]+np.floor((z+.3)/1.1)*.7)%1.6)-.8); g+=.05*np.exp(-((.55-jz)/.05)**2)+.05*np.exp(-((.8-jx)/.05)**2)*(z<6.8)
sun=np.hypot(p[...,0]+.6,z-7.35); carve=(np.abs(p[...,1])>.93)*(np.exp(-((sun-.40)/.05)**2)+(sun<.27)*1.+np.exp(-((np.abs(((p[...,0]+.6)%.5)-.25))/.035)**2)*(sun>.55)*(np.abs(z-7.35)<.33)); g+=.09*carve
ruins['gate']=dec(*biggest(*mesh(ax,worn(g,s,51,.045),h)),13000); print('gate',flush=True)
h=.05; ax,p=grid((-3.2,-.8,-.6),(3.2,.8,2.6),h); s=p.shape[:3]; z=p[...,2]; w=box(p,(0,0,.6),(2.9,.42,1.7),.05); jz=np.abs(((z+.3)%.7)-.35); jx=np.abs(((p[...,0]+np.floor((z+.3)/.7)*.55)%1.2)-.6); w+=.04*np.exp(-((.35-jz)/.04)**2)+.04*np.exp(-((.6-jx)/.04)**2); w=np.maximum(w,z-(1.5+.8*np.sin(p[...,0]*.9+1)+.5*fb(s,14,5,3))); ruins['wall']=dec(*biggest(*mesh(ax,worn(w,s,61,.035),h)),4200)
# ---- a colossus, sunk to the chest, looking at the sun
h=.085; ax,p=grid((-5.4,-3.8,-1.2),(5.4,4.0,9.6),h); s=p.shape[:3]; z=p[...,2]; X=np.abs(p[...,0]); m=p.copy(); m[...,0]=X
hd=ell(p,(0,0,5.6),(1.75,2.05,2.45)); hd=su(hd,ell(p,(0,-.75,4.15),(1.10,1.15,.95)),.6); neck=cap(p,(0,.35,1.2),(0,.15,3.9),1.35,1.15); d=su(hd,neck,.4); sh=su(cap(p,(-3.6,.7,.2),(3.6,.7,.2),1.55),ell(p,(0,.5,-.2),(3.4,2.0,2.2)),.9); d=su(d,sh,.7)
d=ss(d,ell(m,(.72,-2.05,5.75),(.52,.55,.36)),.22); d=su(d,ell(m,(.70,-1.62,5.70),(.36,.32,.20)),.05); d=su(d,cap(m,(.25,-1.98,6.18),(1.25,-1.55,6.22),.17,.12),.18); nose=su(cap(p,(0,-1.95,6.15),(0,-2.32,5.10),.17,.27),ell(m,(.24,-2.08,5.02),(.2,.22,.16)),.12); d=su(d,nose,.14)
d=su(d,ell(p,(0,-1.98,4.42),(.62,.26,.155)),.07); d=su(d,ell(p,(0,-1.95,4.12),(.52,.27,.17)),.07); d=d+.10*np.exp(-((z-4.285)/.045)**2)*(X<.72)*(p[...,1]<-1.4); d=su(d,ell(m,(1.80,.15,5.35),(.22,.46,.72)),.10)
crown=np.maximum(np.abs(np.hypot(p[...,0]/1.0,(p[...,1]-.05)/1.14)-1.80)-.17,np.abs(z-7.02)-.42); crown=np.minimum(crown,ell(p,(0,.1,6.9),(1.72,2.0,1.55))); an=np.arctan2(p[...,1],p[...,0]); crown+=.05*np.exp(-(np.abs(np.sin(an*10))/.18)**2)*(np.abs(z-7.02)<.36); rays=np.full(s,9.,np.float32)
for a in np.linspace(np.pi*1.08,np.pi*1.92,7): c,q=np.cos(a),np.sin(a); rays=np.minimum(rays,cap(p,(1.8*c,2.05*q+.05,7.2),(2.05*c,2.3*q+.05,8.6 if abs(a-1.5*np.pi)<.1 else 8.2),.27,.07))
d=su(d,np.minimum(crown,rays),.05); neckl=np.abs(np.hypot(p[...,0],(p[...,1]-.45))-(2.05+.55*(1.9-z)))-.10; d=np.minimum(d,np.maximum(neckl,np.abs(z-1.75)-.32)); d+=.06*np.exp(-((np.abs(((z+.2)%2.1)-1.05)-1.05)/.05)**2)
f1=fb(s,34,71,3); d=np.maximum(d,-(p[...,0]*-.8+z*.55-2.95-.8*0)+(-9)); d=np.maximum(d,(p[...,0]*.86+z*.51-(4.95+.6*f1))) ; ck=np.abs(fb(s,48,81,2)+.3*np.sin(z*.9)); d+=.14*np.exp(-(ck/.035)**2); d=worn(d,s,91,.06); ruins['colossus']=dec(*biggest(*mesh(ax,d,h)),24000); print('colossus',flush=True)
pickle.dump(rocks,open('rocks.pkl','wb')); pickle.dump(ruins,open('ruins.pkl','wb')); [print(k,len(a[1])) for q in(rocks,ruins) for k,a in q.items()]
