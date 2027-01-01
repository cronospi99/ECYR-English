import sys, json; from bands import load; from band import *
D=sys.argv[1]; T=json.load(open(D+'/tracks.json')); F={f: load(f'{D}/{f}.mp3') for f in T['files']}
def off(x): return (np.abs(x[:int(.25*SR)]).max(1).argmax()-int(T['click']*SR))
print('decoder offset (samples)', {f: int(off(x)) for f,x in F.items()})
for nm, l in T['loops'].items():
    n=int(round(l['beats']*SPB)); xs=[]
    for f in l['files']:
        x=F[f]; a=int(T['head']*SR)+off(x); z=x[a:a+n]; xs.append(z)
        j=np.vstack([z[-2000:],z[:2000]]); hp=filt(j,sos('high',5000)); e=np.abs(hp).max(1); ref=np.abs(filt(z[:SR*4],sos('high',5000))).max(1)
        # the file really repeats around the seam (what plays after the end equals the start)
        c=np.corrcoef(x[a+n:a+n+3000].ravel(), x[a:a+3000].ravel())[0,1]
        print(nm,f,'step at seam',round(float(np.abs(z[0]-z[-1]).max()),4),'typical step',round(float(np.abs(np.diff(z[:SR],axis=0)).max()),4),'HF at seam',round(float(e[1990:2010].max()),3),'max HF',round(float(ref.max()),3),'repeat corr',round(float(c),4))
    s=sum(xs); print(nm,'LUFS',round(lufs(s),1),'true peak dB',round(20*np.log10(peak_tp(s)),1),'per 8 bars',[round(lufs(s[i:i+int(32*SPB)]),1) for i in range(0,n-100,int(32*SPB))])
    if len(xs)>1: print('  tune over groove dB, 1-4 kHz', round(10*np.log10((filt(xs[1],sos('high',1000),sos('low',4000))**2).mean()/(filt(xs[0],sos('high',1000),sos('low',4000))**2).mean()),1))
for g in ('shots','fx'):
    for nm,s in T[g].items():
        x=F[s.get('file','show')]; o=off(x); a=int(s['at']*SR)+o; z=x[a:a+int(s['dur']*SR)]; pad=np.vstack([z,np.zeros((SR//2,2))]); L=lufs(pad,False); print(nm.ljust(11),'dur',s['dur'],'mom',round(L.max(),1),'peak',round(20*np.log10(peak_tp(z)),1),'end',round(20*np.log10(np.abs(z[-400:]).max()+1e-6)))
z=F['show']; s=T['shots']['suspense']; a=int(s['at']*SR)+off(z); print('suspense level per 0.1 s', [round(20*np.log10(np.sqrt((z[a+int(i*.1*SR):a+int((i+1)*.1*SR)]**2).mean())+1e-6)) for i in range(15)])
