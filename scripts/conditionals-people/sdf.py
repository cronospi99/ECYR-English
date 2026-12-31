# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
# SPDX-License-Identifier: MIT
# id: er-5c360d91
import numpy as np
from skimage.measure import marching_cubes
V=lambda *a:np.array(a,float)
def grid(lo,hi,h):
    ax=[np.arange(l,u+h,h,dtype=np.float32) for l,u in zip(lo,hi)]; return ax,np.stack(np.meshgrid(*ax,indexing='ij'),-1)
def cap(p,a,b,r0,r1=None):
    r1=r0 if r1 is None else r1; a=np.asarray(a,np.float32); b=np.asarray(b,np.float32); d=b-a; t=np.clip(((p-a)@d)/max(d@d,1e-9),0,1); return np.linalg.norm(p-a-t[...,None]*d,axis=-1)-(r0+(r1-r0)*t)
def ell(p,c,r): r=np.asarray(r,np.float32); q=(p-np.asarray(c,np.float32)); k=np.linalg.norm(q/r,axis=-1); k2=np.linalg.norm(q/(r*r),axis=-1); return k*(k-1)/np.maximum(k2,1e-6)
def box(p,c,b,r=.0): q=np.abs(p-np.asarray(c,np.float32))-np.asarray(b,np.float32)+r; return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def su(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def ss(a,b,k): return -su(-a,b,k)
def mesh(ax,d,h):
    v,f,_,_=marching_cubes(d,0,spacing=(h,)*3); return v+np.array([a[0] for a in ax]),f[:,::-1]
