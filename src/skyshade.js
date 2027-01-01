// The shaders behind the Weather section: the mountain from above the Jordanelle under the sky of any hour. How its two pictures were made: tools/map/view.
/** What the pictures cover: compass degrees from left to right, and heights from bottom to top (degrees above the eye). */
export const VIEW = { a0: 206, a1: 304, lo: -11, hi: 9.5, suns: [90, 115, 140, 165, 190, 215, 240, 270], eye: 2082 };

export const VS = `in vec2 aP;void main(){gl_Position=vec4(aP,0.,1.);}`;
export const FS = `precision highp float;
out vec4 o;
uniform sampler2D uA,uB,uN;
uniform vec3 uRes;    // width and height in css pixels, and real pixels per css pixel
uniform vec3 uLook;   // the compass direction in the middle, css pixels per degree, css pixels from the top down to the horizon
uniform vec2 uSun;    // compass direction and height of the sun, degrees
uniform vec3 uSunC,uTop,uMid,uHor,uGlow,uAmb,uGray;
uniform vec4 uMoon;   // compass direction, height, share of its face that is lit, strength of its light
uniform vec4 uAir;    // clouds 0..1, thickness of falling snow in the air (per metre), cloud on the summit 0..1, how far the clouds have drifted
uniform vec4 uFall;   // snow, rain (0..1), wind across the picture (-1..1), seconds
uniform vec4 uLand;   // snow on the trees 0..1, snow on the ground 0..1, (unused), night 0..1
uniform vec4 uWords;  // where the words stand: middle and half size, css pixels
const float PI=3.14159265,D=PI/180.;
const vec2 AZ=vec2(${'206.'},${'304.'}),TN=vec2(${Math.tan((-11 * Math.PI) / 180).toFixed(6)},${Math.tan((9.5 * Math.PI) / 180).toFixed(6)});
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+1.7));}
float fine(float k,vec2 q){return texture(uA,vec2(q.x,(k+clamp(q.y,.003,.997))/7.)).r;}
float slow(float k,vec2 q){return texture(uB,vec2((mod(k,2.)+clamp(q.x,.001,.999))*.5,(floor(k*.5)+clamp(q.y,.006,.994))*.2)).r;}
float fbm(vec2 p){return texture(uN,p).r*.56+texture(uN,p*2.17+.31).r*.28+texture(uN,p*4.73+.77).r*.16;}
float tone1(float c){return clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);}
vec3 tone(vec3 c){return vec3(tone1(c.r),tone1(c.g),tone1(c.b));}
float span(float a){return mod(a+540.,360.)-180.;}
float thr(){return mix(.80,.30,pow(uAir.x,.85));}

/** A closed deck of cloud: dark overhead, lighter toward the horizon, with soft folds. Falling snow and a cloud on the summit fade into the same colour. */
vec3 deckAt(float az,float e){float a=(az-uLook.x)*D,h=1./(max(tan(e*D),0.)+.17);vec2 p=vec2(sin(a),cos(a))*h*.105+vec2(uAir.w,uAir.w*.17);float fold=fbm(p*vec2(.62,1.25)+.19);return uGray*(mix(1.06,.40,smoothstep(1.,24.,e))+.42*(fold-.44));}
/** 1 from the top down to the last line of the words, then fading out: the sky overhead is kept deep there. */
float aloft(vec2 px,float a,float b){float z=uWords.y+uWords.w;return 1.-smoothstep(z-a,z+b,px.y);}
float words(vec2 px,float a,float b){return smoothstep(a,b,length((px-uWords.xy)/max(uWords.zw,1.)));}
// ---- the sky behind everything: az in degrees, e the height in degrees
vec3 sky(float az,float e,vec2 px,out float veil){
  float t=clamp(e/30.,0.,1.),c=uAir.x;
  vec3 s=mix(uHor,uMid,smoothstep(.0,.30,t));s=mix(s,uTop,smoothstep(.16,.62,t));
  float da=span(az-uSun.x)*cos(uSun.y*D),de=e-uSun.y,up=e-max(uSun.y,0.),g=length(vec2(da*.72,up*(up>0.?2.5:1.5)));
  float calm=1.-.74*aloft(px,78.,62.);s+=uGlow*(exp(-pow(g/27.,1.25))*.80+exp(-pow(g/9.,1.15))*.50)*calm;
  // the moon, its bright side toward the sun
  vec2 m=vec2(span(az-uMoon.x)*cos(uMoon.y*D),e-uMoon.y);float ml=length(m);
  float disc=0.;if(uMoon.w>0.){vec2 to=normalize(vec2(span(uSun.x-uMoon.x),uSun.y-uMoon.y)+1e-4);float R=.62;vec2 q=m/R;float r2=dot(q,q);
    if(r2<1.3){float along=dot(q,to),across=dot(q,vec2(-to.y,to.x)),edge=sqrt(max(0.,1.-across*across)),k=1.-2.*uMoon.z;disc=smoothstep(1.08,.92,sqrt(r2))*smoothstep(-.10,.10,along-k*edge);disc*=.82+.18*fbm(q*.05+.4);}
    s+=vec3(.55,.66,.9)*uMoon.w*(exp(-ml/2.2)*.16+exp(-ml/9.)*.05);}
  // stars, more of them higher up
  float dark=uLand.w*uLand.w;if(dark>.05)for(int n=0;n<2;n++){float z=n==0?1.25:3.1,am=n==0?.34:.22;vec2 p=vec2(az,e)*z+float(n)*41.,i=floor(p),f=fract(p),r=h2(i);float b=h1(i+9.1),d=length((f-.15-.7*r)/z*uLook.y);if(b<am){float a=b/am;a=pow(a,7.);s+=mix(vec3(.72,.84,1.),vec3(1.,.90,.78),h1(i+3.3))*dark*(n==0?.045+.11*h1(i+5.7)+1.5*a:.035+.10*a)*smoothstep(n==0?.80+.75*a:.7,.1,d)*smoothstep(2.,15.,e)*(1.-.7*uMoon.w);}}
  veil=0.;
  if(c>.02){
    // clouds lie on a sheet overhead, so they crowd together toward the horizon
    float a=(az-uLook.x)*D,h=1./(max(tan(e*D),0.)+.17);vec2 p=vec2(sin(a),cos(a))*h*.105+vec2(uAir.w,uAir.w*.17);
    float gap=words(px,1.65,.25);
    float f=fbm(p)+.10*(texture(uN,p*9.7+.2).r-.5),th=thr(),sf=mix(.17,.30,c);
    // thin high cloud when there is little of it, heaps and sheets when there is more
    float ci=fbm(p*vec2(.45,1.9)+.37);f=mix(f,ci,smoothstep(.55,.15,c)*.75)-gap*mix(.26,.0,smoothstep(.62,.95,c));
    veil=smoothstep(th,th+sf,f)*mix(.72,1.,c);
    float sa=(uSun.x-uLook.x)*D;vec2 sp=vec2(sin(sa),cos(sa))/(max(tan(max(uSun.y,1.)*D),0.)+.17)*.105-(p-vec2(uAir.w,uAir.w*.17));vec2 v=sp/max(length(sp),.02);
    float li=clamp(.5+(f-fbm(p+v*.030))*3.4,0.,1.),th2=exp(-veil*1.5),cg=cos(length(vec2(da,de))*D);
    vec3 lit=uSunC*.60+uMid*.45+uAmb*.25,sh=uHor*.34+uMid*.42;lit=mix(lit,uGray*1.5,c*c*.85);sh=mix(sh,uGray*.92,c*c*.9);
    vec3 cl=mix(sh,lit,clamp(li*(.34+.78*th2)+mix(.24,.10,smoothstep(.5,.9,c)),0.,1.));cl+=uSunC*pow(max(cg,0.),40.)*veil*(1.-veil)*2.4*(1.-c*.6);
    s=mix(s,cl,veil*mix(.9,1.,c));
    float deck=smoothstep(.80,1.,c);s=mix(s,deckAt(az,e),deck*.97);veil=max(veil,deck);
  }
  // the sun itself
  float ds=length(vec2(da,de)),open=1.-veil*.96;s+=uSunC*(smoothstep(.66,.44,ds)*9.+exp(-ds/.95)*2.2+exp(-ds/3.4)*.34*mix(1.,calm,.5))*open*step(-1.2,uSun.y);
  s+=uSunC*exp(-ds/4.5)*.20*mix(1.,calm,.5)*veil*(1.-smoothstep(.75,1.,c)*.75);
  s=mix(s,vec3(.92,.95,1.)*(.55+.45*uMoon.w)*1.15,disc*(1.-veil*.93)*smoothstep(0.,.02,uMoon.w));
  return s;
}

// ---- the mountain
vec3 land(vec2 q,float az,float e,out float far){
  float wood=fine(0.,q)*smoothstep(1.0,.95,q.y),lr=fine(3.,q)*6.5+4.6,r=exp(lr),el=fine(4.,q)*1200.+1850.;
  vec2 nn=vec2(fine(1.,q),fine(2.,q))*2.-1.;vec3 N=vec3(nn,sqrt(max(.02,1.-dot(nn,nn))));
  float ao=slow(0.,q),a=uSun.x,k=a<115.?(a-90.)/25.:a<240.?1.+(a-115.)/25.:6.+(a-240.)/30.;k=clamp(k,0.,6.999);
  float hz=mix(slow(1.+floor(k),q),slow(2.+floor(k),q),fract(k))*60.;
  float se=uSun.y+.9*clamp((el-1900.)/950.,0.,1.2),lit=smoothstep(-1.1,1.5,se-hz)*smoothstep(-.6,.5,se);   // the sun finds the summit first, and leaves it last
  vec3 L=vec3(sin(a*D)*cos(se*D),-cos(a*D)*cos(se*D),sin(max(se,.6)*D));float nl=dot(N,L);
  // the shadows of the clouds wander over the slopes
  float c=uAir.x,sw=fbm(vec2(sin(az*D),cos(az*D))*r/21000.+vec2(uAir.w*1.9,.13)),cs=1.-smoothstep(thr(),thr()+.2,sw)*.86;cs=mix(cs,.10,smoothstep(.72,1.,c));cs=mix(1.,cs,smoothstep(.02,.12,c));
  vec3 S=uSunC*lit*cs,amb=mix(uAmb,uGray*1.28,c*c*.8)*(.50+.50*N.z)*(.35+.65*ao);
  // moonlight, soft and without hard shadows
  vec3 M=vec3(sin(uMoon.x*D)*cos(uMoon.y*D),-cos(uMoon.x*D)*cos(uMoon.y*D),sin(uMoon.y*D));vec3 ml=vec3(.085,.125,.215)*uMoon.w*(.35+.65*max(dot(N,M),0.))*(1.-.75*c);amb+=ml;
  float grain=texture(uN,vec2(az*.55,q.y*5.)).r;
  vec3 white=vec3(.90,.93,.985),bare=mix(vec3(.16,.155,.075),vec3(.20,.16,.10),grain),ground=mix(bare,white,uLand.y);
  vec3 tree=mix(vec3(.020,.032,.030),vec3(.34,.38,.44),uLand.x*.75);
  vec3 col=mix(ground*(S*max(nl,0.)*.98+amb),tree*(S*clamp((nl+.3)/1.3,0.,1.)*1.5+amb*1.1),wood);
  // lamps in the windows, and their glow on the snow
  float win=fine(6.,q),halo=slow(9.,q);col+=vec3(1.,.60,.26)*(win*2.6+halo*.42)*uLand.w;
  // distance
  float haze=1.-exp(-max(r-900.,0.)/mix(24000.,11000.,c));float da=abs(span(az-uSun.x)),gl=exp(-pow(da/34.,2.))*smoothstep(-8.,2.,uSun.y)*(1.-c);
  vec3 airc=mix(uHor*.60+uMid*.34,uGray*1.02,c*c)+uGlow*gl*.34;col=mix(col,airc,haze);
  float snowy=1.-exp(-max(r-200.,0.)*uAir.y);vec3 mist=mix(uHor*.55+uMid*.40,deckAt(az,e),smoothstep(.45,.85,c));col=mix(col,mist,snowy);
  // a cloud sitting on the top
  float puff=fbm(vec2(az*.021+uAir.w*2.6,el*.00052)),cap=smoothstep(-120.,190.,el-2640.+(puff-.5)*620.)*uAir.z;col=mix(col,mist,cap*.97);
  far=clamp(snowy,0.,1.);return col;
}

// ---- what falls: small flakes far away, a few large and blurred ones close by
float flakes(vec2 p){
  float s=0.,am=uFall.x,T=uFall.w;
  for(int i=0;i<8;i++){float k=float(i),c=11.*pow(1.45,k),sp=14.+c*.72,r=.42+.20*k+.075*k*k,a=i<6?.50+.05*k:.26-.05*(k-6.);
    vec2 q=p+vec2(-T*sp*uFall.z*1.35,-T*sp)+vec2(k*37.,k*71.);vec2 id=floor(q/c);vec2 f=q-id*c,h=h2(id+k*17.);if(h1(id*1.7+k)>am*(i<2?.62:.9))continue;
    vec2 at=c*(.18+.64*h);at.x+=sin(T*(.5+h.y)+h.x*6.28)*c*.10;float d=length(f-at);s+=a*smoothstep(r*(i<6?1.5:1.9),r*(i<6?.20:.0),d);}
  return s;
}
float drops(vec2 p){float s=0.;for(int i=0;i<3;i++){float k=float(i),c=26.+13.*k;vec2 q=p;q.x-=p.y*uFall.z*.22;q+=vec2(k*31.,-uFall.w*(520.+120.*k));vec2 g=vec2(c*.55,c*3.2),id=floor(q/g),f=q/g-id,h=h2(id+k*5.);if(h.x>uFall.y*.9)continue;s+=smoothstep(.6,.0,abs(f.x-.2-.6*h.y)*g.x)*smoothstep(0.,.25,f.y)*smoothstep(.62,.3,f.y)*.34;}return s;}

void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y*uRes.z-gl_FragCoord.y)/uRes.z;      // css pixels from the top left
  float az=uLook.x+(px.x-uRes.x*.5)/uLook.y,t=(uLook.z-px.y)/(uLook.y/D),e=atan(t)/D;
  vec2 q=vec2((az-AZ.x)/(AZ.y-AZ.x),1.-(t-TN.x)/(TN.y-TN.x));
  if(q.y>1.)q.y=2.-q.y;   // below the picture the ground goes on as its own mirror image
  float cov=q.y<0.?0.:fine(5.,q);cov=smoothstep(.08,.92,cov);
  vec3 c=vec3(0.);float veil,far=0.;
  if(cov<.995)c=sky(az,e,px,veil);
  if(cov>.005){vec3 g=land(q,az,e,far);c=mix(c,g,cov);}
  float bright=max(dot(uAmb,vec3(.33)),.06);
  if(uFall.x>.01){float f=flakes(px);c=mix(c,vec3(.95,.97,1.)*max(bright*1.9,.20),clamp(f,0.,.92));}
  if(uFall.y>.01)c+=vec3(.75,.82,.95)*drops(px)*bright*.9;
  c=tone(c);
  // behind the words, light is held back enough for white letters: most overhead, less and less toward the mountain, and what gets darker gets bluer, as clouds in shade do
  float sd=length(vec2(span(az-uSun.x)*cos(uSun.y*D),e-uSun.y)),side=mix(mix(.22,.92,smoothstep(.55,.92,uAir.x)),1.,smoothstep(1.8,1.,abs(px.x-uWords.x)/max(uWords.z,1.))),w=aloft(px,34.,96.)*(1.-.8*cov)*side*mix(1.,smoothstep(1.2,9.,sd),step(-2.,uSun.y)*(1.-far)),l=dot(c,vec3(.2126,.7152,.0722)),k0=.138;
  if(l>k0){float g=k0+(l-k0)/(1.+(l-k0)*7.);float br=c.b/max(c.r,.01);vec3 cool=mix(mix(vec3(.44,.97,2.10),vec3(.64,.98,1.55),smoothstep(.2,.7,uAir.x)),vec3(1.06,.89,1.50),smoothstep(11.,3.,uSun.y)*smoothstep(-9.,-5.,uSun.y));c=mix(c,g*mix(c/l,cool,.78*smoothstep(2.3,1.2,br)),w);}
  c=mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
  c+=(h1(gl_FragCoord.xy+fract(uFall.w))-.5)*(1.6/255.);
  o=vec4(c,1.);
}`;
