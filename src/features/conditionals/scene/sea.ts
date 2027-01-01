/* What is behind the glass: a sea with light shafts, a city of our own that somebody
   lives in, and fish. All of it is painted on the window panes, in three layers that
   slide with the view, so it costs one draw and no geometry.

   Who lives there: windows that go on and off, lifts that climb the towers, beacons
   on the needles, a lighthouse, a tram inside a glass tube, small submarines between
   the streets and bubbles from the vents. Everything that moves does a whole number
   of turns every WAVE_PERIOD, so the clock can start again without a jump. */
import * as THREE from 'three';
import type { Uniforms } from './materials';
import { WAVE_PERIOD } from './waves';

/** 1 = less motion: nothing travels, lights only fade. Shared by every window, so it survives a change of quality.
    It starts with what the system asks for; a scene with its own switch writes it. */
export const seaCalm = { value: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0 };

export function seaMaterial(u: Uniforms, fine: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uCalm: seaCalm },
    side: THREE.DoubleSide, defines: { PERIOD: WAVE_PERIOD.toFixed(1), ...(fine ? { FINE: '' } : {}) },
    vertexShader: 'varying vec3 vP,vN; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: /* glsl */ `
uniform float uTime,uCalm; uniform sampler2D uFoamTex; varying vec3 vP,vN;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float turn(float n){ return fract(uTime*n/PERIOD); } // n whole turns per period
float wave(float n, float at){ return sin(6.2831853*(turn(n)+at)); }
// a small light r wide, always with a pixel of fall-off: hard little squares come out of the edge smoothing as crosses
float soft(float d, float r, float px){ return smoothstep(r+px*.9,r-min(px*.9,r),d); }
// a street of stepped towers with needles: returns how solid it is, how lit its windows are, and its moving lights
vec3 city(vec2 p, float w, float seed, float tall, float px){
  float id=floor(p.x/w), a=h1(id+seed), b=h1(id*1.7+seed+9.), x=(fract(p.x/w)-.5-.12*(b-.5))*w, top=tall*(.42+.58*a*a), k=p.y/top;
  // set back three or four times, each tier with its own ledge
  float q1=.40+.14*b, q2=q1+.20, q3=q2+.15+.05*a, wide=w*(.25+.13*b)*(k<q1?1.:k<q2?.76:k<q3?.52:.30);
  float solid=smoothstep(px,-px,abs(x)-wide)*smoothstep(px,-px,p.y-top);
  float up=(p.y-top)/(top*(.16+.22*b)); // the needle thins out upwards
  float needle=smoothstep(px,-px,abs(x)-.13*(1.-up))*step(0.,up)*step(up,1.)*step(.25,a), crown=smoothstep(px,-px,abs(x)-.26)*step(abs(up-.06),.06)*step(.25,a);
  float body=max(solid,max(needle,crown));
  vec2 g=vec2(x/.27,p.y/.40), c=floor(g), f=abs(fract(g)-.5); float r=h2(c+id*13.+seed), floorOn=h1(c.y*3.1+id*7.+seed);
  // one window in three is somebody's: it goes on and off in its own time, with a soft fade
  float who=h2(c*1.3+id*5.+seed*3.), n=18.+floor(fract(who*97.)*42.), at=turn(1.)*n+who*61., e0=mod(floor(at),n), e1=mod(e0+1.,n), want=.60+.34*floorOn;
  float lit=step(want,r); lit=mix(lit,mix(step(.52,h2(c+e0*1.7+id)),step(.52,h2(c+e1*1.7+id)),smoothstep(.94,1.,fract(at))),step(.68,who)*step(.45,r));
  float kc=(c.y+.5)*.40/top, hc=.17/top; // only whole windows: none cut by a corner or a ledge
  float pane=soft(f.x*.27,.081,px)*soft(f.y*.40,.122,px)*(1.-1.4*dot(f,f))*step(abs(c.x+.5)*.27+.12,w*(.25+.13*b)*(kc+hc<q1?1.:kc+hc<q2?.76:.52))*step(kc+hc,q3)*(1.-step(abs(kc-q1),hc)-step(abs(kc-q2),hc)), on=lit*(.45+.9*h2(c*1.7+seed))*pane;
  float ledge=(1.-smoothstep(0.,.05+px,min(abs(k-q1),min(abs(k-q2),abs(k-q3)))*top))*.22*step(.55,b); // lit cornices on some of them
  // a lift on the outside of some towers, and a slow beacon on the needles
  float s=min(.86*w*(.25+.13*b)*.52,.9)*(b>.5?1.:-1.), v=fract(turn(18.+floor(a*12.))+b), ride=mix(smoothstep(.04,.46,v)-smoothstep(.54,.96,v),.35,uCalm), rail=smoothstep(.05+px,.02,abs(x-s))*step(k,q3);
  float cab=soft(abs(x-s),.10,px)*soft(abs(p.y-top*(.10+(q3-.16)*ride)),.15,px);
  float has=step(.30,fract(a*7.3)), lamp=exp(-dot(vec2(x,p.y-top*(1.16+.22*b)),vec2(x,p.y-top*(1.16+.22*b)))/(.018+px*px*2.))*step(.25,a)*(.35+.65*mix(pow(.5+.5*wave(100.+floor(b*40.),a),3.),.6,uCalm));
  return vec3(body,max(on,ledge)*solid*clamp(.13/px,.12,1.),(cab*1.15+rail*.10)*has*solid*clamp(.16/px,.15,1.)+lamp*1.5);
}
// a small copper submarine, one every 'gap' metres of its lane; 'laps' is how many cross in a period (five different ones)
void boat(inout vec3 c, vec2 p, float gap, float laps, float dir, float y, float size, vec3 dark, float shine, float px){
  if(shine<=0.) return; p.x=p.x*dir-turn(1.)*laps*gap; float id=mod(floor(p.x/gap),5.), k=h1(id+y); vec2 e=vec2((fract(p.x/gap)-.5)*gap+4.*(k-.5),p.y-y-.7*(h1(id*3.+y)-.5)-.10*wave(60.+floor(k*30.),k))/(size*(.8+.4*k)); px/=size;
  float ahead=e.x-.50; if(abs(e.y)>1.6||e.x<-2.2||ahead>4.5) return;
  float beam=step(0.,ahead)*exp(-pow((e.y+.05*ahead)/(.05+.17*ahead),2.))*exp(-ahead*.75)*smoothstep(0.,.10,ahead+.06); c+=vec3(.30,.42,.32)*beam*shine*.62;
  float round=e.x>0.?e.x/.52:e.x/.62, hull=smoothstep(px,-px,abs(e.y)-.185*sqrt(max(0.,1.-round*round)))*step(abs(round),1.), dome=smoothstep(px,-px,length((e-vec2(.06,.17))*vec2(1.,1.25))-.12);
  float fin=smoothstep(px,-px,abs(e.y)-.20*smoothstep(-.34,-.62,e.x))*step(-.64,e.x)*step(e.x,-.34), body=max(hull,max(dome,fin));
  vec3 skin=dark+vec3(.10,.17,.15)*smoothstep(.0,.24,e.y)*shine+vec3(.13,.062,.022)*smoothstep(.10,-.16,e.y)*shine; c=mix(c,skin,body*.94);
  vec2 w=vec2(mod(e.x+.27,.21)-.105,e.y-.015); float port=exp(-dot(w,w)/(.0017+px*px*.35))*step(-.27,e.x)*step(e.x,.36), nose=exp(-dot(e-vec2(.50,-.01),e-vec2(.50,-.01))/(.004+px*px));
  c+=vec3(1.35,.86,.32)*port*shine*clamp(.10/px,.3,1.)+vec3(1.10,1.10,.72)*nose*shine;
  float wash=step(e.x,-.6)*exp(-pow(e.y/(.05-.07*(e.x+.6)),2.))*exp((e.x+.6)*1.7); c+=vec3(.10,.20,.18)*wash*shine*(.6+.4*sin(e.x*17.+e.y*31.+6.2831853*turn(420.)));
}
// bubbles that leave a vent and open out as they climb
float vent(vec2 p, float foot, float px){
  float up=p.y-foot; if(up<0.||abs(p.x)>1.2||up>7.) return 0.; float wide=.10+.07*up; vec2 g=vec2((p.x+.06*wave(150.,up*.3))/wide,up*3.2-turn(1.)*480.), id=vec2(floor(g.x),mod(floor(g.y),480.)); if(abs(id.x+.5)>2.) return 0.;
  float r=h2(id+foot*7.); vec2 o=fract(g)-.5; o.x+=(r-.5)*.5; o.x*=wide*3.2; float R=.10+.20*h1(r*9.), l=length(o)/R; return step(.52,r)*(smoothstep(1.,.75,l)*smoothstep(.25,.9,l)+.25*smoothstep(1.,.6,l))*smoothstep(7.,3.,up)*smoothstep(0.,.5,up)*clamp(.07/px,0.,1.);
}
void main(){
  vec3 r=normalize(vP-cameraPosition); bool side=abs(vN.x)>.5;
  float along=side?abs(r.x):abs(r.z); vec2 q=side?vec2(vP.z,vP.y):vec2(vP.x,vP.y), d=side?vec2(r.z,r.y)/along:vec2(r.x,r.y)/along;
  d.x=clamp(d.x,-3.5,3.5); d.y*=.16; float px=max(fwidth(q.x),fwidth(q.y))*1.2;
  float lift=side?1.:0., tall=side?1.:1.42, go=1.-uCalm; q.y+=lift*1.4; // the city's foot stays under the sill
  float v=clamp((q.y+d.y*8.)/12.,0.,1.), shift=side?(vP.x>0.?9.:21.):0.;
  vec3 c=mix(vec3(.018,.080,.092),vec3(.115,.385,.395),smoothstep(-.1,1.,v)); vec3 mist=c;
  c+=vec3(.10,.28,.27)*smoothstep(.62,1.1,v)*(.6+.4*texture2D(uFoamTex,q*.07+uTime*.01).r);
  vec2 p=q+d*46.; vec3 t=city(p*.62+vec2(0.,.4),4.2,31.,9.6*tall,px); c=mix(c,mist*.80+vec3(.006,.016,.016),t.x*.8); c+=vec3(.50,.38,.14)*t.y*.5; c+=vec3(.55,.46,.22)*t.z*.5;
  { // a lighthouse far away: its beam turns, so it grows to one side, looks at us and grows to the other
    vec2 e=q+d*38.-vec2(7.7+shift,7.0-lift*1.9); float a=turn(40.), s=sin(6.2831853*a), f=cos(6.2831853*a), far=e.x*sign(s), l=abs(far), reach=9.*abs(s)+.01;
    float stem=smoothstep(px,-px,abs(e.x)-.085-.035*max(-e.y,0.))*step(e.y,-.08), hat=smoothstep(px,-px,abs(e.x)-.20)*(step(abs(e.y+.17),.05)+step(abs(e.y-.17),.03)); c=mix(c,mist*.58,max(stem,hat)*.85);
    c+=vec3(.20,.30,.24)*go*step(0.,far)*exp(-pow((e.y-.03*far)/(.06+.085*l),2.))*exp(-l/reach)*smoothstep(0.,.25,abs(s))*.75;
    c+=vec3(.55,.60,.42)*(exp(-dot(e,e)/(.02+px*px))*.9+exp(-dot(e,e)*1.6)*.30*mix(pow(max(f,0.),6.),.3,uCalm)); }
  #ifdef FINE
    boat(c,q+d*34.+vec2(shift,0.),19.,15.,-1.,6.6-lift*1.5,.85,mist*.42,.62*go,px);
  #endif
  p=q+d*26.; t=city(p*.78,4.8,7.,8.6*tall,px); c=mix(c,mist*.36,t.x*.94); c+=vec3(1.10,.78,.28)*t.y*.72; c+=vec3(1.05,.86,.40)*t.z*.62;
  { // the tram: a glass tube on brackets and, inside, three lit carriages
    vec2 e=q+d*20.; float y=e.y-6.02+lift*1.9-.12*cos(e.x*.42), in1=smoothstep(px,-px,abs(y)-.17), wall=smoothstep(.030+px,.0,abs(abs(y)-.17)), rib=smoothstep(.05+px,.01,abs(fract(e.x/1.25)-.5)*1.25)*in1;
    c=mix(c,mist*.55+vec3(.010,.045,.040),in1*.62); c+=vec3(.10,.24,.20)*(wall*.75+rib*.35)*clamp(.05/px,.3,1.);
    float s=e.x+shift-turn(1.)*20.*23., m=(fract(s/23.)-.5)*23., car=step(abs(m),1.35)*go, cut=smoothstep(.02,.06+px,abs(fract(m/.9)-.5)*.9), seat=.62+.38*soft(abs(fract(m/.30)-.5)*.30,.090,px);
    c=mix(c,vec3(.050,.030,.014),car*cut*smoothstep(px,-px,abs(y)-.125)*.9); c+=vec3(1.25,.82,.32)*car*soft(abs(fract(m/.9)-.5)*-.9+.45,.36,px)*seat*soft(abs(y-.015),.070,px)*.85;
    c+=vec3(.50,.30,.10)*go*exp(-pow(y/.34,2.))*exp(-pow(max(abs(m)-1.2,0.)/.7,2.))*.30; }
  float high=1.; // two lanes, one over the other, for the price of one
  #ifdef FINE
    high=step(5.75-lift*1.55,q.y+d.y*15.);
  #endif
  boat(c,q+d*mix(14.,16.,high)+vec2(shift*(high*2.-1.),0.),mix(31.,25.,high),mix(15.,20.,high),high*2.-1.,mix(4.6-lift,6.85-lift*2.1,high),1.3,mist*.23,go,px);
  #ifdef FINE
    p=q+d*12.; t=city(p,6.6,63.,5.6*tall,px); c=mix(c,mist*.22+vec3(.002,.012,.013),t.x*.95); c+=vec3(1.35,.84,.28)*t.y*.80; c+=vec3(1.20,.92,.40)*t.z*.66;
    p=q+d*9.; c+=vec3(.22,.44,.40)*go*vent(p-vec2(p.x<.8-lift*3.5?-4.3+lift*2.:5.9-lift*9.,0.),2.3,px)*.75;
    for(int i=0;i<5;i++){ // a slow school of fish
      float k=float(i), sp=(6.+floor(2.5*h1(k+3.)))*34./PERIOD; vec2 f=vec2(mod(uTime*sp+k*5.3+h1(k)*9.,34.)-17.,5.2+1.1*h1(k+7.)+lift*.6+.25*wave(57.,k*.16)); if(side) f.x-=1.; vec2 e=(q+d*4.-f); float s=.55+.5*h1(k+1.); e/=s;
      float fish=smoothstep(.06,-.02,length(e*vec2(1.,3.4))-.42), tail=smoothstep(.05,-.02,abs(e.y)-.55*(-e.x-.34))*step(-.68,e.x)*step(e.x,-.34);
      c=mix(c,mist*.16,max(fish,tail)*.8*go); }
  #endif
  { float s1=q.x+d.x*30.-(q.y+d.y*30.)*.34+3.*wave(7.,0.), s2=q.x+d.x*30.+(q.y+d.y*30.)*.5-7.+2.*wave(5.,.32); // two slow beams from the city
    c+=vec3(.16,.24,.20)*(exp(-s1*s1*1.6)+.7*exp(-s2*s2*2.2))*smoothstep(0.,.9,v); }
  float a=q.x*.9-q.y*.42+d.x*3., shaft=pow(.5+.5*sin(a*1.1+wave(12.,0.)*1.2),3.)*.6+pow(.5+.5*sin(a*2.7+1.7-6.2831853*turn(11.)),4.)*.5;
  c+=vec3(.13,.31,.29)*shaft*smoothstep(.12,1.,v);
  vec2 g=(q+d*2.)*2.2+turn(1.)*vec2(66.,40.), cell=mod(floor(g),vec2(66.,40.)); float speck=h2(cell); c+=vec3(.2,.36,.34)*smoothstep(.10,.02,length(fract(g)-.2-.6*vec2(speck,h1(speck*7.))))*step(.72,speck)*.5;
  gl_FragColor=vec4(c*1.15,1.);
}`,
  });
}
