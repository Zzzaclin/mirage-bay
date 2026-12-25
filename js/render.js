'use strict';
/* ===== render.js：低分辨率 3D → 像素网格（描边 + 抖动 + 限色），昼夜与动态灯光 ===== */
const V3 = THREE.Vector3, COL = {}, col = h => COL[h] || (COL[h] = new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace));
const U = { uT: { value: 0 }, uN: { value: 0 }, uP: { value: new V3() }, uC: { value: new V3() }, uF: { value: 1 }, uL: { value: [] }, uLc: { value: [] }, uG: { value: null } }, NL = 14;
for (let i = 0; i < NL; i++) { U.uL.value.push(new THREE.Vector4()); U.uLc.value.push(new V3()); }
const bin = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
function geo(m) {
  const b = bin(m.v), g = new THREE.BufferGeometry(), I = new Int16Array(b), C = new Uint8Array(b), n = m.n, p = new Float32Array(n * 3), c = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { p[i * 3] = I[i * 6] / m.s; p[i * 3 + 1] = I[i * 6 + 1] / m.s; p[i * 3 + 2] = I[i * 6 + 2] / m.s; for (let k = 0; k < 4; k++) c[i * 4 + k] = C[i * 12 + 8 + k]; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('ac', new THREE.BufferAttribute(c, 4, true)); g.setIndex(new THREE.BufferAttribute(m.b ? new Uint32Array(bin(m.i)) : new Uint16Array(bin(m.i)), 1)); g.computeBoundingSphere(); m.v = m.i = null; return g;
}
// 全城固定灯光（路灯、霓虹、彩灯）启动时一次算进一张俯视光照图，灯再多也只采样一次
function lightmap() {
  const W = 840, H = 752, O = 20, C = City.c, f = new Float32Array(W * H * 3), P = C.gc.map(h => col(h)), L = C.lamps.map(l => [l[0], l[1], 10, 0, .62]).concat(C.glow);
  for (const [x, z, r, c, i] of L) { const q = P[c], G = c ? .85 : 1; for (let b = max(0, floor(z - r + O)); b <= min(H - 1, z + r + O); b++) for (let a = max(0, floor(x - r + O)); a <= min(W - 1, x + r + O); a++) { const d = 1 - hypot(a + .5 - O - x, b + .5 - O - z) / r; if (d > 0) { const k = (b * W + a) * 3, v = d * d * i * G; f[k] += q.r * v; f[k + 1] += q.g * v; f[k + 2] += q.b * v; } } }
  const e = document.createElement('canvas'); e.width = W; e.height = H; const g = e.getContext('2d'), I = g.createImageData(W, H), u = I.data; for (let i = 0; i < W * H; i++) { const m = max(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]), s = m > 1.5 ? 1.5 / m : 1; for (let k = 0; k < 3; k++) u[i * 4 + k] = f[i * 3 + k] * s * 127; u[i * 4 + 3] = 255; }
  g.putImageData(I, 0, 0); const t = new (Object.getPrototypeOf(THREE.DepthTexture))(e); t.flipY = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
const NOISE = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}float bay(vec2 p){return b2(.5*p)*.25+b2(p)+.03;}`;
function mat(o = {}) {       // 所有模型共用：顶点色 + 材质编号决定地面纹理、窗灯、霓虹
  const m = new THREE.MeshLambertMaterial({ flatShading: true }); m.defines = {}; if (o.map) m.defines.MAPM = 1; if (o.all) m.defines.TINT = 1; if (o.glow) m.defines.GLOWM = 1; if (o.side) m.side = THREE.DoubleSide;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ac;varying vec4 vA;varying vec3 vW;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvA=ac;vec4 w0=vec4(position,1.);\n#ifdef USE_INSTANCING\nw0=instanceMatrix*w0;\n#endif\nvW=(modelMatrix*w0).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA;varying vec3 vW;uniform float uT,uN,uF;uniform sampler2D uG;uniform vec3 uP,uC;uniform vec4 uL[${NL}];uniform vec3 uLc[${NL}];vec3 em;${NOISE}`)
      .replace('#include <color_fragment>', `
      float k=floor(vA.a*12.75+.5);vec3 c=pow(vA.rgb,vec3(2.2));em=vec3(0.);
      #ifdef MAPM
      if(uF>.5&&vW.y>2.2&&k<11.5){vec3 d=vW-uP;float t=dot(d,uC);if(t>1.5){float r=length(d-t*uC);if(r<7.5&&bay(gl_FragCoord.xy)>smoothstep(4.,7.5,r)*1.02)discard;}}
      vec2 g=vW.xz;float n=h2(floor(g*3.));
      if(k<1.5&&k>.5)c*=.9+.16*n+.1*step(.965,h2(floor(g*1.5)));
      else if(k<2.5&&k>1.5){vec2 q=fract(g/2.);c*=(.93+.1*h2(floor(g/2.)))*(1.-.13*step(.93,max(q.x,q.y)));}
      else if(k<3.5&&k>2.5)c*=.82+.3*n+.18*step(.93,h2(floor(g*4.)+7.));
      else if(k<4.5&&k>3.5)c*=.93+.09*sin(g.x*1.3+sin(g.y*.7)*1.6)*.55+.08*n;
      else if(k<5.5&&k>4.5){float s=sin(g.x*.55+uT*.9+sin(g.y*.31+uT*.4)*1.8)+sin(g.y*.47-uT*.7+g.x*.2);c*=.86+.1*floor(s*1.5);float sp=step(.988,h2(floor(g*1.6)+floor(uT*1.6)));c+=sp*.45*(1.-uN*.6);
        float sh=706.+7.*sin(g.y*.021)+4.*sin(g.y*.053+1.);if(vW.y<-1.&&g.x>600.){float d=g.x-sh+2.+sin(uT*.8+g.y*.1)*1.6;c=mix(c,vec3(.75,.92,.9),step(d,1.4)*step(-6.,d)*.8+step(abs(d-5.-sin(g.y*.3+uT)),.35)*.55);c=mix(c,c*vec3(.45,.6,.8),smoothstep(6.,70.,d));}}
      else if(k<6.5&&k>5.5){float l=step(h2(floor(vec2((g.x+g.y)/3.1,vW.y/3.2))),.42);em+=l*uN*mix(vec3(1.,.62,.25),vec3(.5,.75,1.),step(.8,h2(floor(vec2(vW.y,g.x+g.y)/3.1))))*.95;c+=vec3(.05,.08,.1)*(1.-uN)*step(.62,fract((g.x-g.y)*.11+vW.y*.05));}
      else if(k>11.5){float f=h2(floor(g*2.5));em+=c*(.5+uN*3.2)*(.55+.45*step(.3,fract(uT*.55+f)));c*=.6;}
      else if(k>10.5)em+=(.1+uN*.85)*vec3(1.,.78,.45)*(.7+.3*step(.4,fract((g.x+g.y)*.9)));
      #endif
      if(k>6.5&&k<7.5)em+=c*(.25+uN*1.5);
      #ifdef USE_COLOR
      #ifdef TINT
      c*=vColor.rgb;
      #else
      if(k>7.5&&k<8.5)c*=vColor.rgb;
      #endif
      #endif
      #ifdef GLOWM
      em+=c;
      #endif
      diffuseColor.rgb=c;
      if(uN>.05){vec3 q=texture2D(uG,(vW.xz+20.)/vec2(840.,752.)).rgb*2.*exp(-max(vW.y-1.5,0.)*.2);q=floor(q*9.+bay(gl_FragCoord.xy)*.9)/9.;em+=(c*.85+.05)*q*uN*1.1;}
      for(int i=0;i<${NL};i++){vec4 l=uL[i];if(l.w>0.){float d=length(vec3(vW.x-l.x,vW.y*.6,vW.z-l.y));float a=max(0.,1.-d/l.z);a=floor(a*a*7.+bay(gl_FragCoord.xy)*.9)/7.;em+=(c+.02)*uLc[i]*a*l.w;}}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=em;').replace('#include <colorspace_fragment>', 'gl_FragColor=vec4(sqrt(max(gl_FragColor.rgb,0.)),1.);');
  }; m.customProgramCacheKey = () => 'mb' + JSON.stringify(m.defines); return m;
}
class Inst {
  constructor(g, m, n, sh = true) { const e = this.m = new THREE.InstancedMesh(g, m, n); e.frustumCulled = false; e.castShadow = sh; e.receiveShadow = sh; e.instanceMatrix.setUsage(THREE.DynamicDrawUsage); e.setColorAt(0, col('#ffffff')); this.cap = n; this.n = 0; View.scene.add(e); }
  add(M, c) { if (this.n >= this.cap) return; this.m.setMatrixAt(this.n, M); this.m.setColorAt(this.n++, c); }
  flush() { this.m.count = this.n; this.m.visible = this.n > 0; if (this.n) { this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; } this.n = 0; }
}
const E4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), Eu = new THREE.Euler(), P3 = new V3(), S3 = new V3();
const mtx = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0, sy = s, sz = s) => E4.compose(P3.set(x, y, z), Q4.setFromEuler(Eu.set(rx, ry, rz, 'YXZ')), S3.set(s, sy, sz));
const View = {
  yaw: 0, tyaw: 0, pitch: .93, vh: 25, tx: 0, tz: 0, shake: 0, lights: [], hour: 17.2,
  init(cv) {
    const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false }); r.autoClear = true; r.shadowMap.enabled = Save.d.shadow; r.shadowMap.type = THREE.BasicShadowMap; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    U.uG.value = lightmap(); const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(.2, .5, .6); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 420);
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -.004; s.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x887766, 1); s.add(this.hemi);
    const mm = mat({ map: 1 }), pm = mat(), M = ASSETS.models; for (const c of ASSETS.map) { const e = new THREE.Mesh(geo(c), mm); e.position.set(c.o[0], 0, c.o[1]); e.castShadow = e.receiveShadow = true; e.matrixAutoUpdate = false; e.updateMatrix(); s.add(e); }
    const one = k => { const e = new THREE.Mesh(geo(M[k]), k === 'sea' ? mm : pm); e.castShadow = k !== 'sea'; e.receiveShadow = true; s.add(e); return e; };
    one('sea'); this.wheel = one('wheel'); this.wheel.position.set(...City.poi.wheel); this.heli = one('heli'); this.rotor = one('rotor'); this.heli.visible = this.rotor.visible = false;
    this.rooms = {}; for (const k in ASSETS.rooms) { const q = ASSETS.rooms[k], e = this.rooms[k] = new THREE.Mesh(geo(q.m), mm); e.receiveShadow = e.castShadow = true; e.visible = false; s.add(e); } this.yacht = [null, one('yacht1'), one('yacht2'), one('yacht3')]; for (let i = 1; i < 4; i++) this.yacht[i].visible = false; this.city = s.children.filter(e => e.isMesh && !Object.values(this.rooms).includes(e) && !this.yacht.includes(e));
    this.cars = {}; for (const k of ['sedan', 'taxi', 'police', 'sport', 'pickup', 'van', 'cabrio']) this.cars[k] = new Inst(geo(M[k]), pm, 40); this.gond = new Inst(geo(M.gond), pm, 8);
    const tm = mat({ all: 1 }); this.ped = {}; for (const [k, n] of [['torso', 60], ['head', 60], ['sleeve', 120], ['hand', 120], ['leg', 120], ['shoe', 120], ['short', 60], ['long', 60], ['cap', 60], ['bun', 60], ['hat', 60], ['pistol', 40], ['smg', 20], ['shotgun', 20], ['rifle', 6], ['sniper', 6], ['rocket', 6], ['c4', 20], ['missile', 8], ['a_sup', 4], ['a_comp', 4], ['a_bar', 4], ['a_dot', 4], ['a_scope', 4], ['a_mag', 4], ['a_grip', 4], ['dress', 40], ['pony', 60], ['curl', 60]]) this.ped[k] = new Inst(geo(M[k]), tm, n);
    const cube = new THREE.BufferGeometry(), v = [], id = []; for (const [a, b, c] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]]]) { const q = v.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let i = 0; i < 3; i++) v.push((a[i] + b[i] * x + c[i] * y) / 2); id.push(q, q + 1, q + 2, q, q + 2, q + 3); }
    cube.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); cube.setAttribute('ac', new THREE.BufferAttribute(new Uint8Array(v.length / 3 * 4).map((_, i) => i % 4 === 3 ? 0 : 255), 4, true)); cube.setIndex(id);
    this.box = new Inst(cube, tm, 260); this.glow = new Inst(cube, mat({ all: 1, glow: 1 }), 260, false);
    const sk = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: .45, depthWrite: false }); this.skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), sk, 320); this.skid.count = 0; this.skid.frustumCulled = false; this.ski = 0; s.add(this.skid);
    this.ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .7, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false })); this.ring.visible = false; s.add(this.ring);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { a: { value: null }, g: { value: null }, d: { value: null }, r: { value: new THREE.Vector2() }, o: { value: new THREE.Vector2() }, hurt: { value: 0 }, night: U.uN, gray: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D a,d,g;uniform vec2 r,o;uniform float hurt,night,gray;${NOISE}
      float z(vec2 p){return texture2D(d,p).r*419.;}
      void main(){vec2 p=floor(v*r+o+.0001),u=(p+.5)/r,e=1./r;vec3 c=texture2D(a,u).rgb;float m=z(u),q=max(max(z(u+vec2(e.x,0.)),z(u-vec2(e.x,0.))),max(z(u+vec2(0.,e.y)),z(u-vec2(0.,e.y))));
      c*=1.-.5*smoothstep(.55,1.5,q-m);c+=texture2D(g,u).rgb*(.12+night*.75)*(1.-c*.6);float y=dot(c,vec3(.3,.59,.11));c=mix(vec3(y),c,1.16);c=mix(c*vec3(1.05,.99,.95),c*vec3(.95,.93,1.12)+vec3(.0,.004,.022),night);
      c=floor(c*22.+bay(p)*.95)/22.;vec2 w=v-.5;c*=1.-dot(w,w)*(.35+night*.25);c=mix(c,vec3(.75,.05,.08),hurt*dot(w,w)*2.);c=mix(c,vec3(y)*vec3(1.,.8,.75)*.8,gray);gl_FragColor=vec4(c,1.);}`
    })); this.qs = new THREE.Scene(); this.qs.add(this.q); this.q.frustumCulled = false;
    // 光晕：半分辨率取亮部，一次模糊
    this.gq = new THREE.Mesh(this.q.geometry, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, r: { value: new THREE.Vector2() } }, vertexShader: this.q.material.vertexShader,
      fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D a;uniform vec2 r;void main(){vec3 s=vec3(0.);float w=0.;for(int i=0;i<18;i++){float f=float(i)+.5,q=sqrt(f/18.)*9.,t=f*2.39996,k=1.-q*.095;vec3 c=texture2D(a,v+vec2(cos(t),sin(t))*q/r).rgb;float m=max(c.r,max(c.g,c.b)),n=min(c.r,min(c.g,c.b));s+=c*smoothstep(.6,.95,m)*(.12+.88*(m-n)/max(m,.01))*k;w+=k;}gl_FragColor=vec4(s/w*2.2,1.);}` })); this.gq.frustumCulled = false; this.gs = new THREE.Scene(); this.gs.add(this.gq);
  },
  room(k) { for (const n in this.rooms) { const e = this.rooms[n]; e.visible = n === k; if (n === k) e.position.set(ASSETS.rooms[n].x, 0, ASSETS.rooms[n].z); } for (const e of this.city) e.visible = !k; if (k) this.heli.visible = this.rotor.visible = false; this.skid.visible = !k; this.scene.background.set(k ? 0x0d0a12 : 0x3b7f95); if (!k) this.scene.background.setRGB(.2, .5, .6); },
  resize(w, h) {
    this.r.setPixelRatio(1); const H = Save.d.res, W = round(H * w / h), d = min(devicePixelRatio || 1, 2); this.W = W; this.H = H; const k = max(1, round(h * d / H)); this.r.setSize(W * k, H * k, false); if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); this.gt.dispose(); }
    this.rt = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); const u = this.q.material.uniforms; u.a.value = this.rt.texture; u.d.value = this.rt.depthTexture; u.r.value.set(W, H);
    this.gt = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); u.g.value = this.gt.texture; this.gq.material.uniforms.a.value = this.rt.texture; this.gq.material.uniforms.r.value.set(W, H);
  },
  basis() { const Y = this.yaw, f = this.pitch; return { r: [cos(Y), 0, -sin(Y)], u: [-sin(Y) * sin(f), cos(f), -cos(Y) * sin(f)], b: [sin(Y) * cos(f), sin(f), cos(Y) * cos(f)] }; },
  // 摇杆方向 → 世界方向
  dir(x, y) { const Y = this.yaw; return [cos(Y) * x + sin(Y) * y, -sin(Y) * x + cos(Y) * y]; },
  // 世界坐标 → 屏幕比例（0..1）
  proj(x, y, z) { const B = this.basis(), d = [x - this.tx, y, z - this.tz], a = d[0] * B.r[0] + d[2] * B.r[2], b = d[0] * B.u[0] + d[1] * B.u[1] + d[2] * B.u[2]; return [.5 + a / (this.vh * this.W / this.H), .5 - b / this.vh]; },
  light(x, z, r, i, c) { if (this.lights.length < 60) this.lights.push([x, z, r, i, c, hypot(x - this.tx, z - this.tz)]); },
  sky() {       // 时间 → 光照
    const h = this.hour, e = sin((h - 6) / 12 * PI), n = clamp(.55 - e * 2.1, 0, 1), g = clamp(1 - abs(e - .22) * 3.2, 0, 1) * (1 - n); U.uN.value = n; const S = this.sun, a = clamp((h - 12) / 7, -1, 1);
    S.color.setRGB(lerp(1, .62, n) + g * .12, lerp(.94, .6, n) - g * .22, lerp(.82, .95, n) - g * .42); S.intensity = lerp(3.1, 1.25, n); this.hemi.color.setRGB(lerp(.75, .52, n) + g * .15, lerp(.88, .46, n), lerp(1, .55, n) + g * .06); this.hemi.groundColor.setRGB(lerp(.55, .14, n) + g * .12, lerp(.47, .13, n), lerp(.42, .24, n)); this.hemi.intensity = lerp(1.75, 1.7, n);
    this.sd = [lerp(-.45, -.85, abs(a)) * (a < 0 ? -1 : 1), 1, .55];
    if (G.room) { const d = { bar: .55, club: .85, show: .6 }[G.room] || 0; U.uN.value = d; this.sd = [.4, 1, .7]; S.color.setRGB(1, lerp(.95, .8, d), lerp(.88, .85, d)); S.intensity = lerp(2.3, .75, d); this.hemi.color.setRGB(lerp(1, .6, d), lerp(.95, .45, d), lerp(.9, .72, d)); this.hemi.groundColor.setRGB(.5, .42, .4); this.hemi.intensity = lerp(1.7, 1.25, d); if (d) { const r = ASSETS.rooms[G.room], t = G.t; for (let i = 0; i < 4; i++) this.light(r.x + sin(t * .7 + i * 1.6) * r.w * .32, r.z + cos(t * .9 + i * 2.1) * r.d * .3, 6.5, .9, col(['#ff4fa3', '#36e6ff', '#ffd23f', '#b57bff'][i])); } }
  },
  draw(dt, t) {
    this.yaw += angd(this.yaw, this.tyaw) * (1 - exp(-7 * dt)); this.sky(); const B = this.basis(), px = this.vh / this.H; let x = this.tx + rnd(-1, 1) * this.shake, z = this.tz + rnd(-1, 1) * this.shake; this.shake *= exp(-7 * dt);
    const a = x * B.r[0] + z * B.r[2], b = x * B.u[0] + z * B.u[2], A = round(a / px) * px, C = round(b / px) * px, T = [0, 1, 2].map(i => [x, 0, z][i] + B.r[i] * (A - a) + B.u[i] * (C - b)); this.q.material.uniforms.o.value.set((a - A) / px, (b - C) / px);
    const c = this.cam, w = this.vh * this.W / this.H / 2; c.left = -w; c.right = w; c.top = this.vh / 2; c.bottom = -this.vh / 2; c.updateProjectionMatrix(); c.position.set(T[0] + B.b[0] * 200, B.b[1] * 200 + T[1], T[2] + B.b[2] * 200); c.up.set(...B.u); c.lookAt(T[0], T[1], T[2]);
    U.uT.value = t;  U.uC.value.set(...B.b); const S = this.sun, R = w * 1.25 + 8, q = R * 2 / 1024, X = round(x / q) * q, Z = round(z / q) * q, sc = S.shadow.camera; S.target.position.set(X, 0, Z); S.position.set(X + this.sd[0] * 110, 110, Z + this.sd[2] * 110); if (abs(sc.right - R) > .5) { sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 330; sc.updateProjectionMatrix(); }
    this.lights.sort((a, b) => a[5] - b[5]); for (let i = 0; i < NL; i++) { const l = this.lights[i], v = U.uL.value[i]; if (l) { v.set(l[0], l[1], l[2], l[3]); U.uLc.value[i].set(l[4].r, l[4].g, l[4].b); } else v.w = 0; } this.lights.length = 0;
    this.wheel.rotation.z = t * .12; const p = City.poi.wheel, G = ['#ffd23f', '#ff7a9c', '#5fc7c0', '#f3efe2']; for (let i = 0; i < 8; i++) { const g = t * .12 + i * TAU / 8; this.gond.add(mtx(p[0] + 12.9 * cos(g), p[1] + 12.9 * sin(g), p[2]), col(G[i % 4])); }
    this.gond.flush(); for (const k in this.cars) this.cars[k].flush(); for (const k in this.ped) this.ped[k].flush(); this.box.flush(); this.glow.flush(); this.skid.count = min(320, this.ski); this.skid.instanceMatrix.needsUpdate = true;
    this.r.setRenderTarget(this.rt); this.r.render(this.scene, c); this.r.shadowMap.autoUpdate = false; this.r.setRenderTarget(this.gt); this.r.render(this.gs, c); this.r.setRenderTarget(null); this.r.render(this.qs, c); this.r.shadowMap.autoUpdate = true;
  }
};
