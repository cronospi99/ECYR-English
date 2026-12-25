# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
# SPDX-License-Identifier: MIT
# id: er-5c360d91
import bpy,numpy as np,sys
from sdf import *
def clear(): bpy.ops.wm.read_factory_settings(use_empty=True)
clear(); sc=bpy.context.scene
def obj(name,v,f):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(map(float,x)) for x in v],[],[tuple(map(int,x)) for x in f]); m.update(); m.validate(); o=bpy.data.objects.new(name,m); sc.collection.objects.link(o); return o
def act(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
def remesh(o,size,smooth=6):
    act(o); m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=size; bpy.ops.object.modifier_apply(modifier='r'); s=o.modifiers.new('s','SMOOTH'); s.iterations=smooth; s.factor=.5; bpy.ops.object.modifier_apply(modifier='s')
# pose: braced on a moving deck, leaning back, both hands on the sheet. Front is -Y.
P=dict(hip=(0,.03,.84),chest=(0,.10,1.20),neck=(0,.085,1.42),head=(0,.045,1.58),
 hl=(-.10,.03,.82),kl=(-.17,-.13,.44),al=(-.18,.05,.07),tl=(-.20,-.13,.04), hr=(.10,.03,.82),kr=(.17,.0,.42),ar=(.19,.20,.07),tr=(.24,.03,.04),
 sl=(-.19,.10,1.33),el=(-.29,-.02,1.06),wl=(-.09,-.27,1.12), sr=(.19,.10,1.33),er=(.31,-.06,1.12),wr=(.07,-.36,1.26))
h=.011; ax,p=grid((-.5,-.6,-.05),(.5,.6,1.85),h)
def body(p):
    d=cap(p,P['hip'],P['chest'],.135,.155); d=su(d,cap(p,P['sl'],P['sr'],.075),.10); d=su(d,cap(p,P['chest'],P['neck'],.09,.055),.06)
    for s in 'lr': d=su(d,cap(p,P['h'+s],P['k'+s],.088,.062),.05); d=su(d,cap(p,P['k'+s],P['a'+s],.062,.045),.03); d=su(d,cap(p,P['a'+s],P['t'+s],.05,.042),.03); d=su(d,cap(p,P['s'+s],P['e'+s],.058,.046),.04); d=su(d,cap(p,P['e'+s],P['w'+s],.046,.032),.02)
    return d
B=body(p); hd=ell(p,P['head'],(.083,.105,.125)); full=su(B,hd,.03); vb,fb=mesh(ax,full,h); collider=obj('body',vb,fb); remesh(collider,.018,3)
act(collider); bpy.ops.object.modifier_add(type='COLLISION'); collider.collision.thickness_outer=.008; collider.collision.cloth_friction=12
def cloth(o,frames,pin,shrink,wind=(0,0,0),quality=7,mass=.25,bend=.35,tension=14,selfc=True):
    act(o); g=o.vertex_groups.new(name='pin')
    for i,v in enumerate(o.data.vertices):
        w=pin(v.co); 
        if w>0: g.add([i],w,'REPLACE')
    m=o.modifiers.new('c','CLOTH'); s=m.settings; s.quality=quality; s.mass=mass; s.tension_stiffness=s.compression_stiffness=tension; s.shear_stiffness=5; s.bending_stiffness=bend; s.air_damping=2; s.vertex_group_mass='pin'; s.pin_stiffness=1; s.shrink_min=shrink; s.tension_damping=8; s.compression_damping=8
    c=m.collision_settings; c.use_collision=True; c.distance_min=.006; c.collision_quality=3; c.use_self_collision=selfc; c.self_distance_min=.005
    sc.frame_start=1; sc.frame_end=frames; m.point_cache.frame_end=frames
    for f in range(1,frames+1): sc.frame_set(f)
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); n=bpy.data.objects.new(o.name+'_done',me); sc.collection.objects.link(n); n.modifiers.clear(); bpy.data.objects.remove(o); print(n.name,len(me.vertices)); return n
import mathutils
bpy.ops.object.effector_add(type='WIND',location=(0,-2,1)); w=bpy.context.object; w.rotation_euler=(-1.57,0,.25); w.field.strength=60; w.field.noise=3; w.field.flow=.5
# ---- robe: body offset, wide sleeves, skirt to the shins
sk=np.clip((.88-p[...,2])/.70,0,1); an=np.arctan2(p[...,1]-.05,p[...,0]); r=.165+.13*sk+sk*(.022*np.sin(an*9+1.3*np.sin(an*2))+.014*np.sin(an*17+2)); q=p.copy(); cy=.03+.035*sk; skirt=np.maximum(np.sqrt((p[...,0]/1.0)**2+((p[...,1]-cy)/.92)**2)-r,np.maximum(p[...,2]-.95,.17-p[...,2]))
tor=su(cap(p,P['hip'],P['chest'],.150,.175),cap(p,P['sl'],P['sr'],.098),.10); tor=su(tor,cap(p,P['chest'],P['neck'],.10,.075),.05); R=su(tor,skirt,.05)
for s in 'lr': R=su(R,su(cap(p,P['s'+s],P['e'+s],.088,.082),cap(p,P['e'+s],P['w'+s],.080,.086),.02),.03)
v,f=mesh(ax,R,h); robe=obj('robe',v,f); remesh(robe,.019,5)
import bmesh
def cut(o,test):
    b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b,geom=[v for v in b.verts if test(v.co)],context='VERTS'); b.to_mesh(o.data); b.free()
