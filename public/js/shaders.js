// Blocchi GLSL e valori condivisi da tutti i materiali.
import * as THREE from './three.js';

export const U = {
  uT: { value: 0 }, tLight: { value: null }, tSdf: { value: null }, tSim: { value: null }, uSimC: { value: new THREE.Vector3() },
  uBoat: { value: new THREE.Vector4() }, uLed: { value: new THREE.Color(0, 0, 0) }, uHeadP: { value: new THREE.Vector3() }, uHeadD: { value: new THREE.Vector3(0, 0, 1) }, uHead: { value: 0 },
  uMirror: { value: 0 }, uFog: { value: new THREE.Color(.052, .072, .094) }, uMoon: { value: new THREE.Vector3(-.52, .42, -.74).normalize() }, uFogK: { value: .0025 }, uVetrina: { value: 0 },
};

{ // rumore casuale, un valore per texel
  const d = new Uint8Array(65536); for (let i = 0, s = 77; i < d.length; i++) { s = s * 16807 % 2147483647; d[i] = s >> 8 & 255; }
  const t = new THREE.DataTexture(d, 256, 256, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.tNoise = { value: t };
}

export const WAVE = /* glsl */`
uniform sampler2D tSim, tSdf; uniform vec3 uSimC;   // centro della griglia e livello dell'acqua
float openness(vec2 p){ return texture2D(tSdf, p/vec2(5632.,3520.)+.5).r; }
float ambWave(vec2 p){
  float a=.02+.17*smoothstep(.2,1.,openness(p));
  return uSimC.z+a*(sin(dot(p,vec2(.31,.16))+uT*1.85)+.7*sin(dot(p,vec2(-.22,.44))+uT*2.2)+.45*sin(dot(p,vec2(.62,-.51))+uT*2.8)+.3*sin(dot(p,vec2(-1.1,-.6))+uT*3.5));
}
vec2 simAt(vec2 p){ vec2 d=abs(p-uSimC.xy); float k=1.-smoothstep(52.,61.,max(d.x,d.y)); return k>0.?texture2D(tSim,p/128.).rg*k:vec2(0.); }
`;

export const NOISE = /* glsl */`
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
uniform sampler2D tNoise;
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(tNoise,(i+f+.5)/256.).r;}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.7)*.15+vn(p*8.3+1.3)*.08;}
`;

export const LIT = /* glsl */`
uniform sampler2D tLight; uniform vec4 uBoat; uniform vec3 uLed,uHeadP,uHeadD,uFog,uMoon; uniform float uHead,uMirror,uFogK,uVetrina;
vec3 lampAt(vec2 p){ vec3 t=texture2D(tLight,p/vec2(5632.,3520.)+.5).rgb; return t*t*3.4; }
vec3 lightOn(vec3 n, vec3 w){
  float low=smoothstep(-1.,14.,w.y);
  vec3 L=mix(vec3(.020,.030,.036),vec3(.052,.082,.112),n.y*.5+.5)*mix(.55,1.25,low);
  L+=vec3(.20,.31,.42)*max(dot(n,uMoon),0.)*smoothstep(2.,15.,w.y);
  vec3 lp=lampAt(w.xz+n.xz*1.5); float dy=(w.y-2.8)/4.6;
  L+=lp*exp(-dy*dy)*(.75+.25*abs(n.y));
  vec3 d=w-uHeadP; float r=length(d); d/=max(r,.01);
  float c=smoothstep(.80,.985,dot(d,uHeadD));
  L+=vec3(1.,.93,.78)*c*(.25+.75*max(dot(n,-d),0.))*uHead*62./(r*r+48.);
  vec3 q=w-uBoat.xyz; r=dot(q,q); L+=uLed*1.6/(1.5+r*.55)*(.4+.6*max(dot(n,-normalize(q+vec3(0.,.001,0.))),0.));
  // luce sulla barca mentre la si sceglie
  if(uVetrina>0.){ float g=uVetrina*smoothstep(9.,6.,length(w.xz-uBoat.xz)); vec3 k=normalize(cameraPosition+vec3(0.,5.,0.)-w); L+=g*(vec3(1.,.93,.82)*(.15+.85*max(dot(n,k),0.))*.62+vec3(.05,.08,.10)); }
  return L;
}
vec3 fogged(vec3 c, vec3 w){
  float d=distance(w,cameraPosition);
  float f=1.-exp(-d*uFogK*exp(-max(w.y,0.)*.022));
  vec3 g=uFog*(1.+.5*exp(-max(w.y,0.)*.08))+lampAt(w.xz)*.05*exp(-max(w.y,0.)*.12);
  return mix(c,g,f);
}
`;
const HEAD = 'precision highp float; uniform float uT;\n';

// Materiale per oggetti con colore ed emissione per vertice. floats: l'oggetto segue le onde.
export function leafMaterial(tex) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uLeaf: { value: tex } }, side: THREE.DoubleSide,
    vertexShader: HEAD + /* glsl */`
      attribute vec3 aU; varying vec3 vU,vN,vW;
      void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
        #endif
        float k=max(position.y-2.6,0.); p.xz+=k*.022*vec2(sin(uT*1.15+p.x*.8+position.x*2.),cos(uT*.92+p.z*.7+position.z*2.));
        vN=normalize(n); vU=aU; vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: HEAD + LIT + /* glsl */`
      uniform sampler2D uLeaf; varying vec3 vU,vN,vW;
      void main(){ if(uMirror>.5&&vW.y<uMirror-1.) discard; vec3 n=normalize(vN),c;
        if(vU.z<0.) c=vec3(.060,.046,.034)*(.7+.5*fract(sin(floor(vU.x*9.)*12.9+floor(vU.y*3.)*4.1)*43.7))*lightOn(n,vW);
        else { vec4 t=texture2D(uLeaf,vU.xy); if(t.a<.40) discard; float b=t.r/t.a; vec3 a=mix(vec3(.020,.036,.012),vec3(.098,.132,.042),b*b)*vU.z;
          c=a*(lightOn(n,vW)*1.1+lampAt(vW.xz)*exp(-max(vW.y-3.6,0.)*.42)*.55); }
        gl_FragColor=vec4(fogged(c,vW),1.); }`,
  });
}

export function litMaterial({ gloss = .25, floats = false, side = THREE.FrontSide, up = 0, upH = 12 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uGloss: { value: gloss }, uUp: { value: new THREE.Vector2(up, upH) } }, side,
    vertexShader: HEAD + (floats ? WAVE : '') + /* glsl */`
      attribute vec3 color; attribute float aE; varying vec3 vC,vN,vW; varying float vE;
      void main(){
        vec4 p=vec4(position,1.); vec3 n=normal;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
        #endif
        vec4 w=modelMatrix*p; vec3 N=mat3(modelMatrix)*n;
        #ifdef USE_INSTANCING_COLOR
          vC=mix(color,color*instanceColor,step(.9,color.b+color.r)); 
        #else
          vC=color;
        #endif
        ${floats ? `vec2 o=instanceMatrix[3].xz; float h=ambWave(o)+simAt(o).x;
        float sx=(ambWave(o+vec2(1.,0.))+simAt(o+vec2(1.,0.)).x-h), sz=(ambWave(o+vec2(0.,1.))+simAt(o+vec2(0.,1.)).x-h);
        w.y+=h+dot(vec2(sx,sz),w.xz-o)*.8;` : ''}
        vN=N; vW=w.xyz; vE=aE; gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: HEAD + LIT + /* glsl */`
      uniform float uGloss; uniform vec2 uUp; varying vec3 vC,vN,vW; varying float vE;
      void main(){
        if(uMirror>.5&&vW.y<uMirror-1.) discard;
        vec3 n=normalize(vN), v=normalize(cameraPosition-vW);
        vec3 c=vC*lightOn(n,vW); if(uUp.x>0.) c+=vC*vec3(1.,.79,.55)*uUp.x*(exp(-max(vW.y-.9,0.)/uUp.y)+.16)*(.62-.38*n.y);
        float fr=pow(1.-max(dot(n,v),0.),4.);
        vec3 r=reflect(-v,n);
        float gg=vE<-.001?-vE:uGloss; c+=gg*((fr+.06)*vec3(.07,.10,.14)+pow(max(dot(r,uMoon),0.),40.)*vec3(.5,.65,.8)+lampAt(vW.xz+r.xz*4.)*(.12+fr)*smoothstep(-.3,.6,r.y+.4));
        c=mix(c,vC*vE,step(.001,vE));
        gl_FragColor=vec4(fogged(c,vW),1.);
      }`,
  });
}

