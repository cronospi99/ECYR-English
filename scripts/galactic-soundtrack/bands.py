import sys, subprocess, numpy as np
from band import *
def load(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar','44100','-'],capture_output=True).stdout,np.float32).reshape(-1,2).astype(float)
E_=[20,60,120,250,500,1000,2000,4000,8000,16000]
if __name__ == "__main__":
  for f in sys.argv[1:]:
      x=load(f); m=x.mean(1); w=signal.welch(m,SR,nperseg=8192); tot=w[1].sum(); r=[round(10*np.log10(w[1][(w[0]>=a)&(w[0]<b)].sum()/tot+1e-12),1) for a,b in zip(E_,E_[1:])]
      side=10*np.log10(((x[:,0]-x[:,1])**2).mean()/((x[:,0]+x[:,1])**2).mean()+1e-9); print(f.split('/')[-1][:22].ljust(23),'LUFS',round(lufs(x),1),'crest',round(20*np.log10(abs(x).max()/np.sqrt((x**2).mean())),1),'side',round(side,1),dict(zip(E_,r)))
  