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
// a street of stepped towers with needles: returns how solid it is and how lit its windows are
vec2 city(vec2 p, float w, float seed, float tall, float px){
  float id=floor(p.x/w), a=h1(id+seed), b=h1(id*1.7+seed+9.), x=(fract(p.x/w)-.5-.12*(b-.5))*w, top=tall*(.42+.58*a*a), k=p.y/top;
  // set back three or four times, each tier with its own ledge
  float q1=.40+.14*b, q2=q1+.20, q3=q2+.15+.05*a, wide=w*(.25+.13*b)*(k<q1?1.:k<q2?.76:k<q3?.52:.30);
  float solid=smoothstep(px,-px,abs(x)-wide)*smoothstep(px,-px,p.y-top);
  float up=(p.y-top)/(top*(.16+.22*b)); // the needle thins out upwards
  float needle=smoothstep(px,-px,abs(x)-.13*(1.-up))*step(0.,up)*step(up,1.)*step(.25,a), crown=smoothstep(px,-px,abs(x)-.26)*step(abs(up-.06),.06)*step(.25,a);
  float body=max(solid,max(needle,crown));
  vec2 g=vec2(x/.27,p.y/.40), c=floor(g), f=abs(fract(g)-.5); float r=h2(c+id*13.+seed), floorOn=h1(c.y*3.1+id*7.+seed);
  float on=step(.60+.34*floorOn,r)*(.45+.9*h2(c*1.7+seed))*smoothstep(.34,.18,f.x)*smoothstep(.36,.20,f.y)*step(abs(x),wide-.10)*step(k,q3+.06);
  float ledge=(1.-smoothstep(0.,.05+px,min(abs(k-q1),min(abs(k-q2),abs(k-q3)))*top))*.22*step(.55,b); // lit cornices on some of them
  return vec2(body,max(on,ledge)*solid*clamp(.13/px,.12,1.));
}
void main(){
  vec3 r=normalize(vP-cameraPosition); bool side=abs(vN.x)>.5;
  float along=side?abs(r.x):abs(r.z); vec2 q=side?vec2(vP.z,vP.y):vec2(vP.x,vP.y), d=side?vec2(r.z,r.y)/along:vec2(r.x,r.y)/along;
  d.x=clamp(d.x,-3.5,3.5); d.y*=.16; float px=max(fwidth(q.x),fwidth(q.y))*1.2;
  float lift=side?1.:0., tall=side?1.:1.42; q.y+=lift*1.4; // the city's foot stays under the sill
  float v=clamp((q.y+d.y*8.)/12.,0.,1.);
  vec3 c=mix(vec3(.018,.080,.092),vec3(.115,.385,.395),smoothstep(-.1,1.,v)); vec3 mist=c;
  c+=vec3(.10,.28,.27)*smoothstep(.62,1.1,v)*(.6+.4*texture2D(uFoamTex,q*.07+uTime*.01).r);
  vec2 p=q+d*46.; vec2 t=city(p*.62+vec2(0.,.4),4.2,31.,9.6*tall,px); c=mix(c,mist*.80+vec3(.006,.016,.016),t.x*.8); c+=vec3(.50,.38,.14)*t.y*.5;
  p=q+d*26.; t=city(p*.78,4.8,7.,8.6*tall,px); c=mix(c,mist*.36,t.x*.94); c+=vec3(1.10,.78,.28)*t.y*.72;
  #ifdef FINE
    p=q+d*12.; t=city(p,6.6,63.,5.6*tall,px); c=mix(c,mist*.22+vec3(.002,.012,.013),t.x*.95); c+=vec3(1.35,.84,.28)*t.y*.80;
    for(int i=0;i<5;i++){ // a slow school of fish
      float k=float(i), sp=.35+.12*h1(k+3.); vec2 f=vec2(mod(uTime*sp+k*5.3+h1(k)*9.,34.)-17.,5.2+1.1*h1(k+7.)+lift*.6+.25*sin(uTime*.6+k)); if(side) f.x-=1.; vec2 e=(q+d*4.-f); float s=.55+.5*h1(k+1.); e/=s;
      float fish=smoothstep(.06,-.02,length(e*vec2(1.,3.4))-.42), tail=smoothstep(.05,-.02,abs(e.y)-.55*(-e.x-.34))*step(-.68,e.x)*step(e.x,-.34);
      c=mix(c,mist*.16,max(fish,tail)*.8); }
  #endif
  { float s1=q.x+d.x*30.-(q.y+d.y*30.)*.34+3.*sin(uTime*.07), s2=q.x+d.x*30.+(q.y+d.y*30.)*.5-7.+2.*sin(uTime*.05+2.); // two slow beams from the city
    c+=vec3(.16,.24,.20)*(exp(-s1*s1*1.6)+.7*exp(-s2*s2*2.2))*smoothstep(0.,.9,v); }
  float a=q.x*.9-q.y*.42+d.x*3., shaft=pow(.5+.5*sin(a*1.1+sin(uTime*.13)*1.2),3.)*.6+pow(.5+.5*sin(a*2.7+1.7-uTime*.11),4.)*.5;
  c+=vec3(.13,.31,.29)*shaft*smoothstep(.12,1.,v);
  vec2 g=(q+d*2.+vec2(uTime*.05,uTime*.03))*2.2, cell=floor(g); float speck=h2(cell); c+=vec3(.2,.36,.34)*smoothstep(.10,.02,length(fract(g)-.2-.6*vec2(speck,h1(speck*7.))))*step(.72,speck)*.5;
  gl_FragColor=vec4(c*1.15,1.);
}`,
  });
}
