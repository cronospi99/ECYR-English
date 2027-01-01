/* What is behind the glass: a sea with light shafts, a city of our own and fish.
   All of it is painted on the window panes, in three layers that slide with the
   view, so it costs one draw and no geometry. */
import * as THREE from 'three';
import type { Uniforms } from './materials';

export function seaMaterial(u: Uniforms, fine: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex },
    side: THREE.DoubleSide, defines: fine ? { FINE: '' } : {},
    vertexShader: 'varying vec3 vP,vN; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: /* glsl */ `
uniform float uTime; uniform sampler2D uFoamTex; varying vec3 vP,vN;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
// a street of stepped towers: returns how solid it is and how lit its windows are
vec2 city(vec2 p, float w, float seed, float tall, float px){
  float id=floor(p.x/w), x=(fract(p.x/w)-.5)*w, a=h1(id+seed), b=h1(id*1.7+seed+9.);
  float half_=w*(.24+.16*b), top=tall*(.38+.62*a*a), y=p.y;
  float step1=step(top*.72,y)*.26+step(top*.88,y)*.24, wide=half_*(1.-step1);
  float body=smoothstep(px,-px,abs(x)-wide)*smoothstep(px,-px,y-top);
  float spire=smoothstep(px,-px,abs(x)-.10-.12*step(y,top*1.10))*smoothstep(px,-px,y-top*(1.12+.25*b)); body=max(body,spire*step(.35,a));
  vec2 g=vec2(x/.44,y/.62), c=floor(g), f=abs(fract(g)-.5); float on=step(.70,h2(c+id*13.+seed))*smoothstep(.30,.16,f.x)*smoothstep(.36,.22,f.y)*step(abs(x),wide-.18)*step(y,top-.4);
  float crown=step(top*.93,y)*step(y,top*.95)*step(abs(x),wide)*.8*step(.5,b);
  return vec2(body,max(on,crown)*body*clamp(.22/px,.15,1.));
}
void main(){
  vec3 r=normalize(vP-cameraPosition); bool side=abs(vN.x)>.5;
  float along=side?abs(r.x):abs(r.z); vec2 q=side?vec2(vP.z,vP.y):vec2(vP.x,vP.y), d=side?vec2(r.z,r.y)/along:vec2(r.x,r.y)/along;
  d.x=clamp(d.x,-3.5,3.5); d.y*=.16; float px=max(fwidth(q.x),fwidth(q.y))*1.2;
  float lift=side?1.:0., tall=side?1.:1.42; q.y+=lift*1.4; // the city's foot stays under the sill
  float v=clamp((q.y+d.y*8.)/12.,0.,1.);
  vec3 c=mix(vec3(.018,.080,.092),vec3(.115,.385,.395),smoothstep(-.1,1.,v)); vec3 mist=c;
  c+=vec3(.10,.28,.27)*smoothstep(.62,1.1,v)*(.6+.4*texture2D(uFoamTex,q*.07+uTime*.01).r);
  vec2 p=q+d*46.; vec2 t=city(p*.62+vec2(0.,.4),4.2,31.,9.6*tall,px); c=mix(c,mist*.74,t.x*.75); c+=vec3(.50,.38,.14)*t.y*.5;
  p=q+d*26.; t=city(p*.78,4.8,7.,8.6*tall,px); c=mix(c,mist*.46,t.x*.9); c+=vec3(1.10,.78,.28)*t.y*.72;
  #ifdef FINE
    p=q+d*12.; t=city(p,6.6,63.,5.6*tall,px); c=mix(c,mist*.22+vec3(.002,.012,.013),t.x*.95); c+=vec3(1.35,.84,.28)*t.y*.80;
    for(int i=0;i<5;i++){ // a slow school of fish
      float k=float(i), sp=.35+.12*h1(k+3.); vec2 f=vec2(mod(uTime*sp+k*5.3+h1(k)*9.,34.)-17.,5.2+1.1*h1(k+7.)+lift*.6+.25*sin(uTime*.6+k)); if(side) f.x-=1.; vec2 e=(q+d*4.-f); float s=.55+.5*h1(k+1.); e/=s;
      float fish=smoothstep(.06,-.02,length(e*vec2(1.,3.4))-.42), tail=smoothstep(.05,-.02,abs(e.y)-.55*(-e.x-.34))*step(-.68,e.x)*step(e.x,-.34);
      c=mix(c,mist*.16,max(fish,tail)*.8); }
  #endif
  float a=q.x*.9-q.y*.42+d.x*3., shaft=pow(.5+.5*sin(a*1.1+sin(uTime*.13)*1.2),3.)*.6+pow(.5+.5*sin(a*2.7+1.7-uTime*.11),4.)*.5;
  c+=vec3(.10,.26,.25)*shaft*smoothstep(.12,1.,v);
  vec2 g=(q+d*2.+vec2(uTime*.05,uTime*.03))*2.2, cell=floor(g); float speck=h2(cell); c+=vec3(.2,.36,.34)*smoothstep(.10,.02,length(fract(g)-.2-.6*vec2(speck,h1(speck*7.))))*step(.72,speck)*.5;
  gl_FragColor=vec4(c*1.15,1.);
}`,
  });
}