// Facciate, tetti e pavimentazioni disegnati interamente nello shader.
export function cityMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    vertexShader: HEAD + /* glsl */`
      attribute vec4 color,aA,aN; varying vec3 vC,vN,vW; varying vec4 vA; varying vec2 vB;
      void main(){ vC=color.rgb*color.rgb; vN=aN.xyz/127.; vA=aA; vB=vec2(color.a,aN.w); vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: HEAD + NOISE + LIT + /* glsl */`
      varying vec3 vC,vN,vW; varying vec4 vA; varying vec2 vB;
      float arch(vec2 p,float hw,float y0,float y1,float e){ float ax=abs(p.x); float s=p.y<y1?ax-hw:length(vec2(ax+e,p.y-y1))-(hw+e); return max(s,y0-p.y); }
      float rect(vec2 p,float hw,float y0,float y1){ return max(abs(p.x)-hw,max(y0-p.y,p.y-y1)); }
      float px; float in_(float d){ return 1.-smoothstep(-px,px,d); }
      vec3 stone=vec3(.62,.60,.55);
      float brick(vec2 q){ if(uMirror>.5) return .86; q/=vec2(.27,.085); q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5); float l=max(smoothstep(.40,.48,f.x),smoothstep(.32,.46,f.y)); return mix(1.-l*.45,.86,smoothstep(.02,.09,px))*(.82+.3*h2(floor(q))*(1.-smoothstep(.03,.12,px))); }
      float shape(vec2 p,float hw,float y0,float y1,float e){ return e<-.5?rect(p,hw,y0,y1):arch(p,hw,y0,y1,e); }
      vec2 vt; float hg=0.;
      // finestra incassata: spalletta in pietra, vetro arretrato, stanza simulata dietro il vetro
      void win(inout vec3 a, inout vec3 em, inout float gl, vec2 p, float hw,float y0,float y1,float e, float r, float lit, bool shut){
        float d=shape(p,hw,y0,y1,e), i=in_(d), fr=in_(d-.13); a=mix(a,stone,fr); hg+=fr*.05-i*.05;
        vec2 g=p-vt*.17; float ig=in_(shape(g,hw,y0,y1,e))*i; a=mix(a,stone*.50,i);
        vec3 warm=mix(vec3(1.,.47,.16),vec3(1.,.74,.42),h1(r*91.)); if(h1(r*37.)>.965) warm=vec3(.35,.62,1.)*(.7+.3*sin(uT*7.+r*40.)*sin(uT*3.1));
        float bar=max(1.-smoothstep(.025,.025+px,abs(g.x)),1.-smoothstep(.02,.02+px,abs(g.y-mix(y0,y1,.62))));
        if(r<lit){
          vec2 q=p-vt*2.1; vec2 lp=vec2((h1(r*17.)-.5)*1.6,y1+.35); float room=.22+1.25*exp(-length(q-lp)*1.15)+.25*smoothstep(y0-.4,y1,q.y);
          room*=.8+.2*step(.5,h1(floor(q.x*.9+r*30.)+floor(q.y*1.1)*7.)); float cur=smoothstep(hw*.45,hw*.8,abs(g.x))*step(.45,h1(r*23.)); room=mix(room,.5+.12*sin(g.x*46.),cur*.75);
          vec3 c=warm*room*(1.-bar*.85)*(.5+1.35*h1(r*53.)); a=mix(a,vec3(.03),ig); em+=c*ig+warm*(i-ig)*.10*room;
        } else { a=mix(a,vec3(.018,.025,.03)+bar*.05,ig); gl=max(gl,ig*(1.-bar)); }
        if(shut){ vec2 q=vec2(abs(p.x)-hw*1.62,p.y); float s=in_(rect(q,hw*.48,y0,y1+.1)); vec3 sc=h1(r*7.+floor(vB.x*9.))>.5?vec3(.05,.13,.09):vec3(.16,.09,.05); float sl=smoothstep(.2,.5,abs(fract(p.y*9.)-.5)); sc*=.72+.4*mix(sl,.5,smoothstep(.02,.07,px)); a=mix(a,sc,s); hg+=s*(.04+.012*sl); }
      }
      void main(){
        if(uMirror>.5&&vW.y<uMirror-1.) discard;
        vec3 n=normalize(vN), v=normalize(cameraPosition-vW), a=vC, em=vec3(0.); float gl=0.; { vec3 T=vec3(-n.z,0.,n.x); vt=vec2(dot(v,T),v.y)/max(dot(v,n),.22); }
        float u=vA.x,y=vA.y,W=vA.z,H=vA.w,s=vB.x; int ty=int(vB.y+.5);
        vec2 fw=fwidth(vA.xy); px=clamp(max(fw.x,fw.y)*.7,.002,.6); float far_=smoothstep(.12,.5,px);
        if(ty<=3){
          float st=fbm(vec2(u*.55+s*31.,y*.42+s*7.)), dr=vn(vec2(u*2.6+s*50.,y*.16));
          a*=.74+.42*st; a*=1.-.22*smoothstep(.45,.9,dr)*smoothstep(H,0.,y);
          float wear=(ty==2&&s>.5?.15:1.)*smoothstep(.56,.63,fbm(vec2(u*.33+s*11.,y*.30+s*3.))+.32*exp(-max(y,0.)*.60)-.13+.13*h1(s*41.));
          vec3 bk=mix(vec3(.27,.13,.09),a*.62,.30)*brick(vec2(u,y)); a=mix(a,bk,wear*.86); hg+=st*.03-wear*.035+wear*.02*(bk.r/.3);
          if(ty>0){
            a=mix(a,stone*(.75+.3*st),in_(abs(y-.28)-.34));              // zoccolo in pietra
            float FH=3.3, f=floor(y/FH), yy=y-f*FH, nf=floor((H-.3)/FH+.01);
            if(f>=0.&&f<nf){
              bool gr=ty==2, ren=gr&&s>.5;
              float nC=max(1.,floor((W-.7)/(gr?2.5:2.75))), cw=W/nC, c=clamp(floor((u+W*.5)/cw),0.,nC-1.), x=(u+W*.5)-(c+.5)*cw;
              float r=h2(vec2(c+s*170.,f*3.+s*31.)), sk=h1(s*13.7);
              float e=gr?(ren?.0:.34):(sk<.4?.0:sk<.62?.30:-1.);
              float mid=W*.23;
              if(gr&&W>8.&&(f==1.||f==2.)&&abs(u)<mid+.25){             // polifora gotica
                float nn=max(3.,floor(mid*2./1.12)), w2=mid*2./nn, k=clamp(floor((u+mid)/w2),0.,nn-1.), xx=(u+mid)-(k+.5)*w2;
                a=mix(a,stone,in_(rect(vec2(u,yy),mid+.22,.05,3.05)));
                float rr=h1(s*5.+f);
                win(a,em,gl,vec2(xx,yy),w2*.5-.11,.95,2.,ren?0.:.32,rr*.8+.05*h1(k+s),.72,false);
                float qx=(u+mid)-floor((u+mid)/w2+.5)*w2; vec2 q=abs(vec2(qx,yy-2.62)); float qf=min(length(q-vec2(.10,0.)),length(q-vec2(0.,.10)))-.115;
                if(!ren) a=mix(a,vec3(.03),in_(qf)); if(!ren&&rr*.8<.72) em+=vec3(1.,.6,.28)*in_(qf)*.7;
                float bal=in_(rect(vec2(u,yy),mid+.2,.1,.86)); a=mix(a,stone*(.55+.55*smoothstep(.25,.4,abs(fract(u*4.2)-.5))),bal*step(.2,1.-far_)); a=mix(a,stone*1.1,in_(rect(vec2(u,yy),mid+.24,.84,.95)));
              } else if(gr&&f==0.&&abs(u)<1.9&&W>7.){                      // porta d'acqua
                float d=arch(vec2(u,yy),1.05,-.4,1.75,.25); a=mix(a,stone,in_(d-.26)); float i=in_(d);
                float gate=max(smoothstep(.40,.46,abs(fract(u*3.4)-.5)),smoothstep(.42,.47,abs(fract(yy*2.2)-.5)));
                a=mix(a,vec3(.03,.025,.02),i); em+=vec3(1.,.52,.22)*i*(1.-gate)*.55*smoothstep(2.6,.2,yy)*step(.35,h1(s*3.3));
              } else if(ty==3&&f==0.){                                     // botteghe sulla fondamenta
                float k=h2(vec2(c,s*77.)); float shop=step(.42,k)*step(1.9,cw);
                float hw=shop>.5?min(cw*.38,1.05):.5; float d=rect(vec2(x,yy),hw,shop>.5?.45:.0,2.25);
                if(shop>.5){ a=mix(a,mix(vec3(.10,.05,.03),vec3(.05,.12,.10),h1(k*9.)),in_(d-.2)); float i=in_(d);
                  vec3 lc=mix(vec3(1.,.60,.28),vec3(1.,.86,.66),h1(k*77.)); float bar=1.-smoothstep(.03,.03+px,abs(abs(x)-hw*.4));
                  vec2 q3=vec2(x,yy)-vt*1.5; float sh=1.-smoothstep(.02,.05,abs(fract(q3.y*2.1+.2)-.5)*.48); float goods=mix(.30+.75*vn(vec2(q3.x*6.+k*50.,floor(q3.y*2.1+.2)*3.)),.16,sh)*step(abs(q3.x),hw+.5); goods=mix(goods,.62,smoothstep(1.6,2.3,q3.y)); goods*=.55+.6*exp(-length(q3-vec2(0.,2.3))*.7); float on=step(.22,h1(k*21.));
                  a=mix(a,vec3(.04),i); em+=lc*i*(1.-bar*.8)*on*goods*1.15;
                  float aw=in_(rect(vec2(x,yy),hw+.3,2.3,2.85)); vec3 ac=h1(k*5.)>.5?vec3(.42,.05,.05):vec3(.06,.2,.17); a=mix(a,mix(ac,vec3(.66,.62,.54),step(.5,fract(x*1.6))*(1.-far_)+.5*far_),aw); em+=a*aw*on*.35;
                } else { a=mix(a,stone,in_(d-.14)); a=mix(a,mix(vec3(.05,.10,.07),vec3(.16,.05,.03),step(.5,h1(k*13.)))*(.8+.3*step(.5,fract(x*4.))),in_(d)); }
              } else if(r>.09||gr){
                float hw=gr?.46:.47, y0=f==0.?1.25:.85, y1=f==0.?2.1:(e>=0.?2.0:2.45);
                float d=shape(vec2(x,yy),hw,y0,y1,e);
                win(a,em,gl,vec2(x,yy),hw,y0,y1,e,h1(r*71.),f==0.?.12:.34,e<0.&&f>0.);
                if(f==0.){ float g=smoothstep(.36,.42,abs(fract(x*5.)-.5)); a=mix(a,vec3(.03),in_(d)*g); em*=1.-in_(d)*g; }
              }
              if(gr) a=mix(a,stone*.95,in_(abs(yy-.06)-.10));
              if(ren){ float pl=in_(cw*.5-abs(x)-.17); a=mix(a,stone*(.86+.14*step(.3,abs(fract(yy/FH*1.)-.5))),pl); hg+=pl*.05; a*=1.-.30*in_(abs(yy-3.05)-.05); if(f==0.) a*=.86+.14*smoothstep(.04,.09,abs(fract(yy*1.7)-.5)); }
            }
            a=mix(a,stone*.8,in_(H-.32-y));
          }
        } else if(ty==4){                                                   // canna di campanile
          float lz=smoothstep(.30,.36,abs(fract((u/W+.5)*4.)-.5)); a=vC*brick(vec2(u,y))*(.72+.4*lz)*(.75+.4*fbm(vA.xy*.3+s));
          float d=arch(vec2(u,mod(y,9.)-4.),.28,0.,1.1,0.); a=mix(a,vec3(.015),in_(d)); hg+=lz*.08; em+=a*vec3(1.,.74,.46)*(1.5*exp(-max(y,0.)/13.)+.10);
        } else if(ty==5){                                                   // coppi
          float k=smoothstep(.05,.5,abs(fract(u*4.)-.5)); float rr=h2(floor(vec2(u*4.,y*2.6)));
          a*=mix((.55+.6*k)*(.75+.5*rr)*(.8+.25*fract(y*2.6)),.92,smoothstep(.05,.2,px)); a*=.75+.5*fbm(vW.xz*.4);
        } else if(ty==6){                                                   // masegni
          vec2 q=vW.xz*mat2(.8,.6,-.6,.8)/vec2(1.3,.62); q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5); float l=max(smoothstep(.46,.495,f.x),smoothstep(.43,.49,f.y))*(1.-far_);
          a*=(.8+.35*h2(floor(q)))*(1.-.5*l); hg-=l*.02; gl=.10*(1.-l)*smoothstep(.35,.75,fbm(vW.xz*.35));
        } else if(ty==7){                                                   // muri di sponda e ponti
          vec2 q=vA.xy/vec2(1.1,.36); q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5); float l=max(smoothstep(.45,.49,f.x),smoothstep(.40,.48,f.y))*(1.-far_);
          a*=(.72+.4*h2(floor(q)))*(1.-.45*l*step(.01,s))*(.75+.5*fbm(vA.xy*1.3)); hg-=l*.03*step(.01,s);
        } else if(ty==10){                                                  // mattoni del ponte, con ghiera in pietra
          float st=fbm(vA.xy*.6); a=vec3(.36,.16,.10)*brick(vA.xy)*(.65+.7*st); a=mix(a,vec3(.42,.38,.33)*(.7+.5*st),smoothstep(.52,.62,fbm(vA.xy*.9+4.))*.55); hg+=.02*st;
        } else if(ty==8){                                                   // pietra illuminata dal basso
          a*=.80+.32*fbm(vA.xy*.8); { float nl=max(2.,floor(W/3.2)),lw=W/nl,lx=abs(fract((u+W*.5)/lw)-.5)*lw; float les=smoothstep(lw*.5-.42,lw*.5-.36,lx); float co=max(in_(abs(y-H+.45)-.22),max(in_(abs(y-H*.52)-.16),in_(y-.8))); hg+=max(les,co)*.09; a*=.78+.22*max(les,co); a*=1.-.35*in_(abs(y-H+.75)-.07)-.35*in_(abs(y-H*.52+.24)-.06);
            if(s<=.5){ float e2=arch(vec2(fract((u+W*.5)/lw)*lw-lw*.5,y-H*.60),.52,0.,H*.13,0.); if(H>7.&&lw>2.4){ a=mix(a,vec3(.03,.035,.04),in_(e2)); hg-=in_(e2)*.08; } } }
          float d=length(vec2(u,y-H*.62))-min(W*.12,1.5); float o=arch(vec2(u,y),min(W*.13,1.3),0.,min(H*.24,3.),0.);
          if(s>.5){ a=mix(a,vec3(.03),in_(d)); em+=vec3(1.,.6,.3)*in_(d+.14)*(.5+.5*step(.12,abs(sin(atan(u,y-H*.62)*4.))))*1.3; a=mix(a,vec3(.08,.05,.03),in_(o)); em+=vec3(1.,.55,.22)*in_(o)*.35; }
          em+=a*vec3(1.,.80,.56)*(.95*exp(-max(y,0.)/11.)+.12);
        } else if(ty==11){                                                  // fianco di chiesa: mattoni, lesene, finestroni
          float st=fbm(vA.xy*.3+s*9.), nl=max(1.,floor(W/6.)), lw=W/nl, x=(fract((u+W*.5)/lw)-.5)*lw; a=vec3(.31,.135,.09)*brick(vA.xy)*(.62+.75*st); float les=in_(lw*.5-abs(x)-.42); a*=1.+.10*les; hg+=les*.10; a=mix(a,stone*.8,in_(H-.55-y)); a=mix(a,stone*.7,in_(y-.7));
          float d=arch(vec2(x,y-H*.42),min(lw*.16,.95),0.,H*.26,0.); if(lw>3.&&H>6.){ a=mix(a,stone*.85,in_(d-.2)); float i=in_(d); a=mix(a,vec3(.02,.025,.03),i); float on=step(h1(s*19.),.4); float mu=max(1.-smoothstep(.035,.035+px,abs(fract(x*1.5+.5)-.5)/1.5),1.-smoothstep(.03,.03+px,abs(fract(y*.9)-.5)/.9)); em+=vec3(1.,.62,.30)*i*on*(1.-mu*.9)*.42*(.5+.5*vn(vec2(x*2.,y*.8+s*20.))); gl=max(gl,i*(1.-on)*.8); hg-=i*.08; }
        } else if(ty==12){                                                  // capannoni e cantieri: mattoni e finestre ad arco ribassato
          float st=fbm(vA.xy*.25+s*9.), nl=max(1.,floor(W/4.6)), lw=W/nl, x=(fract((u+W*.5)/lw)-.5)*lw; a=vec3(.30,.13,.085)*brick(vA.xy)*(.6+.8*st); a=mix(a,stone*.8,in_(H-.3-y)); a=mix(a,stone*.6,in_(y-.5));
          float n_=max(1.,floor(H/5.2)), fh=H/n_, yy=mod(y,fh); float d=arch(vec2(x,yy-fh*.28),lw*.24,0.,fh*.34,1.2); float i=in_(d); a=mix(a,stone*.7,in_(d-.16)); a=mix(a,vec3(.02,.025,.03),i); float r=h2(vec2(floor((u+W*.5)/lw)+s*70.,floor(y/fh))); float mu=max(1.-smoothstep(.03,.03+px,abs(fract(x*1.6+.5)-.5)/1.6),1.-smoothstep(.03,.03+px,abs(fract(yy*1.2)-.5)/1.2)); em+=vec3(1.,.80,.52)*i*(1.-mu)*step(r,.16)*.5; gl=max(gl,i*(1.-mu)*step(.16,r)); hg-=i*.08;
        } else if(ty==13){                                                  // prato e giardini
          a*=(.55+.9*fbm(vW.xz*.45))*(.8+.4*vn(vW.xz*3.1));
        } else if(ty==14){                                                  // tavolati dei moli
          vec2 q=n.y>.5?vW.xz:vec2(u,y); float pl=floor(q.x*5.+q.y*.0), g_=smoothstep(.40,.48,abs(fract(q.x*5.)-.5))*(1.-far_); a*=(.65+.6*h1(pl))*(1.-.6*g_)*(.8+.4*vn(q*vec2(9.,1.3))); hg-=g_*.02; gl=.08;
        } else if(ty==15){                                                  // ringhiera in ferro
          float b=max(smoothstep(.05,.03,abs(y-.96)-.0),max(smoothstep(.04,.02,abs(y-.14)),smoothstep(.36,.42,abs(fract(u*7.)-.5)))); b=max(b,smoothstep(.05,.03,abs(length(vec2((fract(u*3.5)-.5)/3.5,y-.80))-.10))); if(b<mix(.5,h2(gl_FragCoord.xy)*1.6,far_*.8)) discard; gl=.25;
        } else if(ty==9){                                                   // cella campanaria
          float k=(fract((u/W+.5)*3.)-.5)*W/3.; float d=arch(vec2(k,y),W/3.*.36,.7,H*.62,0.); a=mix(a,vec3(.02),in_(d)); em+=vec3(1.,.66,.34)*in_(d)*1.1*(1.-y/H*.6); em+=a*vec3(1.,.8,.55)*.35;
        }
        // alghe e bagnato vicino all'acqua
        float wl=vW.y+.12*vn(vec2(u*1.7,s*9.)); 
        if(ty<=3||ty==7||ty==10||ty==11||ty==12||ty==14&&n.y<.5){ a=mix(a,vec3(.018,.035,.018),1.-smoothstep(.18,.42,wl)); a*=mix(.55,1.,smoothstep(.35,1.05,wl)); gl=max(gl,.35*(1.-smoothstep(.2,.8,wl))); }
        if(ty==5) hg+=.03*smoothstep(.05,.5,abs(fract(u*4.)-.5))+.03*fract(y*2.6);
        if(uMirror<.5){ vec3 dx=dFdx(vW),dy=dFdy(vW),r1=cross(dy,n),r2=cross(n,dx); float dt=dot(dx,r1); vec3 g=sign(dt)*(dFdx(hg)*r1+dFdy(hg)*r2); n=normalize(abs(dt)*n-g*(1.-far_)*.9); }
        vec3 L=lightOn(n,vW), c=a*L+em, r=reflect(-v,n);
        float fr=.05+.95*pow(1.-max(dot(n,v),0.),5.);
        c+=gl*(fr*vec3(.10,.14,.19)+lampAt(vW.xz+r.xz*7.)*(.05+fr)*exp(-max(vW.y-3.,0.)*.25));
        gl_FragColor=vec4(fogged(c,vW),1.);
      }`,
  });
}

// Aloni luminosi: punti additivi con dimensione in metri.
export function haloMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uH: { value: 800 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: HEAD + /* glsl */`attribute vec3 color; attribute float size; varying vec3 vC; uniform float uH;
      void main(){ vec4 m=viewMatrix*vec4(position,1.); float d=length(m.xyz); vC=color*exp(-d*.0065); m.xyz*=1.-.5/max(d,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(size*uH/max(-m.z,.1),1.5,uH*.6); }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float k=1.-r; gl_FragColor=vec4(vC*(k*k*k*.55+exp(-r*r*60.)*1.6),1.); }`,
  });
}

export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U }, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: HEAD + NOISE + /* glsl */`varying vec3 vD; uniform vec3 uFog,uMoon;
      void main(){
        vec3 d=normalize(vD); float y=max(d.y,0.);
        vec3 c=mix(uFog*1.5,vec3(.022,.042,.072),smoothstep(0.,.30,y)); c=mix(c,vec3(.006,.013,.028),smoothstep(.2,.95,y));
        c+=vec3(.085,.040,.034)*exp(-y*9.)*smoothstep(-.3,1.,dot(normalize(d.xz+1e-4),vec2(-.86,.5)));   // chiarore della terraferma
        float m=dot(d,uMoon);
        vec2 q=d.xz/(d.y+.22); float cl=smoothstep(.46,.86,fbm(q*1.5+vec2(uT*.006,0.)+fbm(q*2.6)*.6))*smoothstep(.02,.22,y);
        vec3 g=floor(d*190.); float st=step(.9965,h2(g.xy+g.z*17.3))*smoothstep(.12,.5,y)*(1.-cl); vec3 f=fract(d*190.)-.5; c+=vec3(.75,.85,1.)*st*exp(-dot(f,f)*14.)*1.3*(.6+.4*sin(uT*2.+g.x*3.+g.y));
        c=mix(c,vec3(.045,.066,.092)+vec3(.55,.62,.68)*pow(max(m,0.),26.)*.42,cl*.72);
        c+=vec3(.30,.42,.55)*(pow(max(m,0.),900.)*.7+pow(max(m,0.),60.)*.10);
        float disc=smoothstep(.99935,.99950,m); vec3 mr=normalize(cross(uMoon,vec3(0,1,0))); vec2 mp=vec2(dot(d,mr),dot(d,cross(mr,uMoon)))*60.;
        c=mix(c,vec3(1.5,1.45,1.3)*(.62+.55*smoothstep(.25,.75,fbm(mp*1.6+3.))),disc*(1.-cl*.55));
        gl_FragColor=vec4(c,1.);
      }`,
  });
}
