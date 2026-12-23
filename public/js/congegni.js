// Congegni delle barche: ognuna ne ha uno, con cui disturbare gli avversari in gara o farsi strada nel traffico.
// In gara il lancio passa dal server; ogni giocatore calcola da sé che cosa succede alla propria barca e avvisa gli altri quando viene colpito.
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { litMaterial, U, WAVE, LIT } from './shaders.js';
import { clamp, damp, lerp, smooth, wrapAngle } from './util.js';
import { CONGEGNI, PRIMO, COLPO } from './regole.js';
import { NOMI } from './barche.js';

const ONDA = 26, GETTO = 27, VITA = { onda: .9, fumo: 12, rete: 22, olio: 16, getto: 2.6, siluro: 6.5 }, BASE = 'precision highp float; uniform float uT;\n';
const DETTO = { onda: 'Onda d’urto', fumo: 'Fumo', rete: 'Rete nell’elica', olio: 'Olio in acqua', getto: 'Getto d’acqua', siluro: 'Siluro' };

// superficie che segue l'acqua: `disegno` calcola il colore c e l'opacità a dal punto v, che va da -1 a 1
const telo = (r, disegno) => new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2, 18, 18).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: { ...U, uV: { value: 0 }, uS: { value: Math.random() * 9 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
  vertexShader: BASE + WAVE + `varying vec2 v; varying vec3 vW; void main(){ v=position.xz/${r.toFixed(1)}; vec4 w=modelMatrix*vec4(position,1.); w.y=ambWave(w.xz)+simAt(w.xz).x+.05; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: BASE + LIT + `uniform float uV,uS; uniform sampler2D tNoise; varying vec2 v; varying vec3 vW; float N(vec2 p){ return texture2D(tNoise,p/256.+.5).r; } void main(){ if(uMirror>.5) discard; vec3 c=vec3(0.); float a=0.; ${disegno} a*=uV; if(a<.01) discard; gl_FragColor=vec4(fogged(c,vW),a); }`,
}));
const OLIO = 'float r=length(v), b=N(v*3.+uS)*.5+N(v*8.-uS)*.3; float m=smoothstep(.98,.72,r+(b-.4)*.55); float f=r*3.4+b*3.2+uT*.10+dot(normalize(cameraPosition-vW),vec3(.7,1.3,.4))*2.2; vec3 t=.5+.5*cos(6.283*(f*vec3(1.,1.12,1.27)+vec3(0.,.33,.67))); t=mix(vec3(dot(t,vec3(.34))),t,.42); vec3 l=lampAt(vW.xz); float o=.35+.65*smoothstep(.35,.8,b+r*.25); c=vec3(.004,.005,.007)+t*t*o*(.055+l*.34+uLed*.05); a=m*.9;';
const RETE = 'vec2 q=abs(fract(v*7.+.06*sin(v.yx*9.+uT*.8+uS))-.5); float g=smoothstep(.40,.47,max(q.x,q.y)); float r=max(abs(v.x),abs(v.y)); c=vec3(.62,.50,.30)*(lightOn(vec3(0.,1.,0.),vW)*1.5+.10); a=g*step(r,.97)*.95; c=mix(c,vec3(.62,.50,.30)*.5,step(.93,r)*g);';

export function createCongegni({ $, G, P, map, waves, scene, snd, toast, traffic, emit, rnd, danno, style, shout, viva, gara }) {
  const g = { carica: 0 }, attivi = [], id = () => gara().io?.id; let orologio = 0, tanto = 0, tipoV = '', bip = 0, versoMe = false;
  const ora = () => gara().on ? gara().tempo() : orologio, volume = (x, z) => clamp(1.05 - Math.hypot(x - P.x, z - P.z) / 95), mia = o => o.id === null || o.id === id();
  const barca = o => mia(o) ? P : G.rivali.find(r => r.id === o.id), avanti = (b, d, l = 0) => { const s = Math.sin(b.a), c = Math.cos(b.a); return [b.x + s * d - c * l, b.z + c * d + s * l]; };
  // acqua libera fra due punti: i palazzi fermano le onde, i getti e lo sguardo dei siluri
  const vista = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az); for (let q = 1.5; q < l; q += 1.5) if (map.sample(lerp(ax, bx, q / l), lerp(az, bz, q / l)) < 0) return false; return true; };
  const distanza = (x, z, b) => { const s = Math.sin(b.a), c = Math.cos(b.a); let m = 1e9; for (const [o, r] of b.shape) m = Math.min(m, Math.hypot(x - b.x - s * o, z - b.z - c * o) - r); return m; };
  const gente = () => gara().on ? [] : traffic.list.filter(o => !o.dead && Math.hypot(o.x - P.x, o.z - P.z) < 130), spinge = (o, x, z, v) => { const k = v / Math.sqrt(o.mass); o.kx += x * k; o.kz += z * k; }, protesta = o => { if (!o.say || o.say < 7) { o.say = 9; shout(o); } };
  // nelle altre modalità il congegno serve a liberare il canale: conta una volta per lancio
  const libera = o => { if (o.fatto || gara().on) return; o.fatto = true; style('Strada libera', 40); };

  // ---- fumo ----
  const NF = 130, fp = Array.from({ length: NF }, () => ({ l: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, r: 1, s: 0 })), fg = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 2); let fi = 0, fumo = false;
  fg.index = quad.index; fg.setAttribute('position', quad.attributes.position); const fa = new THREE.InstancedBufferAttribute(new Float32Array(NF * 4), 4), fb = new THREE.InstancedBufferAttribute(new Float32Array(NF * 2), 2); fg.setAttribute('aP', fa); fg.setAttribute('aL', fb); fg.instanceCount = NF;
  const nube = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false,
    vertexShader: BASE + 'attribute vec4 aP; attribute vec2 aL; varying vec2 v,vL; varying vec3 vW; void main(){ v=position.xy; vL=aL; vec4 m=viewMatrix*vec4(aP.xyz,1.); float s=sin(aL.y*6.+uT*.12),c=cos(aL.y*6.+uT*.12); m.xy+=mat2(c,s,-s,c)*position.xy*aP.w*step(.001,aL.x); vW=aP.xyz; gl_Position=projectionMatrix*m; }',
    fragmentShader: BASE + LIT + 'uniform sampler2D tNoise; varying vec2 v,vL; varying vec3 vW; void main(){ if(uMirror>.5) discard; float r=length(v); if(r>1.) discard; float n=texture2D(tNoise,v*.012+vL.y+.5).r*.6+texture2D(tNoise,v*.03-vL.y).r*.4; float a=smoothstep(1.,.15,r+(n-.5)*.7)*vL.x; if(a<.006) discard; vec3 l=lampAt(vW.xz); vec3 c=vec3(.115,.135,.150)*(.75+.5*n)+l*.16+uLed*.10/(1.+dot(vW-uBoat.xyz,vW-uBoat.xyz)*.03); gl_FragColor=vec4(fogged(c,vW),a*.62); }' }));
  nube.frustumCulled = false; nube.visible = false; nube.renderOrder = 5; scene.add(nube);
  const sbuffo = (x, z, vx, vz) => { const p = fp[fi = (fi + 1) % NF]; Object.assign(p, { l: 1, x: x + rnd(-.5, .5), y: waves.marea + rnd(.5, 1.1), z: z + rnd(-.5, .5), vx: vx * .22 + rnd(-.5, .5), vz: vz * .22 + rnd(-.5, .5), r: rnd(.9, 1.3), s: Math.random() }); fumo = true; };
  const fumoPasso = dt => {
    if (!fumo) return 0; let vivi = 0, d = 0; const [ex, ez] = avanti(P, 2);
    fp.forEach((p, i) => { if (p.l > 0) { p.l -= dt / 8; vivi++; const e = Math.exp(-1.1 * dt); p.vx = p.vx * e + .10 * dt; p.vz *= e; p.x += p.vx * dt; p.z += p.vz * dt; p.y += .10 * dt; p.r += (4.3 - p.r) * .75 * dt; const w = map.sample(p.x, p.z); if (w < .5) { const n = map.grad(p.x, p.z); p.x += n[0] * (.5 - w) * .2; p.z += n[1] * (.5 - w) * .2; } const q = Math.hypot(p.x - ex, p.z - ez); if (q < p.r) d += (1 - q / p.r) * smooth(0, .25, p.l); } fa.setXYZW(i, p.x, p.y + p.r * .35, p.z, p.r); fb.setXY(i, p.l > 0 ? smooth(0, .3, p.l) * smooth(1, .93, p.l) : 0, p.s); });
    fa.needsUpdate = fb.needsUpdate = true; nube.visible = fumo = vivi > 0; return clamp(d * .75);
  };

  // ---- siluro ----
  const materia = litMaterial({ gloss: .4 }); let modello = null; const siluroGeo = () => { if (modello) return modello; const S = new Geo(); S.cyl(.15, .15, 1.25, 0, 0, 0, '#2a3034', -1.1, 14, Math.PI / 2).sph(.15, 0, 0, .62, '#d3262e', -1.1, 1, 1, 1.7).cyl(.06, .15, .4, 0, 0, -.8, '#8d959a', -1.4, 12, Math.PI / 2).cyl(.153, .153, .09, 0, 0, .3, '#e9e6de', -.6, 14, Math.PI / 2).sph(.07, 0, .02, -1.02, '#ffb040', 5); for (const [w, h] of [[.5, .03], [.03, .5]]) S.box(w, h, .22, 0, 0, -.82, '#3a4247', -1); return modello = S.build(); };
  const anelloGeo = new THREE.RingGeometry(.86, 1, 72, 1).rotateX(-Math.PI / 2), anello = () => new THREE.Mesh(anelloGeo, new THREE.ShaderMaterial({ uniforms: { k: { value: 1 }, c: { value: new THREE.Color(.5, 1.2, 1.1) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float r; void main(){ r=length(position.xz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; varying float r; uniform float k; uniform vec3 c; void main(){ gl_FragColor=vec4(c*smoothstep(.86,.99,r)*smoothstep(1.,.985,r)*k,1.); }' }));
  let galle = null; const galleggianti = () => { if (galle) return galle; const S = new Geo(); for (let i = 0; i < 16; i++) { const l = i >> 2, t = (i & 3) / 4 * 4.8 - 2.4, [x, z] = [[t, -2.4], [2.4, t], [-t, 2.4], [-2.4, -t]][l]; S.sph(.15, x, 0, z, i % 4 ? '#e0762a' : '#f0ead8', i % 4 ? .5 : .7, 1, .8, 1); } return galle = S.build(); };

  // ---- effetti sulla propria barca ----
  // `q` è la forza da 0 a 1; la merce soffre solo nelle gare a punti
  const subisce = (o, q, testo) => {
    if (o.toccato) return false; o.toccato = true; danno(q * 9, false); if (G.phase === 'recapito' && gara().on && gara().S.opz.vince === 'punti') G.integ = Math.max(0, G.integ - q * .10 * G.job.frag * P.F.stiva);
    toast(`${DETTO[o.k]} di ${barca(o)?.nome ?? 'un avversario'}`, 'bad'); gara().colpito(o.id, o.n); return true;
  };
  const colpo = (dx, dz, v, giro, s) => { const m = Math.sqrt(P.F.massa); P.vx += dx * v / m; P.vz += dz * v / m; P.r = clamp(P.r + giro / m, -2.6, 2.6); P.eff.stordito = Math.max(P.eff.stordito, s); P.eff.spinto = 1.6; };
  const scoppio = (x, z) => { waves.splash(x, z, 3.4, -.30); snd.play('scoppio', volume(x, z)); for (let i = 0; i < 90; i++) { const a = rnd(0, 6.28), q = rnd(0, 1.3); emit(x + Math.cos(a) * q, waves.marea + .1, z + Math.sin(a) * q, Math.cos(a) * rnd(.3, 3.4), rnd(3, 10.5), Math.sin(a) * rnd(.3, 3.4), rnd(.10, .42), rnd(.6, 1.6)); } };
  const via = o => { o.fine = true; if (o.mesh) { o.mesh.removeFromParent(); for (const m of [o.mesh, ...o.mesh.children]) if (m.material !== materia) m.material?.dispose(); if (o.k !== 'onda') o.mesh.geometry.type === 'PlaneGeometry' && o.mesh.geometry.dispose(); o.mesh = null; } };
  const subito = () => gara().on ? G.mode !== 'over' && gara().io?.fine == null : viva();   // chi ha già finito non subisce niente

  const COSA = {
    onda: {
      nasce(o) { o.mesh = anello(); snd.play('onda', volume(o.x, o.z)); G.shake = Math.min(1, G.shake + .5 * volume(o.x, o.z)); },
      passo(o, dt) {
        const r = Math.min(ONDA, 1 + o.eta * 36), k = 1 - r / ONDA; o.mesh.position.set(o.x, waves.marea + .35, o.z); o.mesh.scale.set(r, 1, r); o.mesh.material.uniforms.k.value = .25 + 1.5 * k; for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28), x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r; if (map.sample(x, z) > .4) { waves.splash(x, z, 1.5, .045 + .05 * k); if (k > .2) emit(x, waves.marea + .1, z, Math.cos(a) * 3, rnd(.8, 2.6), Math.sin(a) * 3, rnd(.05, .14), rnd(.3, .6)); } }
        for (const q of attivi) if (q.k === 'siluro' && !q.fine && q.id !== o.id && Math.hypot(q.x - o.x, q.z - o.z) < r) { scoppio(q.x, q.z); via(q); }
        if (!mia(o) && subito() && !o.toccato) { const dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz) || 1; if (d < r && d < ONDA && vista(o.x, o.z, P.x, P.z)) { const f = 1 - d / ONDA * .65; subisce(o, .35 * f, ''); colpo(dx / d, dz / d, 10.5 * f, rnd(-1, 1) > 0 ? 1.7 * f : -1.7 * f, 1.2); } }
        for (const t of gente()) { if (o.visti?.has(t)) continue; const dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz) || 1; if (d < r && vista(o.x, o.z, t.x, t.z)) { (o.visti ??= new Set()).add(t); spinge(t, dx / d, dz / d, 9 * (1 - d / ONDA * .6)); protesta(t); libera(o); } }
      },
    },
    fumo: {
      nasce(o) { snd.play('fumo', volume(o.x, o.z)); o.t = 0; },
      passo(o, dt) { const b = barca(o); if (o.eta < 4 && b && (o.t -= dt) <= 0) { o.t = .085; const [x, z] = avanti(b, -b.F.poppa); sbuffo(x, z, b.vx, b.vz); } if (o.eta > 1) for (const t of gente()) if (!o.visti?.has(t) && fp.some(p => p.l > .2 && Math.hypot(p.x - t.x, p.z - t.z) < p.r + 1)) { (o.visti ??= new Set()).add(t); t.fermo = 4; protesta(t); libera(o); } },
    },
    rete: {
      nasce(o) { o.mesh = telo(2.5, RETE); o.mesh.rotation.y = o.a; o.sugheri = new THREE.Mesh(galleggianti(), materia); o.mesh.add(o.sugheri); waves.splash(o.x, o.z, 2.6, -.06); snd.play('lancio', volume(o.x, o.z)); },
      passo(o) {
        o.mesh.position.set(o.x, 0, o.z); o.sugheri.position.y = waves.height(o.x, o.z) + .05; o.mesh.material.uniforms.uV.value = smooth(0, .4, o.eta) * smooth(VITA.rete, VITA.rete - 1.5, o.eta); if (o.eta < .5) return;
        if (!mia(o) && subito() && distanza(o.x, o.z, P) < 1.9 && P.air < .1) { P.eff.elica = 2.6; P.eff.spinto = 1.6; P.tank = Math.max(0, P.tank - .15); snd.play('rete'); subisce(o, .12, ''); return via(o); }
        for (const t of gente()) if (distanza(o.x, o.z, t) < 1.7) { t.fermo = 5; protesta(t); libera(o); return via(o); }
      },
    },
    olio: {
      nasce(o) { o.mesh = telo(6, OLIO); snd.play('lancio', volume(o.x, o.z)); },
      passo(o, dt) {
        const k = smooth(0, 1.2, o.eta); o.mesh.position.set(o.x, 0, o.z); o.mesh.scale.set(.35 + .65 * k, 1, .35 + .65 * k); o.mesh.material.uniforms.uV.value = smooth(0, .3, o.eta) * smooth(VITA.olio, VITA.olio - 2.5, o.eta); if (o.eta < .4) return; const r = 1.8 + 3.2 * k;
        if (!mia(o) && subito() && distanza(o.x, o.z, P) < r && P.air < .1) { if (!P.eff.olio && P.speed > 3) P.r = clamp(P.r + (rnd(-1, 1) > 0 ? 1.3 : -1.3), -2.6, 2.6); P.eff.olio = 1.7; P.eff.spinto = 2; subisce(o, .08, ''); }
        for (const t of gente()) if (distanza(o.x, o.z, t) < r - 1) { t.a += Math.sin(o.eta * 5) * 1.1 * dt; if (!o.visti?.has(t)) { (o.visti ??= new Set()).add(t); protesta(t); libera(o); } }
      },
    },
    getto: {
      nasce(o) { snd.play('getto', volume(o.x, o.z)); o.bagna = 0; },
      passo(o, dt) {
        const b = barca(o); if (!b) return via(o); const [y0, l0] = b.F.bocca || [1.4, 2.4], [x, z] = avanti(b, l0), fx = Math.sin(b.a), fz = Math.cos(b.a), y = b.y + y0; const G0 = Math.min(22, 900 * dt); for (let i = 0; i < G0; i++) { const k = rnd(25, 28), t = Math.random() * dt, q = i % 4 ? .45 : 1.3; emit(x + fx * k * t, y, z + fz * k * t, fx * k + b.vx * .6 + rnd(-q, q), rnd(3.2, 4.2), fz * k + b.vz * .6 + rnd(-q, q), rnd(.16, .34), rnd(.75, 1.05)); }
        const cade = GETTO * .85; if (map.sample(x + fx * cade, z + fz * cade) > .4) waves.foam(x + fx * cade, z + fz * cade, 1.6, dt * 5);
        const preso = (q, r) => { const dx = q.x - x, dz = q.z - z, l = dx * fx + dz * fz, w = Math.abs(dx * fz - dz * fx); return l > -1 && l < GETTO && w < r + 1 + l * .06 && vista(x, z, q.x, q.z) ? 1 - l / GETTO * .45 : 0; };
        if (!mia(o) && subito()) { const f = preso(P, P.F.raggio); if (f) { const v = 17 * f * dt / Math.sqrt(P.F.massa), s = (P.x - x) * fz - (P.z - z) * fx; P.vx += fx * v; P.vz += fz * v; P.r = clamp(P.r + (s > 0 ? 1 : -1) * 2.6 * f * dt, -2.6, 2.6); P.eff.spinto = 1.4; o.bagna += dt; tanto = Math.max(tanto, .95); tipoV = 'acqua'; if (o.bagna > .25) subisce(o, .16, ''); } }
        for (const t of gente()) { const f = preso(t, t.beam / 2); if (f) { spinge(t, fx, fz, 15 * f * dt); if (!o.visti?.has(t)) { (o.visti ??= new Set()).add(t); protesta(t); libera(o); } } }
      },
    },
    siluro: {
      nasce(o) { o.mesh = new THREE.Mesh(siluroGeo(), materia); o.mesh.rotation.order = 'YXZ'; o.strada = null; o.rt = 0; o.muro = 0; snd.play('siluro', volume(o.x, o.z)); },
      passo(o, dt) {
        const T = o.b === null ? null : o.b === id() ? P : typeof o.b === 'object' ? (o.b.dead ? null : o.b) : G.rivali.find(r => r.id === o.b), v = 23.5; let mira = null;
        // vede il bersaglio e gli va incontro; altrimenti segue i canali che portano da lui
        if (T) { if (vista(o.x, o.z, T.x, T.z)) { const d = Math.hypot(T.x - o.x, T.z - o.z); mira = [T.x + (T.vx || 0) * d / v * .7, T.z + (T.vz || 0) * d / v * .7]; } else { if ((o.rt -= dt) <= 0) { o.rt = .6; const n = map.nearestEdge(T.x, T.z); o.strada = map.route(o.x, o.z, { x: T.x, z: T.z, edge: n.e, t: n.t }).pts; } const p = o.strada; if (p) { let i = p.length - 1; while (i > 1 && !vista(o.x, o.z, p[i].x, p[i].z)) i--; mira = [p[i].x, p[i].z]; } } }
        if (mira) o.a = wrapAngle(o.a + clamp(wrapAngle(Math.atan2(mira[0] - o.x, mira[1] - o.z) - o.a) * 5, -2.7, 2.7) * dt); o.x += Math.sin(o.a) * v * dt; o.z += Math.cos(o.a) * v * dt;
        const w = map.sample(o.x, o.z) - .5; if (w < 0) { const [nx, nz] = map.grad(o.x, o.z); o.x -= nx * w; o.z -= nz * w; const s = Math.sin(o.a), c = Math.cos(o.a), k = s * -nz + c * nx > 0 ? 1 : -1; if (s * nx + c * nz < 0) o.a = wrapAngle(o.a + clamp(wrapAngle(Math.atan2(-nz * k, nx * k) - o.a), -9 * dt, 9 * dt)); if ((o.muro += dt) > .7) { scoppio(o.x, o.z); return via(o); } } else o.muro = Math.max(0, o.muro - dt);
        o.mesh.position.set(o.x, waves.height(o.x, o.z) + .04, o.z); o.mesh.rotation.set(0, o.a, o.eta * 7); const s = Math.sin(o.a), c = Math.cos(o.a); waves.stamp(o.x, o.z, o.a, 2, .5, .16); waves.foam(o.x - s, o.z - c, .8, dt * 16); emit(o.x - s * .9, waves.marea + .12, o.z - c * .9, rnd(-.7, .7), rnd(.8, 2.4), rnd(-.7, .7), rnd(.04, .13), rnd(.3, .6));
        if (T === P && subito()) { versoMe = true; const d = Math.hypot(o.x - P.x, o.z - P.z); if ((bip -= dt) <= 0) { bip = lerp(.09, .5, clamp(d / 70)); snd.play('bip'); } if (distanza(o.x, o.z, P) < .9) { scoppio(o.x, o.z); P.vy += 5.2; P.vx *= .35; P.vz *= .35; colpo(s, c, 4, rnd(-1, 1) > 0 ? 2 : -2, 1.4); subisce(o, .55, ''); return via(o); } }
        for (const t of gente()) if (distanza(o.x, o.z, t) < .6) { scoppio(o.x, o.z); spinge(t, s, c, 9); t.fermo = 2; protesta(t); libera(o); return via(o); }
      },
    },
  };

  const nasce = o => { Object.assign(o, { eta: 0, toccato: false, fine: false }); attivi.push(o); COSA[o.k].nasce(o); if (o.mesh) { o.mesh.renderOrder = o.k === 'rete' || o.k === 'olio' ? 3 : 6; if (o.k === 'siluro') o.mesh.renderOrder = 0; scene.add(o.mesh); } return o; };
  // bersaglio del siluro: il più vicino davanti alla prua, meglio se in vista
  const bersaglio = () => { let m = 1e9, b = null; const prova = (q, chi) => { const dx = q.x - P.x, dz = q.z - P.z, d = Math.hypot(dx, dz), a = Math.abs(wrapAngle(Math.atan2(dx, dz) - P.a)); if (d > 125 || a > 1.5) return; const k = d * (1 + a * .6) * (vista(P.x, P.z, q.x, q.z) ? 1 : 1.8); if (k < m) { m = k; b = chi; } }; if (gara().on) { for (const r of G.rivali) if (!r.arrivato && r.mesh) prova(r, r.id); } else for (const t of gente()) prova(t, t); return b; };
  g.pronto = () => viva() && g.carica <= 0 && (!gara().on || (gara().S.opz.congegni && !gara().bloccata && gara().io.fine === null));
  g.usa = () => {
    if (!g.pronto()) { if (viva() && g.attivo()) snd.play('vuoto'); return false; } const k = P.F.congegno, dietro = k === 'rete' ? -P.F.poppa - 1.6 : k === 'olio' ? -P.F.poppa - 1.2 : k === 'siluro' ? P.len / 2 + 1.2 : 0; let [x, z] = avanti(P, dietro); if (map.sample(x, z) < .6) [x, z] = [P.x, P.z];
    const o = { k, id: gara().on ? id() : null, n: Math.max(1, Math.round(ora() * 10)), x, z, a: P.a, b: k === 'siluro' ? bersaglio() : null }; g.carica = P.F.ricarica; if (gara().on) gara().lancia({ n: o.n, d: [x, z, P.a, ora()].map(v => Math.round(v * 1000) / 1000), b: o.b ?? '' }); nasce(o); return true;
  };
  // lancio di un avversario, arrivato dal server: si recupera il tempo del viaggio
  g.lancio = m => { if (!COSA[m.k]) return; const [x, z, a, q] = m.d, o = nasce({ k: m.k, id: m.id, n: m.n, x, z, a, b: m.b || null }); const r = clamp(ora() - q, 0, .6); if (o.k === 'siluro') for (let t = 0; t < r && !o.fine; t += 1 / 60) avanza(o, 1 / 60); else o.eta = r; const b = barca(o); if (b && Math.hypot(b.x - P.x, b.z - P.z) < 140 && (o.k === 'fumo' || o.k === 'rete' || o.k === 'olio')) toast(`${b.nome}: ${NOMI[o.k][0].toLowerCase()}`, 'rosa'); };
  g.colpito = e => {
    const o = attivi.find(q => q.id === e.da && q.n === e.n && !q.fine), S = gara().S, chi = S.giocatori.find(p => p.id === e.id); if (o && (o.k === 'siluro' || o.k === 'rete') && e.id !== id()) { const r = G.rivali.find(q => q.id === e.id); if (o.k === 'siluro') { scoppio(r?.x ?? o.x, r?.z ?? o.z); if (r) r.salto = .9; } via(o); }
    if (e.da === id() && chi) { toast(`${chi.nome}: colpito!${e.punti ? ` +${COLPO}` : ''}`, 'big'); snd.play('style', 4); }
  };
  const avanza = (o, dt) => { o.eta += dt; if (o.eta > VITA[o.k]) return via(o); COSA[o.k].passo(o, dt); };
  g.tick = dt => {
    orologio += dt; if (viva() && !(gara().on && gara().bloccata)) { const prima = g.carica; g.carica = Math.max(0, g.carica - dt); if (prima > 0 && !g.carica && g.attivo()) snd.play('pronto'); } versoMe = false; tanto = Math.max(0, tanto - dt * 1.1);
    for (const o of attivi) if (!o.fine) avanza(o, dt); for (let i = attivi.length; i--;) if (attivi[i].fine) attivi.splice(i, 1);
    const f = fumoPasso(dt); if (f > .05 && f > tanto) { tanto = Math.max(tanto, damp(tanto, f, 9, dt)); tipoV = 'fumo'; } if (f > .45 && subito()) { const o = attivi.find(q => q.k === 'fumo' && !mia(q) && !q.toccato); if (o) subisce(o, .02, ''); }
  };
  g.attivo = () => G.mode !== 'title' && (!gara().on || !!gara().S?.opz.congegni);
  // all'inizio di una gara il primo lancio è pronto dopo PRIMO secondi; chi rientra a gara avviata aspetta una ricarica intera
  g.azzera = inGara => { for (const o of attivi) via(o); attivi.length = 0; for (const p of fp) p.l = 0; fumo = nube.visible = false; fb.array.fill(0); fb.needsUpdate = true; tanto = 0; g.carica = inGara ? gara().tempo() > PRIMO ? P.F.ricarica : PRIMO : 0; };
  let velo = -1, stato = ''; g.hud = () => {
    const v = viva() ? Math.round(tanto * 50) / 50 : 0; if (v !== velo) { velo = v; $('velo').style.opacity = v; $('velo').className = tipoV; } const on = g.attivo(), r = g.carica, p = Math.round((1 - r / P.F.ricarica) * 100), q = [on, P.tipo, p, versoMe].join(); if (q === stato) return; stato = q;
    $('cong').hidden = $('tCong').hidden = !on; $('cNome').textContent = NOMI[P.F.congegno][0]; $('tCong').textContent = NOMI[P.F.congegno][2]; $('cBar').style.width = clamp(p, 0, 100) + '%'; $('tCong').style.setProperty('--p', clamp(p, 0, 100) + '%'); for (const e of ['cong', 'tCong']) $(e).classList.toggle('pronto', r <= 0); $('allarme').hidden = !versoMe;
  };
  g.attivi = attivi; g.velo = () => tanto; return g;
}
