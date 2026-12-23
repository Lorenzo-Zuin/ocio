// Acqua: simulazione di onde su una griglia che segue la barca, più il moto ondoso di fondo.
import * as THREE from './three.js';
import { U, WAVE, LIT } from './shaders.js';
import { clamp } from './util.js';

const N = 256, M = N - 1, DX = .5;
export class Waves {
  constructor(map) {
    this.map = map; const n = N * N;
    this.h = new Float32Array(n); this.v = new Float32Array(n); this.f = new Float32Array(n); this.mask = new Uint8Array(n); this.b0 = new Float32Array(n); this.b1 = new Float32Array(n); this.t0 = []; this.t1 = [];
    this.data = new Float32Array(n * 2); this.tex = new THREE.DataTexture(this.data, N, N, THREE.RGFormat, THREE.FloatType);
    this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; U.tSim.value = this.tex; this.time = 0; this.ox = null; this.marea = 0;
  }
  recenter(x, z) {
    const ox = Math.floor(x / DX) - N / 2, oz = Math.floor(z / DX) - N / 2, clear = (i, j) => { const k = (j & M) * N + (i & M); this.h[k] = this.v[k] = this.f[k] = this.b0[k] = this.b1[k] = 0; this.mask[k] = this.map.sample((i + .5) * DX, (j + .5) * DX) > .1 ? 1 : 0; };
    if (this.ox === null || Math.abs(ox - this.ox) >= N || Math.abs(oz - this.oz) >= N) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) clear(ox + i, oz + j); }
    else {
      const sx = ox - this.ox, sz = oz - this.oz;
      for (let c = 0; c < Math.abs(sx); c++) { const i = sx > 0 ? this.ox + N + c : this.ox - 1 - c; for (let j = 0; j < N; j++) clear(i, oz + j); }
      for (let c = 0; c < Math.abs(sz); c++) { const j = sz > 0 ? this.oz + N + c : this.oz - 1 - c; for (let i = 0; i < N; i++) clear(ox + i, j); }
    }
    this.ox = ox; this.oz = oz; U.uSimC.value.set(x, z, this.marea);
  }
  inside(x, z, m = 6) { const i = x / DX - this.ox, j = z / DX - this.oz; return i > m && j > m && i < N - m && j < N - m; }
  // volume di scafo immerso: spostandosi solleva l'acqua a prua e la richiama a poppa
  stamp(x, z, a, len, beam, depth) {
    if (!this.inside(x, z, 4)) return; const s = Math.sin(a), c = Math.cos(a), r = len / 2 + 1, i0 = Math.floor((x - r) / DX), i1 = Math.ceil((x + r) / DX), j0 = Math.floor((z - r) / DX), j1 = Math.ceil((z + r) / DX);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = (i + .5) * DX - x, pz = (j + .5) * DX - z, l = Math.abs(px * s + pz * c) / (len / 2), w = Math.abs(-px * c + pz * s) / (beam / 2 + .25); if (l >= 1 || w >= 1) continue;
      const k = (j & M) * N + (i & M), d = depth * (1 - l * l * l * l) * (1 - w * w); if (this.b1[k] === 0) this.t1.push(k); if (d > this.b1[k]) this.b1[k] = d;
    }
  }
  foam(x, z, r, a) { if (!this.inside(x, z, 4)) return; const i0 = Math.floor((x - r) / DX), i1 = Math.ceil((x + r) / DX), j0 = Math.floor((z - r) / DX), j1 = Math.ceil((z + r) / DX); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = 1 - Math.hypot((i + .5) * DX - x, (j + .5) * DX - z) / r; if (q > 0) { const k = (j & M) * N + (i & M); this.f[k] = Math.min(1.4, this.f[k] + a * q); } } }
  splash(x, z, r, a) { if (!this.inside(x, z, 6)) return; const R = Math.ceil(r / DX); const ci = Math.floor(x / DX), cj = Math.floor(z / DX); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const q = 1 - Math.hypot(i, j) * DX / r; if (q > 0) this.v[((cj + j) & M) * N + ((ci + i) & M)] += a * q; } }
  step() {
    const { h, v, f, mask, b0, b1 } = this, G = .95;
    for (const k of this.t1) { h[k] += (b1[k] - b0[k]) * G; b0[k] = 0; } for (const k of this.t0) if (b0[k] !== 0) { h[k] -= b0[k] * G; b0[k] = 0; }
    this.b0 = b1; this.b1 = b0; const t = this.t0; this.t0 = this.t1; t.length = 0; this.t1 = t;
    const C = .034;
    for (let j = 0; j < N; j++) {
      const r = j * N, u = ((j - 1) & M) * N, d = ((j + 1) & M) * N;
      for (let i = 0; i < N; i++) {
        const k = r + i; if (!mask[k]) continue; const c = h[k], l = r + ((i - 1) & M), g = r + ((i + 1) & M), p = u + i, q = d + i;
        const lap = (mask[l] ? h[l] : c) + (mask[g] ? h[g] : c) + (mask[p] ? h[p] : c) + (mask[q] ? h[q] : c) - 4 * c; v[k] = (v[k] + lap * C) * .9955;
      }
    }
    for (let k = 0; k < h.length; k++) if (mask[k]) { let x = (h[k] + v[k]) * .9985; if (x > .9) x = .9; else if (x < -.7) x = -.7; h[k] = x; const s = v[k] > .022 ? (v[k] - .022) * 2.2 : 0; f[k] = f[k] * .9835 + s; }
    for (let e = 0; e < 9; e++) { const w = .82 + e * .02; for (let i = 0; i < N; i++) for (const k of [((this.oz + e) & M) * N + i, ((this.oz + N - 1 - e) & M) * N + i, i * N + ((this.ox + e) & M), i * N + ((this.ox + N - 1 - e) & M)]) { h[k] *= w; v[k] *= w; } }
  }
  upload() { const { h, f, data } = this; for (let k = 0, o = 0; k < h.length; k++) { data[o++] = h[k]; data[o++] = f[k]; } this.tex.needsUpdate = true; }
  sim(x, z) { if (!this.inside(x, z, 2)) return 0; const u = x / DX - .5, w = z / DX - .5, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, H = this.h, k = (p, q) => H[(q & M) * N + (p & M)]; return (k(i, j) * (1 - a) + k(i + 1, j) * a) * (1 - b) + (k(i, j + 1) * (1 - a) + k(i + 1, j + 1) * a) * b; }
  ambient(x, z) { const o = clamp((clamp(this.map.sample(x, z) / 40) - .2) / .8), a = .02 + .17 * o * o * (3 - 2 * o), t = this.time; return this.marea + a * (Math.sin(x * .31 + z * .16 + t * 1.85) + .7 * Math.sin(-x * .22 + z * .44 + t * 2.2) + .45 * Math.sin(x * .62 - z * .51 + t * 2.8) + .3 * Math.sin(-x * 1.1 - z * .6 + t * 3.5)); }
  height(x, z) { return this.ambient(x, z) + this.sim(x, z); }
}

