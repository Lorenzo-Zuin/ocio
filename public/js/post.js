// Post-elaborazione: occlusione ambientale, alone luminoso, curva cromatica.
import * as THREE from './three.js';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', P = 'precision highp float; varying vec2 vUv;\n';
export class Post {
  constructor(renderer) {
    this.r = renderer; const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.mips = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, o)); this.up = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, o));
    const M = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: P + f, depthTest: false, depthWrite: false }), v = x => ({ value: x });
    this.mDown = M({ t: v(null), px: v(new THREE.Vector2()), first: v(0) }, `uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(float x,float y){ vec3 c=texture2D(t,vUv+px*vec2(x,y)).rgb; if(first>.5){ c=min(c,vec3(12.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.35,1.5,l)*.9/(1.+l*.06); } return c; }
      void main(){ vec3 a=s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.); vec3 b=s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.); vec3 d=s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.); gl_FragColor=vec4(a*.125+b*.0625+d*.03125+s(0.,0.)*.125,1.); }`);
    this.mUp = M({ t: v(null), b: v(null), px: v(new THREE.Vector2()), k: v(1) }, `uniform sampler2D t,b; uniform vec2 px; uniform float k; vec3 s(float x,float y){ return texture2D(t,vUv+px*vec2(x,y)).rgb; } void main(){ vec3 c=s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.); gl_FragColor=vec4(c/16.*k+texture2D(b,vUv).rgb,1.); }`);
    this.mAO = M({ d: v(null), inv: v(new THREE.Matrix4()), pr: v(new THREE.Matrix4()), px: v(new THREE.Vector2()) }, `uniform sampler2D d; uniform mat4 inv,pr; uniform vec2 px; vec3 pos(vec2 u){ vec4 p=inv*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 p=pos(vUv); if(-p.z>90.){ gl_FragColor=vec4(1.); return; } vec3 a=pos(vUv+vec2(px.x,0.))-p,b=p-pos(vUv-vec2(px.x,0.)),c=pos(vUv+vec2(0.,px.y))-p,e=p-pos(vUv-vec2(0.,px.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
        float an=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283,o=0.; float R=.9; for(int i=0;i<14;i++){ float f=(float(i)+.5)/14.,q=an+float(i)*2.4; vec2 s=vec2(cos(q),sin(q))*sqrt(f)*R*vec2(pr[0][0],pr[1][1])*.5/-p.z; vec3 v=pos(vUv+s)-p; float l=dot(v,v); o+=max(0.,dot(v,n)-.03-.004*-p.z)/(l+.05)*smoothstep(R*R*2.5,0.,l); }
        gl_FragColor=vec4(vec3(clamp(1.-o/14.*1.7,0.,1.)),1.); }`);
    this.mOut = M({ t: v(null), b: v(null), ao: v(null), apx: v(new THREE.Vector2()), sp: v(0), time: v(0), asp: v(1), fade: v(1), hit: v(0) }, `uniform sampler2D t,b,ao; uniform vec2 apx; uniform float sp,time,asp,fade,hit;
      vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081); return clamp(c*x,0.,1.); }
      void main(){ vec2 q=vUv-.5; float r=length(q*vec2(asp,1.)); vec3 c; float k=sp*smoothstep(.32,1.05,r);
        if(k>.002){ c=vec3(0.); float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for(int i=0;i<8;i++) c+=min(texture2D(t,vUv-q*k*.065*(float(i)+j)/8.).rgb,vec3(6.)); c/=8.; } else c=texture2D(t,vUv).rgb;
        if(hit>.02&&k<=.002){ float s=.012*hit*r*r; c.r=texture2D(t,vUv-q*s).r; c.b=texture2D(t,vUv+q*s).b; }
        float o=0.; for(int i=0;i<4;i++) for(int j=0;j<4;j++) o+=texture2D(ao,vUv+apx*(vec2(float(i),float(j))-1.5)).r; o/=16.; float l=dot(c,vec3(.3,.6,.1)); c*=mix(o,1.,smoothstep(.25,.9,l));
        c+=texture2D(b,vUv).rgb*.17; c*=2.15; c=aces(c); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.03); c=mix(c,c*c*(3.-2.*c),.18); c+=vec3(-.004,.002,.008)*(1.-c);
        c*=1.-.42*smoothstep(.45,1.15,r); c=pow(max(c,0.),vec3(1./2.2)); c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; gl_FragColor=vec4(c*fade,1.); }`);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.quad); this.c = new THREE.Camera();
  }
  resize(w, h) { this.w = w; this.h = h; this.scene.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips[i].setSize(a, b); this.up[i].setSize(a, b); } this.mOut.uniforms.asp.value = w / h; }
  pass(m, rt) { this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.s, this.c); }
  render(cam, u) {
    const A = this.mAO.uniforms; A.d.value = this.scene.depthTexture; A.inv.value.copy(cam.projectionMatrixInverse); A.pr.value.copy(cam.projectionMatrix); A.px.value.set(1 / this.w, 1 / this.h); this.pass(this.mAO, this.ao);
    let src = this.scene; const D = this.mDown.uniforms, Q = this.mUp.uniforms; this.mips.forEach((m, i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; this.pass(this.mDown, m); src = m; });
    for (let i = 4; i >= 0; i--) { const t = i === 4 ? this.mips[5] : this.up[i + 1]; Q.t.value = t.texture; Q.b.value = this.mips[i].texture; Q.px.value.set(1 / t.width, 1 / t.height); Q.k.value = .92; this.pass(this.mUp, this.up[i]); }
    const O = this.mOut.uniforms; O.t.value = this.scene.texture; O.b.value = this.up[0].texture; O.ao.value = this.ao.texture; O.apx.value.set(1 / this.ao.width, 1 / this.ao.height); for (const k in u) O[k].value = u[k]; this.pass(this.mOut, null);
  }
}
