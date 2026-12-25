# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
# SPDX-License-Identifier: MIT
# id: er-5c360d91
import pickle,numpy as np,trimesh,base64,json
G=lambda v:np.stack([v[:,0],v[:,2],-v[:,1]],1)
S=pickle.load(open('sailor.pkl','rb')); B=pickle.load(open('boat.pkl','rb')); K=pickle.load(open('rocks.pkl','rb')); U=pickle.load(open('ruins.pkl','rb')); M={}
C=dict(robe=(.050,.105,.300),hood=(.042,.090,.262),wrap=(.62,.085,.032),head=(.16,.075,.042),belt=(.17,.065,.026),handL=(.20,.095,.05),handR=(.20,.095,.05),boot0=(.075,.036,.02),boot1=(.075,.036,.02))
def join(L): v=[];f=[];c=[];n=0
def join(L):
    v,f,c,n=[],[],[],0
    for a,b,d in L: v.append(a);f.append(b+n);c.append(np.broadcast_to(np.asarray(d,np.float32),a.shape));n+=len(a)
    return np.vstack(v),np.vstack(f),np.vstack(c)
L=[]
for k,(v,f) in S.items():
    v=G(v); c=np.tile(np.array(C[k],np.float32),(len(v),1))
    if k=='robe': e=np.clip((.33-v[:,1])/.10,0,1)[:,None]; c=c*(1-.45*e)+np.array([.30,.17,.09])*.45*e # dust at the hem
    if k=='hood': c=np.where(((v[:,1]<1.272)&(v[:,1]>1.0))[:,None],np.array([.40,.20,.07],np.float32),c)
    L.append((v,f,c))
M['sailor']=(*join(L),1,.35); M['boat']=(*join([B['hull'],B['rope'],B['soft']]),1,.5); M['mast']=(*B['mast'],0,1); M['flame']=(*B['glow'],0,1); M['palm']=(*B['palm'],1,3); M['tent']=(*B['tent'],1,3)
for k,(v,f) in K.items(): M[k]=(G(v),f,np.ones((len(v),3)),1,.6)
for k,(v,f) in U.items(): M[k]=(G(v),f,np.ones((len(v),3)),1,5)
rng=np.random.default_rng(1); D=rng.normal(size=(96,3)); D/=np.linalg.norm(D,axis=1)[:,None]; blob=[];off=0;head={};tris=0
from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
for k,(v,f,c,ao,reach) in M.items():
    v=np.asarray(v,np.float32); 
    if k in('palm','tent'): f=f.copy()
    m=trimesh.Trimesh(v,f,process=False); fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); n=np.zeros_like(v); [np.add.at(n,f[:,i],fn) for i in range(3)]; n/=np.linalg.norm(n,axis=1)[:,None]+1e-12
    if k in S or k in('sailor',) or k in K or k in U:
        pos=k; vol=np.einsum('ij,ij->i',v[f[:,0]],np.cross(v[f[:,1]],v[f[:,2]])).sum()
        if vol<0: f=f[:,::-1]; n=-n; print('flipped',k)
    a=np.ones(len(v))
    if ao:
        s=np.zeros(len(v)); w=np.zeros(len(v)); R=RI(m); up=max(.002,reach*.004); 
        for d in D:
            cs=n@d; o=cs>.05; idx=np.where(o)[0]; hit=R.intersects_location if 0 else None; loc,ri,_=R.intersects_location(v[idx]+n[idx]*up+d*up,np.tile(d,(len(idx),1)),multiple_hits=False); dist=np.full(len(idx),1e9); dist[ri]=np.linalg.norm(loc-v[idx][ri],axis=1); s[idx]+=cs[idx]*np.clip(dist/reach,0,1)**.7; w[idx]+=cs[idx]
        a=(s/np.maximum(w,1e-6))**(.5 if k=='sailor' else 1); 
    lo,hi=v.min(0),v.max(0); q=((v-lo)/(hi-lo+1e-9)*65535+.5).astype(np.uint16); nn=np.c_[(n*127).round(),np.zeros(len(n))].astype(np.int8); cc=np.c_[np.sqrt(np.clip(c,0,1))*255,a*255].round().astype(np.uint8); ix=f.astype(np.uint16 if len(v)<65536 else np.uint32).ravel()
    q=np.c_[q,np.zeros(len(q),np.uint16)]; parts=[q.tobytes(),nn.tobytes(),cc.tobytes(),ix.tobytes()]; parts[3]+=b'\0'*(-len(parts[3])%4); head[k]=dict(at=off,n=len(v),i=ix.size,lo=[round(float(x),4) for x in lo],hi=[round(float(x),4) for x in hi]); 
    if len(v)>=65536: raise SystemExit('big')
    for p in parts: blob.append(p); off+=len(p)
    tris+=len(f); print(k,len(v),len(f),'ao',a.mean().round(2))
b=b''.join(blob); open(__import__('os').path.join(__import__('os').environ.get('GAME','.'),'models.js'),'w').write('// Sculpted with sculpt.py (signed distance fields and Blender cloth). For each model: positions (16 bit), normals, colour with stored shade, triangles.\nexport const HEAD = '+json.dumps(head)+';\nexport const DATA = "'+base64.b64encode(b).decode()+'";\n'); print('MB',len(b)/1e6,tris)