// Normale di dettaglio ripetibile, con altezza nel canale alfa.
function rippleTexture() {
  const S = 256, H = new Float32Array(S * S), T = Math.PI * 2; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 46; k++) { const m = 2 + Math.floor(Math.pow(r(), 1.7) * 22), a = r() * T, kx = Math.round(Math.cos(a) * m), kz = Math.round(Math.sin(a) * m), p = r() * T, q = Math.hypot(kx, kz) || 1, A = 1 / Math.pow(q, 1.05); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const w = Math.sin((i * kx + j * kz) / S * T + p); H[j * S + i] += A * (1 - Math.sqrt(w * w + .05) * 1.2); } }
  let mn = 1e9, mx = -1e9; for (const h of H) { mn = Math.min(mn, h); mx = Math.max(mx, h); } const D = new Uint16Array(S * S * 4), hf = THREE.DataUtils.toHalfFloat, g = (i, j) => (H[(j & 255) * S + (i & 255)] - mn) / (mx - mn);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4, c = v => hf(clamp(v * 5 + .5)); D[o] = c(g(i + 1, j) - g(i - 1, j)); D[o + 1] = c(g(i, j + 1) - g(i, j - 1)); D[o + 2] = hf(1); D[o + 3] = hf(g(i, j)); }
  const t = new THREE.DataTexture(D, S, S, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export class Water {
  constructor() {
    const n = 230, f = s => 58 * s + 1500 * Math.sign(s) * Math.pow(Math.abs(s), 6), pos = new Float32Array((n + 1) ** 2 * 3), idx = [];
    for (let j = 0, o = 0; j <= n; j++) for (let i = 0; i <= n; i++) { pos[o++] = f(i / n * 2 - 1); pos[o++] = 0; pos[o++] = f(j / n * 2 - 1); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }); this.rt.texture.generateMipmaps = false;
    this.cam = new THREE.PerspectiveCamera(); this.tm = new THREE.Matrix4();
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...U, tRef: { value: this.rt.texture }, uTM: { value: this.tm }, tRip: { value: rippleTexture() }, uHull: { value: new THREE.Vector4(0, 0, 1, 0) }, uHullD: { value: new THREE.Vector2(2.5, .8) } },
      vertexShader: 'precision highp float; uniform float uT; uniform mat4 uTM; varying vec3 vW; varying vec4 vR;\n' + WAVE + `void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y=uSimC.z; vR=uTM*w; w.y=ambWave(w.xz)+simAt(w.xz).x; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: 'precision highp float; uniform float uT;\n' + WAVE + LIT + /* glsl */`
        varying vec3 vW; varying vec4 vR; uniform sampler2D tRef,tRip; uniform vec4 uHull; uniform vec2 uHullD;
        vec4 rip(vec2 p){ return texture2D(tRip,p); }
        void main(){
          vec2 p=vW.xz; vec2 hb=vec2(dot(p-uBoat.xz,uHull.xy),dot(p-uBoat.xz,vec2(-uHull.y,uHull.x)));
          if(uHull.z>.5){ float t=hb.x/uHullD.x; if(abs(hb.y)<uHullD.y*(1.-pow(uHull.w>.5?abs(t):max(t,0.),3.))&&abs(t)<1.) discard; }   // interno dello scafo
          float dist=distance(vW,cameraPosition), near=exp(-dist*.012);
          float op=openness(p); vec2 e=vec2(.5,0.); vec2 g=(.02+.17*smoothstep(.2,1.,op))*(vec2(.31,.16)*cos(dot(p,vec2(.31,.16))+uT*1.85)+vec2(-.154,.308)*cos(dot(p,vec2(-.22,.44))+uT*2.2)+vec2(.279,-.2295)*cos(dot(p,vec2(.62,-.51))+uT*2.8)+vec2(-.33,-.18)*cos(dot(p,vec2(-1.1,-.6))+uT*3.5));
          vec2 sd_=abs(p-uSimC.xy); bool nearSim=max(sd_.x,sd_.y)<61.; if(nearSim) g+=vec2(simAt(p+e.xy).x-simAt(p-e.xy).x, simAt(p+e.yx).x-simAt(p-e.yx).x);
          
          vec4 r1=rip(p*.061+uT*vec2(.011,.007)), r2=rip(p*.152*mat2(.8,.6,-.6,.8)-uT*vec2(.021,-.013)), r3=rip(p*.47*mat2(.6,-.8,.8,.6)+uT*vec2(.03,.041));
          vec2 dt=(r1.xy-.502)*.34+(r2.xy-.502)*.26+(r3.xy-.502)*.20*near; dt*=mix(.42,1.,smoothstep(.1,.9,op));
          vec2 slope=g*1.25*exp(-dist*.007)+dt; vec3 n=normalize(vec3(-slope.x,1.,-slope.y)), v=normalize(cameraPosition-vW);
          // riflesso planare, allungato in verticale come sull'acqua mossa
          vec2 uv=vR.xy/vR.w; vec3 vn=(viewMatrix*vec4(n,0.)).xyz-(viewMatrix*vec4(0.,1.,0.,0.)).xyz; vec2 off=vec2(vn.x*.36,-vn.y*.62); off*=smoothstep(0.,7.,dist)*.85+.15;
          float st=.010+.020*smoothstep(4.,60.,dist); vec3 rf=vec3(0.); float ws=0.;
          for(int i=0;i<5;i++){ float k=(float(i)-2.)*1.45; float w=exp(-k*k*.16); vec2 q=clamp(uv+off+vec2(0.,k*st),.001,.999); rf+=min(texture2D(tRef,q).rgb,vec3(5.))*w; ws+=w; } rf/=ws;
          float c0=max(dot(n,v),0.), F=.035+.965*pow(1.-c0,4.2); F=clamp(F*1.15,0.,.93);
          vec3 lp=lampAt(p); vec3 body=vec3(.005,.016,.016)+vec3(.016,.040,.032)*lp*1.2+vec3(.006,.022,.020)*max(g.x*uMoon.x+g.y*uMoon.z,0.);
          float ld=length(vW-uBoat.xyz); body+=uLed*(.17*exp(-ld*ld*.16)+.016*exp(-ld*.45));                // luce sotto lo scafo
          { vec3 d=vW-uHeadP; float r=length(d); d/=r; body+=vec3(.10,.20,.16)*smoothstep(.82,.985,dot(d,uHeadD))*uHead*26./(r*r+60.); }
          vec3 c=mix(body,rf,F);
          vec3 h=normalize(v+uMoon); float sp=pow(max(dot(n,h),0.),220.)*smoothstep(.12,.9,op); c+=vec3(.62,.80,.95)*sp*1.7;
          // schiuma
          float fo=nearSim?simAt(p).y:0., fn=r2.a*.55+rip(p*.36+uT*.012).a*.6; float shore=(1.-smoothstep(.0,.018,op))*.32*(.6+.4*sin(uT*1.3+p.x*.7+p.y*.6));
          fo=max(fo,shore); float fd=rip(p*.83-uT*.02).a*.5+rip(p*.21).a*.5; float fm=smoothstep(.60,.92,fo*1.05+fn*.55+fd*.45-.36)*smoothstep(.03,.14,fo); fm=clamp(fm*(.55+.75*fd)+smoothstep(.8,1.35,fo)*.35,0.,1.);
          if(fm>.004){ vec3 fc=vec3(.60,.68,.70)*(lightOn(vec3(0.,1.,0.),vW)*1.15+vec3(.075,.095,.105)); c=mix(c,fc,fm*.88); }
          { float ms=smoothstep(.40,.75,rip(p*.0065+uT*vec2(.0009,.0005)).a)*smoothstep(14.,80.,dist)*.30; c=mix(c,uFog*1.9+lp*.10,ms); }
          gl_FragColor=vec4(fogged(c,vW),1.);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false;
  }
  resize(w, h) { this.rt.setSize(Math.max(8, w | 0), Math.max(8, h | 0)); }
  reflect(renderer, scene, cam) {
    const v = this.cam, p = cam.position, m = U.uSimC.value.z; v.position.set(p.x, 2 * m - p.y, p.z);
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).add(p), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); v.up.set(u.x, -u.y, u.z); v.lookAt(f.x, 2 * m - f.y, f.z);
    v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    this.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    this.mesh.visible = false; U.uMirror.value = 1 + m; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, v); renderer.setRenderTarget(null); U.uMirror.value = 0; this.mesh.visible = true;
  }
}
