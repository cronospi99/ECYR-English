#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define N 1024
static float h[N*N],t[N*N]; static unsigned s=7; static float R(){s^=s<<13;s^=s>>17;s^=s<<5;return s/4294967296.f;}
int main(){ for(int i=0;i<N*N;i++)h[i]=R()*.6f;
 for(int k=0;k<1500;k++){ memcpy(t,h,sizeof h);
  for(int y=0;y<N;y++)for(int x=0;x<N;x++){int i=y*N+x; float gx=h[y*N+((x+1)&1023)]-h[y*N+((x+1023)&1023)]; float q=.11f*(1.f+1.4f*fmaxf(-.6f,fminf(gx*.5f,.8f))); if(q<0)q=0; float L=9.f+1.9f*h[i]+(R()-.5f)*3.f; if(L<1)L=1; int l=(int)(L+R()); int yy=(y+(int)((R()-.5f)*3.f)+N)&1023; t[i]-=q; t[yy*N+((x+l)&1023)]+=q; }
  for(int y=0;y<N;y++){int a=((y+1)&1023)*N,b=((y+1023)&1023)*N,c=y*N; for(int x=0;x<N;x++){int e=(x+1)&1023,w=(x+1023)&1023; float n4=(t[c+e]+t[c+w]+t[a+x]+t[b+x])/6.f+(t[a+e]+t[a+w]+t[b+e]+t[b+w])/12.f; h[c+x]=t[c+x]+.34f*(n4-t[c+x]); }}
 } fwrite(h,4,N*N,stdout); }