WL,WR=[mathutils.Vector(P[k]) for k in('wl','wr')]; EL,ER=[mathutils.Vector(P[k]) for k in('el','er')]
def out(c): 
    if c.z<.19: return True
    if c.z>1.44: return True
    for W,E in((WL,EL),(WR,ER)):
        d=(W-E).normalized()
        if (c-W).length<.17 and (c-W).dot(d)>.012: return True
    return False
cut(robe,out)
def pin(c):
    if c.z>1.38: return 1
    if abs(c.z-.905)<.013 and abs(c.x)<.25 : return 1
    return 0
for v in robe.data.vertices: # drawn in at the belt
    c=v.co; k=np.exp(-((c.z-.905)/.045)**2)
    if abs(c.x)<.25 and c.y>-.2: c.x*=1-.13*k; c.y=.04+(c.y-.04)*(1-.13*k)
robe=cloth(robe,46,pin,-.045,bend=9,tension=25)
# ---- hood and cowl
ax2,p2=grid((-.32,-.28,1.18),(.32,.36,1.90),.009); H=np.array(P['head']); hood=su(ell(p2,H+V(0,.022,.018),(.132,.156,.164)),cap(p2,(0,.13,1.63),(0,.23,1.585),.075,.03),.06); cowl=su(cap(p2,P['sl'],P['sr'],.125),cap(p2,P['neck'],P['chest'],.13,.16),.08); cowl=np.maximum(cowl,1.235+.25*np.abs(p2[...,0])*0-p2[...,2]); hood=su(hood,cowl,.05)
v,f=mesh(ax2,hood,.009); hd=obj('hood',v,f); remesh(hd,.0165,5)
def face(c): return c.z<1.255 or (((c.x/.088)**2+((c.z-1.590)/.112)**2)<1 and c.y<.04)
cut(hd,face); act(robe); bpy.ops.object.modifier_add(type='COLLISION'); robe.collision.thickness_outer=.006
hd=cloth(hd,34,lambda c:1 if (c.z>1.66 and c.y<.16) else (.6 if (c.y<-.045 and c.z>1.5) else 0),-.05,mass=.2,bend=8,tension=25)
# ---- face wrap, turns of cloth over nose and mouth; eyes left dark between
ax3,p3=grid((-.16,-.16,1.36),(.16,.2,1.74),.0045); t=p3[...,2]+.10*p3[...,0]+.05*p3[...,1]; fold=.0055*np.abs(np.sin(t*150+2*np.sin(p3[...,0]*17)))+.004*np.sin(t*60+p3[...,0]*30); wrap=ell(p3,H+V(0,0,-.055),(.087,.112,.098))-fold; wrap=su(wrap,cap(p3,(0,.05,1.50),(0,.07,1.42),.092,.105)-fold,.02); top=ell(p3,H+V(0,.004,.075),(.086,.104,.074))-fold; wv,wf=mesh(ax3,np.minimum(np.maximum(wrap,p3[...,2]-1.578),np.maximum(top,1.618-p3[...,2])),.0045); wrapo=obj('wrap',wv,wf)
hv,hf=mesh(ax3,su(ell(p3,H,(.083,.104,.122)),ell(p3,H+V(0,-.098,-.008),(.014,.022,.03)),.02),.0045); heado=obj('head',hv,hf)
# ---- hands closed on a rope, boots, belt, satchel
def hand(W,E,side):
    W=np.array(W); d=W-np.array(E); d/=np.linalg.norm(d); hh=.0042; ax,p=grid(W-.13,W+.13,hh); rope=np.array([0,-.25,.10]); rope/=np.linalg.norm(rope); n=np.cross(d,rope); n/=np.linalg.norm(n); c=W+d*.075; D=su(cap(p,W-d*.05,W+d*.02,.033,.030),cap(p,c-rope*.026-d*.018,c+rope*.026-d*.018,.024),.022)
    for i in range(4):
        o=c+rope*(-.036+i*.0235); a=o+n*.022*side; b=a+d*.026; e=o+d*.040-n*.006*side; g=o+d*.012-n*.026*side; D=su(D,np.minimum(cap(p,a,b,.0118,.011),np.minimum(cap(p,b,e,.011),cap(p,e,g,.0105,.009))),.007)
    D=su(D,su(cap(p,W+rope*.03*1-d*0,c-rope*.045+n*.004*side,.013),cap(p,c-rope*.045,c-n*.03*side-rope*.02+d*.02,.011),.01),.008); return mesh(ax,D,hh),c,rope
