// Единый WebGL-мир: фон, частицы, лепестки, рассвет, роза, луна.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
THREE.ColorManagement.enabled = false;

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}`;
const TOUCH = `
uniform vec2 uTouch;uniform float uTF,uAsp;
void touch(inout vec4 c){vec2 n=c.xy/c.w,d=(n-uTouch)*vec2(uAsp,1.);float l=length(d),f=exp(-l*l*(uTF<0.?30.:11.))*uTF;
 vec2 o=f>0.?-d*f:normalize(d+1e-4)*-f*.42;c.xy+=o/vec2(uAsp,1.)*c.w;}`;

export const S = { // состояние мира: его двигает прокрутка
  c0: new THREE.Color('#050203'), c1: new THREE.Color('#0b0306'), cg: new THREE.Color('#4a0d1c'), gy: 0, gs: .5, flash: 0,
  m: 0, pa: .75, fly: 0, push: 0, rot: 0, swirl: 1, tf: .5, size: 1, pc1: new THREE.Color('#fff1e0'), pc2: new THREE.Color('#ff8f7d'), dust: 1,
  petal: .25, spread: 0, psize: 1, pz: 0,
  reveal: 0, full: 0, zoom: 0, dark: 0, dis: 0,
  rose: 0, open: 0, rdis: 0, ry: 0, rz: 0, rs: 1,
  moon: 0, my: 0, mz: 0, cloud: 0
};
export const F = { m: 0, beat: 0, flash: 0, dim: 0, glow: 0, petal: 0, spread: 1, rot: 0 }; // финал: живёт по времени

export function makeWorld(canvas, { lite, mobile }) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = true;
  let dpr = Math.min(devicePixelRatio || 1, lite ? 1 : mobile ? 2 : 1.75); R.setPixelRatio(dpr);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .1, 90); cam.position.z = 10;
  const T = { uTouch: { value: new THREE.Vector2(9, 9) }, uAsp: { value: 1 }, uTime: { value: 0 } };
  let VW = 5, VH = 2 * 10 * Math.tan(Math.PI * 25 / 180), W = 1, H = 1;
  const ease = x => x * x * (3 - 2 * x), cl = x => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t;

  /* фон */
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { a: { value: S.c0 }, b: { value: S.c1 }, g: { value: S.cg }, gy: { value: 0 }, gs: { value: .5 }, fl: { value: 0 }, uTime: T.uTime, uAsp: T.uAsp },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: NOISE + `varying vec2 v;uniform vec3 a,b,g;uniform float gy,gs,fl,uTime,uAsp;void main(){
      vec2 p=(v-.5)*vec2(min(uAsp,1.3),1.)*2.;vec3 c=mix(b,a,smoothstep(0.,1.,v.y));
      float n=vn(p*1.4+uTime*.05)*.35;float d=length(p-vec2(0.,gy));c=mix(c,g,exp(-d*d/(gs*gs+.001))*(.72+n));
      c*=1.-.28*dot(v-.5,v-.5)*2.;c+=fl*(1.1-d*.35)*vec3(1.,.84,.74);
      c+=(h21(v*731.+fract(uTime))-.5)*.022;gl_FragColor=vec4(c,1.);}`
  })); bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);

  /* частицы: формы перетекают одна в другую */
  const N = lite ? 4500 : mobile ? 13000 : 24000;
  const geo = new THREE.BufferGeometry(), rs = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { rs[i * 2] = Math.random(); rs[i * 2 + 1] = .5 + Math.random() ** 5 * 2.6; }
  geo.setAttribute('aR', new THREE.BufferAttribute(rs, 2));
  const pu = { ...T, uTF: { value: 0 }, uMix: { value: 0 }, uWA: { value: 1 }, uWB: { value: 0 }, uFly: { value: 0 }, uPush: { value: 0 }, uPx: { value: 1 }, uSwirl: { value: 1 }, uBeat: { value: 0 }, uAlpha: { value: 1 }, uRot: { value: 0 }, c1: { value: S.pc1 }, c2: { value: S.pc2 } };
  const pvs = TOUCH + `attribute vec3 aTo;attribute vec2 aR;uniform float uMix,uWA,uWB,uFly,uPush,uPx,uSwirl,uBeat,uRot,uTime;varying float vA,vR;
    vec3 wr(vec3 p){p.z=mod(p.z+uFly+60.,70.)-60.;return p;}
    void main(){vec3 a=uWA>.5?wr(position):position,b=uWB>.5?wr(aTo):aTo;
     float m=clamp(uMix*1.55-aR.x*.55,0.,1.);m=m*m*(3.-2.*m);vec3 p=mix(a,b,m);float k=sin(m*3.14159),s=1.-mix(uWA,uWB,m);
     p+=vec3(sin(aR.x*91.+uTime*.3),cos(aR.x*57.+uTime*.2),sin(aR.x*133.))*(k*uSwirl*1.5+.018);
     p.xy*=1.+uBeat*s;float an=uRot*s,c=cos(an),q=sin(an);p.xz=mat2(c,-q,q,c)*p.xz;p.z+=uPush*s;
     vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
     if(uTF<0.){ // пыль: у каждой частицы свой путь, поэтому буквы тают, а не рвутся
      vec2 d=(gl_Position.xy/gl_Position.w-uTouch)*vec2(uAsp,1.);float l=length(d),f=exp(-l*l*13.)*-uTF,r1=fract(aR.x*37.7),r2=fract(aR.x*91.3);
      float g=r1*6.283+sin(uTime*.9+r2*6.283)*.7;vec2 o=vec2(cos(g),sin(g)*.8+.25)*(.04+r2*r2*.3)+d*.35;
      gl_Position.xy+=o*f*smoothstep(0.,1.,f*1.4+.25-r1*.3)/vec2(uAsp,1.)*gl_Position.w;
     }else touch(gl_Position);
     gl_PointSize=clamp(aR.y*uPx/max(.2,-mv.z),uPx*.06,60.);vR=fract(aR.x*7.3);
     vA=smoothstep(.1,1.6,-mv.z)*smoothstep(70.,38.,-mv.z)*(.72+.28*sin(uTime*(1.+vR*2.)+aR.x*80.));}`;
  const pfs = `uniform vec3 c1,c2;uniform float uAlpha;varying float vA,vR;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);a=a*a*.75+smoothstep(.34,.0,d)*.8;gl_FragColor=vec4(mix(c1,c2,vR*vR)*a*vA*uAlpha,1.);}`;
  const pmat = u => new THREE.ShaderMaterial({ uniforms: u, vertexShader: pvs, fragmentShader: pfs, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const pts = new THREE.Points(geo, pmat(pu)); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);

  const dg = new THREE.BufferGeometry(), dn = lite ? 90 : 260, dr = new Float32Array(dn * 2).map((_, i) => i % 2 ? .6 + Math.random() * 1.1 : Math.random());
  const field = n => { const a = new Float32Array(n * 3), k = Math.max(.6, VW / VH); for (let i = 0; i < n; i++) { const t = Math.random() * 6.283, r = .5 + Math.random() ** .72 * 28; a[i * 3] = Math.cos(t) * r * k; a[i * 3 + 1] = Math.sin(t) * r; a[i * 3 + 2] = -60 + Math.random() * 70; } return a; };
  const du = { ...pu, uMix: { value: 0 }, uWA: { value: 1 }, uAlpha: { value: .5 }, uFly: { value: 0 }, uTF: { value: 0 }, uBeat: { value: 0 }, uPush: { value: 0 } };
  const dust = new THREE.Points(dg, pmat(du)); dust.frustumCulled = false; dust.renderOrder = 4; scene.add(dust);

  const heartXY = t => [Math.sin(t) ** 3, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 + .12];
  let shapes = [], order = [];
  const WRAP = { field: 1 };
  function infinity(w) { // лента в форме знака ∞
    const a = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const t = Math.random() * 6.283, d = 1 + Math.sin(t) ** 2, g = Math.random() * 6.283, r = Math.random() ** .7 * w * .035 * (1 + .5 * Math.abs(Math.cos(t))); a[i * 3] = Math.cos(t) / d * w / 2 + Math.cos(g) * r; a[i * 3 + 1] = Math.sin(t) * Math.cos(t) / d * w * .62 + Math.sin(g) * r; a[i * 3 + 2] = Math.sin(t) * w * .09 + (Math.random() - .5) * r; } return a;
  }
  function heart(w) {
    const a = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const [x, y] = heartXY(Math.random() * 6.283), s = Math.random() < .45 ? .95 + Math.random() * .05 : Math.sqrt(Math.random());
      a[i * 3] = x * s * w / 2; a[i * 3 + 1] = (y * s) * w / 2; a[i * 3 + 2] = (Math.random() * 2 - 1) * w * .2 * Math.sqrt(1 - Math.min(1, s * s) * .96);
    } return a;
  }
  function sampled(w, h, depth, draw, toWorld) { // форма из нарисованного на canvas
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g);
    const d = g.getImageData(0, 0, w, h).data, px = []; for (let i = 3; i < d.length; i += 4) if (d[i] > 120) px.push(i >> 2);
    const a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const p = px.length ? px[Math.random() * px.length | 0] : 0, [x, y] = toWorld(p % w + Math.random(), (p / w | 0) + Math.random()); a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = (Math.random() - .5) * depth; } return a;
  }
  let info;
  function build(i) { // i: прямоугольники календаря и числа дней на экране
    info = i; const scr = (x, y) => [(x / W - .5) * VW, (.5 - y / H) * VH], hw = Math.min(VW * .88, 6.4);
    const f = field(N), sh = {
      field: f, heart: heart(hw), back: heart(Math.min(VW * .86, 6)).map((v, k) => k % 3 === 1 ? v + VH * .085 : v), inf: infinity(Math.min(VW * .84, 8)), final: heart(Math.min(VW * .62, 4.3)),
      cal: (() => { const a = new Float32Array(N * 3), r = i.cal; for (let k = 0; k < N; k++) { const [x, y] = scr(r.left + Math.random() * r.width, r.top + Math.random() * r.height); a[k * 3] = x; a[k * 3 + 1] = y; } return a; })(),
      days: sampled(W, H, .15, g => { g.font = `400 ${i.fs}px "Playfair Display",serif`; if ('letterSpacing' in g) g.letterSpacing = -i.fs * .04 + 'px'; g.fillText(i.days, i.day.left + i.day.width / 2, i.day.top + i.day.height * .5); }, scr),
      halo: (() => { const a = new Float32Array(N * 3); for (let k = 0; k < N; k++) { const t = Math.random() * 6.283, r = 1 + Math.random() ** 3 * .5; a[k * 3] = Math.cos(t) * r * Math.max(VW * .62, 3.2); a[k * 3 + 1] = Math.sin(t) * r * VH * .4; a[k * 3 + 2] = (Math.random() - .7) * 5; } return a; })(),
      name: (() => { const w = Math.min(VW * .87, 11), k = w / 1200; return sampled(1200, 460, .5, g => { g.font = '700 430px "Playfair Display",serif'; const m = g.measureText(i.name).width; g.setTransform(1180 / m, 0, 0, Math.min(1.25, 1180 / m * 1.15), 600, 240); g.fillText(i.name, 0, 0); }, (x, y) => [(x - 600) * k, (240 - y) * k]); })(),
      burst: (() => { const a = new Float32Array(N * 3); for (let k = 0; k < N; k++) { const t = Math.random() * 6.283, z = Math.random() * 2 - 1, r = 3 + Math.random() * 14, q = Math.sqrt(1 - z * z); a[k * 3] = Math.cos(t) * q * r; a[k * 3 + 1] = Math.sin(t) * q * r; a[k * 3 + 2] = z * r - 5; } return a; })()
    };
    order = ['field', 'heart', 'cal', 'days', 'halo', 'field', 'name', 'field', 'inf', 'field', 'final', 'burst', 'back'];
    shapes = {}; for (const k in sh) shapes[k] = new THREE.BufferAttribute(sh[k], 3);
    dg.setAttribute('position', new THREE.BufferAttribute(field(dn), 3)); dg.setAttribute('aTo', dg.getAttribute('position')); dg.setAttribute('aR', new THREE.BufferAttribute(dr, 2));
    seg = -1;
  }
  let seg = -1;
  function morph(m) {
    const i = Math.min(order.length - 2, Math.floor(m));
    if (i !== seg) { seg = i; geo.setAttribute('position', shapes[order[i]]); geo.setAttribute('aTo', shapes[order[i + 1]]); pu.uWA.value = WRAP[order[i]] || 0; pu.uWB.value = WRAP[order[i + 1]] || 0; }
    pu.uMix.value = m - i;
  }

  /* лепестки */
  const PN = lite ? 50 : mobile ? 150 : 260, pg = new THREE.PlaneGeometry(1, 1, 6, 8), pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) { const u = pp.getX(i) * 2, v = pp.getY(i) + .5, w = Math.sin(Math.PI * (v * .8 + .1)) ** .7 * .56; pp.setXYZ(i, u * w, (v - .5) * 1.1 - u * u * v * .1, u * u * .24 * v + Math.sin(v * 2.6) * .22 + (v ** 4) * -.2); }
  const ig = new THREE.InstancedBufferGeometry(); ig.index = pg.index; ig.setAttribute('position', pp); ig.setAttribute('uv', pg.attributes.uv); ig.instanceCount = PN;
  ig.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(PN * 3).map(() => Math.random() * 2 - 1), 3));
  ig.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(PN * 4).map((_, i) => i % 4 === 3 ? (i >> 2) / PN : Math.random()), 4));
  const lu = { ...T, uTF: { value: 0 }, amt: { value: 0 }, spread: { value: 0 }, size: { value: 1 }, pz: { value: 0 }, box: { value: new THREE.Vector3(4, 6, 6) }, fly: { value: 0 } };
  const petals = new THREE.Mesh(ig, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: lu, extensions: { derivatives: true },
    vertexShader: TOUCH + `attribute vec3 iP;attribute vec4 iR;uniform float amt,spread,size,pz,uTime,fly;uniform vec3 box;varying vec3 vP;varying vec2 vU;varying float vQ;
     mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
     void main(){vU=uv;vQ=iR.y;float t=uTime*(.5+iR.x*.7);vec3 c=iP*box;
      c.y=mod(c.y-uTime*(.16+iR.x*.2)+fly*(.6+iR.z)+box.y,box.y*2.)-box.y;c.x+=sin(t*.7+iR.y*20.)*.45;c.z=iP.z*box.z-.8;
      float s=clamp(spread*1.5-iR.x*.5,0.,1.);s=1.-pow(1.-s,3.);c=mix(vec3(iP.xy*.12,-1.+iP.z*.3),c,s);c.z+=sin(s*3.14)*3.;c.z=min(c.z+pz,8.6);
      float k=smoothstep(0.,.06,amt-iR.w)*(.16+iR.z*.2)*size*smoothstep(0.,.15,s);
      vec3 p=rz(iR.y*6.28+t*.3)*ry(t+iR.z*6.)*rx(t*.8+iR.x*6.)*(position*k);vec4 mv=modelViewMatrix*vec4(p+c,1.);vP=mv.xyz;gl_Position=projectionMatrix*mv;touch(gl_Position);}`,
    fragmentShader: `varying vec3 vP;varying vec2 vU;varying float vQ;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float l=abs(dot(n,normalize(vec3(.4,.8,.7)))),r=pow(1.-abs(n.z),2.);
      vec3 c=mix(vec3(.27,.01,.045),vec3(.78,.06,.13),l*.85+.12);c=mix(c,vec3(.95,.38,.36),r*.35+vQ*.06);c*=.55+.5*smoothstep(0.,.6,vU.y);gl_FragColor=vec4(c,1.);}`
  })); petals.frustumCulled = false; scene.add(petals);

  /* роза: каждый лепесток считается формулой, поэтому раскрывается по-настоящему */
  const RN = 44, rg = new THREE.InstancedBufferGeometry(), rp = new THREE.PlaneGeometry(2, 1, lite ? 12 : 26, lite ? 9 : 18); rg.index = rp.index; rg.setAttribute('position', rp.attributes.position); rg.instanceCount = RN;
  rg.setAttribute('iI', new THREE.InstancedBufferAttribute(new Float32Array(RN).map((_, i) => i), 1));
  const ru = { uTime: T.uTime, open: { value: 0 }, dis: { value: 0 } };
  const rose = new THREE.Mesh(rg, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: ru,
    vertexShader: `attribute float iI;uniform float open,dis,uTime;varying vec3 vN,vV;varying vec2 vU;varying float vT,vO;
     float h(float n){return fract(sin(n*91.7)*4375.5);}
     vec3 P(float u,float v,float t,float o){
      float L=mix(.95,1.32,t)*(1.+.08*(h(iI)-.5)),w=mix(1.75,.74,pow(t,.55));
      float top=1.-.34*pow(abs(u),2.4)+.05*exp(-u*u*9.)*t+.06*(h(iI+5.)-.5);v*=top;
      float ph=mix(.02+.16*t,mix(.1,1.42,pow(t,1.15)),o),r0=.05+.3*t*mix(.8,1.,o);
      float a=ph*mix(.5,1.,v)+ (1.-v)*.32*t;
      float r=r0+L*(sin(a)*v+.16*sin(3.14*v)*(1.-o*.55)*(.3+t)),y=L*cos(a)*v-.34*t*o;
      float e=pow(v,5.);r+=e*.24*o*t;y-=e*.2*o*t*(1.+u*u);r-=e*.13*(1.-o)*(1.-t);
      y+=u*u*.16*v*o*t+(sin(u*5.+iI*2.)*.05+sin(u*11.+iI)*.016)*v*v*v*t;r+=sin(u*4.+iI)*.05*v*v*t;
      float th=iI*2.39996+u*w*(1.-.25*(1.-v)*(1.-t))+(1.-t)*v*.5;return vec3(cos(th)*r,y-.5,sin(th)*r);}
     void main(){float t=iI/${RN - 1}.;float u=position.x,v=position.y+.5;float o=smoothstep(0.,1.,clamp(open*1.9-(1.-t)*.9,0.,1.));
      vec3 p=P(u,v,t,o),a=P(u+.02,v,t,o)-p,b=P(u,v+.02,t,o)-p;vec3 n=normalize(cross(b,a));
      float d=clamp(dis*1.7-h(iI+3.)*.7,0.,1.);float th=iI*2.4;p+=vec3(cos(th)*(2.+h(iI)*4.),1.+h(iI+1.)*5.,sin(th)*(2.+h(iI)*4.))*d*d;p=mix(p,vec3(cos(th)*3.,2.,sin(th)*3.)*d,d*.25);
      vU=vec2(u,v);vT=t;vO=o;vec4 mv=modelViewMatrix*vec4(p,1.);vV=-mv.xyz;vN=normalMatrix*n;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: NOISE + `varying vec3 vN,vV;varying vec2 vU;varying float vT,vO;void main(){
      vec3 n=normalize(vN),e=normalize(vV);if(dot(n,e)<0.)n=-n;vec3 L=normalize(vec3(-.45,.85,.65));
      float d=max(0.,dot(n,L)*.62+.38),rim=pow(1.-max(0.,dot(n,e)),2.6),sp=pow(max(0.,dot(reflect(-L,n),e)),14.);
      float ao=mix(.1,1.,smoothstep(.3,.98,vU.y))*mix(.6,1.,vT)*(1.-.25*pow(abs(vU.x),4.));
      float vein=.94+.06*sin(vU.x*46.+vn(vU*vec2(9.,3.))*5.);
      vec3 c=mix(vec3(.16,.0,.02),vec3(.74,.025,.085),d)*ao*vein;c=mix(c,vec3(.93,.16,.2),d*d*smoothstep(.55,1.,vU.y)*.5);
      c+=vec3(.85,.2,.24)*rim*.26*ao+vec3(1.,.66,.6)*sp*.13;c+=vec3(.3,.05,.07)*smoothstep(.95,1.,vU.y)*d*d*(.5+.5*vn(vU*vec2(5.,1.)+vT*40.));gl_FragColor=vec4(c,1.);}`
  })); rose.frustumCulled = false; const roseG = new THREE.Group(); roseG.add(rose); scene.add(roseG);

  /* рассвет над морем: живая картина, которая раскрывается через маску */
  const tex = c => new THREE.CanvasTexture(c);
  const dawn = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: T.uTime, pa: { value: 1 }, rv: { value: 0 }, zm: { value: 0 }, dk: { value: 0 }, ds: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `varying vec2 v;uniform float uTime,pa,rv,zm,dk,ds;void main(){
      vec2 p=v-.5;vec2 s=vec2(p.x*pa,p.y)*(1.-zm*.22);float hz=-.1;vec2 sun=vec2(.0,hz+.03+zm*.15);
      float y=s.y<hz?hz*2.-s.y:s.y,k=clamp((y-hz)/.62,0.,1.);
      vec3 c=mix(vec3(1.,.83,.64),vec3(.93,.53,.47),smoothstep(0.,.36,k));c=mix(c,vec3(.5,.17,.28),smoothstep(.26,1.,k));
      float cl=smoothstep(.5,.82,fbm(vec2(s.x*2.2+uTime*.012,y*9.)))*smoothstep(.02,.25,k);c=mix(c,vec3(1.,.74,.62),cl*.55);
      float d=length(s-sun);
      if(s.y>=hz){c+=vec3(1.,.72,.45)*exp(-d*5.)*.34;c=mix(c,vec3(1.,.96,.86),smoothstep(.088,.082,d));}
      else{float q=hz-s.y,w=vn(vec2(s.x*(7./(q*5.+.25)),q*90./(q*3.+.5)-uTime*.7)),w2=vn(vec2(s.x*(18./(q*5.+.25))+4.,q*170./(q*3.+.5)-uTime*1.1));
        c=mix(c*vec3(.76,.6,.66),vec3(.3,.08,.17),smoothstep(0.,.5,q)*.75);c+=vec3(.5,.2,.15)*(w-.5)*.22;
        float path=exp(-pow(abs(s.x-sun.x)/(.055+q*.4),2.));c+=vec3(1.,.8,.58)*path*smoothstep(.52,.8,w*.55+w2*.5)*(1.-q*.9);c+=vec3(1.,.7,.5)*exp(-q*40.)*.25;}
      vec2 e=vec2(p.x*pa,p.y),hb=vec2(pa*.5*rv,.5*mix(.45,1.,rv));float rad=min(hb.x,hb.y)*(1.-smoothstep(.22,.5,zm));
      vec2 b=abs(e)-hb+rad;float sd=length(max(b,0.))+min(max(b.x,b.y),0.)-rad;float a=smoothstep(.004,-.004,sd)*step(.001,rv);
      float n=fbm(e*9.+3.);a*=smoothstep(ds*1.25-.18,ds*1.25,n+.12);
      c=mix(c,c*vec3(.5,.26,.3),dk*smoothstep(.62,.05,v.y));c+=vec3(.55,.12,.1)*smoothstep(.1,.0,n+.12-ds*1.25)*step(.01,ds);gl_FragColor=vec4(c,a);}`
  })); dawn.renderOrder = 1; dawn.visible = false; scene.add(dawn);

  /* луна и облака */
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    transparent: true, uniforms: { al: { value: 0 } }, vertexShader: 'varying vec3 n,p;void main(){p=position;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `varying vec3 n,p;uniform float al;
     float cr(vec2 q){vec2 i=floor(q),f=fract(q);float s=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h21(i+g),h21(i+g+7.));float r=.1+.32*h21(i+g+3.)*h21(i+g+9.),d=length(g+o-f)/r;s+=smoothstep(1.25,1.,d)*(smoothstep(.55,1.,d)*1.5-.55)*step(.35,h21(i+g+5.));}return s;}
     void main(){vec3 N=normalize(n);vec2 q=p.xy*1.3+p.z*.15;float m=smoothstep(.42,.66,fbm(q*1.5+4.));
      float c=.93-.34*m-.1*fbm(q*9.)+cr(q*4.)*.07+cr(q*9.+5.)*.05;float l=smoothstep(-.35,.75,dot(N,normalize(vec3(-.45,.35,.8))));
      vec3 k=vec3(1.,.93,.84)*c*mix(.1,1.08,l);gl_FragColor=vec4(k,al*smoothstep(0.,.07,N.z));}`
  })); moon.renderOrder = -4; scene.add(moon);
  const hc = document.createElement('canvas'); hc.width = hc.height = 128; { const g = hc.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,186,.75)'); r.addColorStop(.36, 'rgba(255,190,170,.33)'); r.addColorStop(1, 'rgba(255,170,160,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), new THREE.MeshBasicMaterial({ map: tex(hc), transparent: true, depthWrite: false })); halo.renderOrder = -5; scene.add(halo);
  const cu = { uTime: T.uTime, al: { value: 0 }, sh: { value: 0 } };
  const clouds = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...cu, k: { value: i } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `varying vec2 v;uniform float uTime,al,sh,k;void main(){vec2 p=v*vec2(3.2,4.6)+vec2(uTime*(.016+k*.014)+sh*(.4+k*.5),k*9.);float f=fbm(p+fbm(p*1.7)*.5);float a=smoothstep(.5,.86,f+.08)*smoothstep(0.,.3,v.y)*smoothstep(1.,.6,v.y);gl_FragColor=vec4(mix(vec3(.3,.12,.2),vec3(.86,.6,.58),smoothstep(.55,1.,f)*(1.-k*.5)),a*al*.72);}` })); m.renderOrder = -3; scene.add(m); return m; });

  /* размеры */
  function resize(w, h) { W = w; H = h; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); VW = VH * w / h; T.uAsp.value = w / h; pu.uPx.value = du.uPx.value = h * dpr * .052; lu.box.value.set(Math.max(3, VW * .75), 6.4, 6); }
  const touch = { x: 9, y: 9, sx: 9, sy: 9, on: 0, goal: 0 };
  let px = 0, py = 0, slow = 0, fast = 0, drops = 0;

  function frame(t, dt) {
    T.uTime.value = lite ? t * .25 : t;
    touch.on += (touch.goal - touch.on) * Math.min(1, dt * (touch.goal ? 3.6 : 1.5));
    if (touch.on < .06) { touch.sx = touch.x; touch.sy = touch.y; } const q = Math.min(1, dt * 7); touch.sx += (touch.x - touch.sx) * q; touch.sy += (touch.y - touch.sy) * q; T.uTouch.value.set(touch.sx, touch.sy);
    px += ((touch.goal ? touch.x : 0) - px) * .04; py += ((touch.goal ? touch.y : 0) - py) * .04;
    cam.position.x = px * .28; cam.position.y = py * .2; cam.lookAt(0, 0, 0);
    bg.material.uniforms.gy.value = S.gy; bg.material.uniforms.gs.value = S.gs + F.glow; bg.material.uniforms.fl.value = S.flash + F.flash;

    morph(S.m + F.m); pts.visible = S.pa > .004; pu.uAlpha.value = S.pa * (1 - F.dim); pu.uPx.value = H * dpr * (mobile ? .054 : .07) * S.size; pu.uFly.value = S.fly + t * .22; pu.uPush.value = S.push; pu.uSwirl.value = lite ? .2 : S.swirl; pu.uBeat.value = F.beat; pu.uRot.value = S.rot + F.rot + Math.sin(t * .5) * .12; pu.uTF.value = S.tf * touch.on;
    dust.visible = S.dust > .01; du.uAlpha.value = S.dust * .5; du.uFly.value = S.fly * .6 + t * .25;
    const am = Math.max(S.petal, F.petal); petals.visible = am > .004; lu.amt.value = am * 1.06; lu.spread.value = Math.min(S.spread, F.spread); lu.size.value = S.psize; lu.pz.value = S.pz; lu.fly.value = S.ry * 2 + S.fly * .05; lu.uTF.value = -.4 * touch.on;

    dawn.visible = S.reveal > 0 && S.dis < .999;
    if (dawn.visible) { const fw = Math.min(VW * .74, VH * .54), e = ease(S.full), w = mix(fw, VW * 1.12, e), h = mix(fw * 1.42, VH * 1.12, e); dawn.scale.set(w, h, 1); dawn.position.y = mix(.2, 0, e); const u = dawn.material.uniforms; u.pa.value = w / h; u.rv.value = S.reveal; u.zm.value = S.zoom; u.dk.value = S.dark; u.ds.value = S.dis; }

    // роза
    roseG.visible = S.rose > .002;
    if (roseG.visible) { const k = Math.min(VW * .262, 1.45) * S.rose * S.rs; roseG.scale.setScalar(k * mix(1.35, 1, S.open)); roseG.position.set(0, (VW > VH ? 1.3 : .95) + S.rz * -.6, S.rz * 3.6); roseG.rotation.x = mix(.5, .98, S.open); rose.rotation.y = t * .16 + S.ry * 2.2; ru.open.value = S.open + Math.sin(t * .9) * .008; ru.dis.value = S.rdis; }

    const mv = S.moon > .003; moon.visible = halo.visible = mv; clouds.forEach(c => c.visible = S.cloud > .003);
    if (mv) { const r = Math.min(VW * .3, 1.9) * (1 + S.mz * .55); moon.scale.setScalar(r); moon.position.set(VW * .08, mix(-1.4, VH * .09, S.my), -2); halo.position.copy(moon.position); halo.position.z -= 1.9; halo.scale.setScalar(r * 1.25); moon.material.uniforms.al.value = S.moon; halo.material.opacity = S.moon * .9; moon.rotation.y = .2; }
    cu.al.value = S.cloud; cu.sh.value = S.mz; clouds[0].scale.set(Math.max(VW * 1.6, 8), 5, 1); clouds[0].position.set(0, .3 - S.mz * .8, -1); clouds[1].scale.set(Math.max(VW * 2, 9), 4.4, 1); clouds[1].position.set(0, -2 - S.mz * 1.4, .4);

    R.render(scene, cam);
    // если телефону тяжело, качество мягко снижается
    if (dt > .027) slow++; else fast++; if (slow + fast > 90) { if (slow > 50 && drops < 3) { drops++; dpr = Math.max(1, dpr * .78); R.setPixelRatio(dpr); resize(W, H); geo.setDrawRange(0, Math.round(N * (1 - drops * .2))); } slow = fast = 0; }
  }
  function warm() { const vis = []; scene.traverse(o => { vis.push([o, o.visible]); o.visible = true; }); morph(0); R.compile(scene, cam); vis.forEach(([o, v]) => o.visible = v); }
  return { frame, resize, build, warm, touch };
}
