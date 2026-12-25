# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
# SPDX-License-Identifier: MIT
# id: er-5c360d91
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
import os; OUT=os.environ.get('GAME','.')+'/'
def sp(n,b,seed,hi=1e9): # tileable noise with a power spectrum
    r=np.random.default_rng(seed); f=np.fft.fftfreq(n)*n; k=np.hypot(f[:,None],f[None]); k[0,0]=1; a=k**-b*(k<hi); a[0,0]=0; x=np.fft.ifft2(np.fft.fft2(r.normal(size=(n,n)))*a).real; return x/x.std()
def pack(h,k,name,q=92,third=None): # slope in red and green, height in blue
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5*k; H=(h-np.percentile(h,.5))/(np.percentile(h,99.5)-np.percentile(h,.5)) if third is None else third
    print(name,'slope',np.abs(gx).mean(),np.abs(gx).max()); a=np.stack([gx*.5+.5,gy*.5+.5,H],-1); Image.fromarray((a.clip(0,1)*255+.5).astype(np.uint8)).save(OUT+name+'.webp',quality=q,method=6)
h=np.fromfile('ripple.raw',np.float32).reshape(1024,1024); h-=h.mean(); h/=h.std(); F=np.fft.rfft(h-G(h,2,mode='wrap'),axis=1); h=G(h,.9,mode='wrap')+.35*sp(1024,2.2,3); pack(h,1.0,'sand')
g=sp(512,.55,5); g=np.maximum(g,-.4)+.8*np.maximum(sp(512,.9,6)-1,0); pack(G(g,.6,mode='wrap'),.55,'grain')
n=1024; from scipy.spatial import cKDTree; r=np.random.default_rng(4); yy,xx=np.mgrid[:n,:n]; w1,w2=sp(n,2.4,8)*14,sp(n,2.4,9)*14
def vor(m,seed,sy):
    c=np.random.default_rng(seed).uniform(0,1,(m,2)); C=np.vstack([c+[i,j] for i in(-1,0,1) for j in(-1,0,1)])*[n,n*1]; o=np.tile(np.random.default_rng(seed+1).uniform(-1,1,m),9); T=np.tile(np.random.default_rng(seed+2).normal(0,1,(m,2)),(9,1)); q=np.stack([(xx+w1),(yy+w2)],-1).reshape(-1,2); k=np.array([1,sy]); d,i=cKDTree(C*k).query(q*k,k=2,workers=-1); cell=n/np.sqrt(m); return (o[i[:,0]]+((q-C[i[:,0]])*T[i[:,0]]).sum(1)/cell*.9).reshape(n,n),np.exp(-((d[:,1]-d[:,0])/cell/.06)**2).reshape(n,n)
a,ga=vor(46,1,2.4); b,gb=vor(420,5,1.8); H=1.1*a+.5*b-1.6*ga-.6*gb+.7*sp(n,1.9,11)+.22*sp(n,1.0,12); H=G(H,.8,mode='wrap'); pack(H,1.1,'stone',90)
m=256; y,x=np.mgrid[:m,:m]; p=16; over=((x//(p//2)+y//(p//2))%2); u=np.abs(np.sin(np.pi*x/(p/2))); v=np.abs(np.sin(np.pi*y/(p/2))); W=np.where(over==0,u*(.6+.4*v),v*(.6+.4*u))+.12*sp(m,.7,2); pack(G(W,.8,mode='wrap'),1.6,'weave')
# puffs of dust: little clouds, lit from one side and from above, 4x4 on one sheet
S=256; sheet=np.zeros((1024,1024,4),np.float32); from scipy.ndimage import zoom
for k in range(16):
    r=np.random.default_rng(50+k); M=96; ax=np.linspace(-1,1,M); X,Y,Z=np.meshgrid(ax,ax,ax,indexing='ij'); d=np.zeros((M,)*3,np.float32)
    for c,am in((5,1.),(9,.6),(18,.36),(34,.2)): d+=am*zoom(r.uniform(-1,1,(c,)*3).astype(np.float32),M/c,order=3)[:M,:M,:M]
    R=np.sqrt(X**2*(1.1+.2*r.random())+Y**2*(1.2+.4*r.random())+Z**2*1.2); D=np.clip((.72-R)*2.4+d*.62,0,1)**1.1*np.clip((1-R)*6,0,1); st=2/M
    side=np.exp(-np.cumsum(D[::-1],0)[::-1]*st*3.2); topl=np.exp(-np.cumsum(D[:,::-1],1)[:,::-1]*st*3.2); T=np.exp(-np.cumsum(D,2)*st*5.5); w=D*T*st*5.5; A=1-T[...,-1]; s1=(w*side).sum(2)/np.maximum(w.sum(2),1e-4); s2=(w*topl).sum(2)/np.maximum(w.sum(2),1e-4); img=np.stack([s1,s2,A*0+1,A],-1).transpose(1,0,2)[::-1]; img=np.stack([zoom(img[...,i],S/M,order=1) for i in range(4)],-1); sheet[k//4*S:k//4*S+S,k%4*S:k%4*S+S]=img
Image.fromarray((sheet.clip(0,1)*255).astype(np.uint8)).save(OUT+'puffs.webp',quality=86,method=6)