(hL,cL,rL),(hR,cR,rR)=hand(P['wl'],P['el'],1),hand(P['wr'],P['er'],-1); handL=obj('handL',*hL); handR=obj('handR',*hR)
bo=[]
for s in 'lr':
    A,T,K=[np.array(P[k+s]) for k in 'atk']; ax4,p4=grid(np.minimum(A,T)-.13,np.maximum(A,T)+V(.13,.13,.32),.0075); d=(T-A)*V(1,1,0); d/=np.linalg.norm(d); leg=A+(K-A)*.42; D=su(cap(p4,A+V(0,0,.02),leg,.058,.060)-.004*np.abs(np.sin(p4[...,2]*75+p4[...,0]*20)),su(cap(p4,A-d*.025+V(0,0,-.005),T+V(0,0,.004),.052,.044),cap(p4,T,T+d*.045+V(0,0,.012),.044,.030),.03),.03); D=np.maximum(D,.012-p4[...,2]); D=np.minimum(D,np.maximum(np.minimum(cap(p4,A-d*.03,T+d*.04,.060,.054),9),np.abs(p4[...,2]-.012)-.012)); bo.append(mesh(ax4,D,.0075))
boots=[obj('boot%d'%i,*b) for i,b in enumerate(bo)]
ax5,p5=grid((-.3,-.3,.70),(.36,.36,1.0),.005); r=np.sqrt((p5[...,0]/1.0)**2+((p5[...,1]-.04)/.94)**2); z=p5[...,2]-.905-.02*np.sin(3*np.arctan2(p5[...,1],p5[...,0])); belt=np.maximum(np.abs(r-.166)-.011-.003*np.sin(z*260),np.abs(z)-.028); pouch=box(p5,(.185,-.015,.825),(.026,.062,.055),.02); flap=box(p5,(.192,-.015,.850),(.028,.066,.033),.02); belto=obj('belt',*mesh(ax5,np.minimum(belt,np.minimum(pouch,flap)),.005))
np.savez('sailor_info.npz',cL=cL,cR=cR)
import pickle; res={}
def dump(o,name,target,flip=False):
    act(o); 
    if o.name.startswith(('robe','hood')):
        s=o.modifiers.new('t','SOLIDIFY'); s.thickness=.007; s.offset=0; bpy.ops.object.modifier_apply(modifier='t'); s=o.modifiers.new('u','SUBSURF'); s.levels=1; bpy.ops.object.modifier_apply(modifier='u')
    s=o.modifiers.new('sm','SMOOTH'); s.iterations=1; s.factor=.35; bpy.ops.object.modifier_apply(modifier='sm')
    tm=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); n=len(o.data.polygons)
    if n>target: d=o.modifiers.new('d','DECIMATE'); d.ratio=target/n; bpy.ops.object.modifier_apply(modifier='d')
    m=o.data; v=np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get('co',v); f=np.empty(len(m.polygons)*3,np.int32); m.polygons.foreach_get('vertices',f); res[name]=(v.reshape(-1,3),f.reshape(-1,3)); print(name,n,'->',len(m.polygons))
dump(robe,'robe',26000); dump(hd,'hood',9000); dump(wrapo,'wrap',7000); dump(heado,'head',1500); dump(handL,'handL',2600); dump(handR,'handR',2600); [dump(b,'boot%d'%i,1800) for i,b in enumerate(boots)]; dump(belto,'belt',3000)
pickle.dump(res,open('sailor.pkl','wb'))
