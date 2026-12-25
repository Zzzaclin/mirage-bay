'use strict';
/* ===== actors.js：人物（模块化拼装 + 行走路线）、车辆物理、交通、警察 ===== */
const SKIN = ['#f0c9a4', '#d9a57c', '#b07850', '#7d5236', '#5a3a28'], HAIR = ['#2a211d', '#5a3a24', '#c9974a', '#8d3f2a', '#d9d4c8', '#e06aa8', '#3b5f8a'], SHIRT = ['#e8534a', '#3f9fb5', '#f0b23c', '#f3efe2', '#5fae7a', '#8a6fc0', '#ff8fb0', '#39424a', '#c9b48a', '#ff7a3c'], PANT = ['#2f3b52', '#54443a', '#c9b48a', '#6b7a86', '#23282c', '#e9e1cc', '#8c4a3f'];
const PAINTS = ['#e8534a', '#f3efe2', '#2f6f9a', '#f0b23c', '#3a4146', '#5fae7a', '#ff8fb0', '#6bc4c9', '#8f98a0', '#7a3f8a', '#b9402f', '#e6d3a8'];
const HEROES = [{ n: '阿凯', skin: SKIN[1], hair: '#2a211d', h: 'short', shirt: '#3f8f88', pant: '#54443a', shoe: '#f3efe2', sleeve: 1, man: 1 }, { n: '露米', skin: SKIN[2], hair: '#4a2a1e', h: 'long', shirt: '#ff6f91', pant: '#2f3b52', shoe: '#f3efe2', sleeve: 0 }];
const GUNS = {      // d 伤害 cd 射击间隔 r 射程 sp 散布 mag 弹匣 rl 换弹秒数
  fist: { n: '拳头', cd: .38, d: 14, r: 1.9 }, pistol: { n: '手枪', cd: .28, d: 18, r: 32, sp: .03, mag: 12, rl: 1.1, price: 200, pack: 40 }, smg: { n: '冲锋枪', cd: .085, d: 9, r: 28, sp: .09, mag: 30, rl: 1.5, price: 700, pack: 120 }, shotgun: { n: '霰弹枪', cd: .85, d: 13, r: 17, sp: .16, n2: 6, mag: 6, rl: 1.9, price: 900, pack: 20 },
  rifle: { n: '步枪', cd: .13, d: 17, r: 40, sp: .045, mag: 30, rl: 1.7, price: 1600, pack: 90 }, sniper: { n: '狙击枪', cd: 1.25, d: 95, r: 58, sp: .004, mag: 5, rl: 2.4, price: 2400, pack: 15 }, rocket: { n: '火箭炮', cd: 1, d: 100, r: 60, sp: 0, mag: 1, rl: 2.2, price: 4500, pack: 4 }, c4: { n: 'C4', cd: .6, d: 120, r: 6, sp: 0, price: 900, pack: 3 }
};
const CARS = { sedan: { n: '海雀', v: 27, a: 12, hp: 100 }, taxi: { n: '黄鳍出租', v: 28, a: 13, hp: 110 }, police: { n: '巡警车', v: 34, a: 17, hp: 140 }, sport: { n: '蝠鲼 GT', v: 42, a: 24, hp: 90 }, pickup: { n: '老船长', v: 26, a: 12, hp: 150 }, van: { n: '海牛货车', v: 23, a: 9, hp: 170 }, cabrio: { n: '日落敞篷', v: 33, a: 16, hp: 90 } };
const GEAR_Y = .12, PS = 1.5, B4 = new THREE.Matrix4(), T4 = new THREE.Matrix4();
const outfit = () => ({ skin: pick(SKIN), hair: pick(HAIR), h: pick(['short', 'short', 'long', 'cap', 'bun', 'hat']), shirt: pick(SHIRT), pant: pick(PANT), shoe: pick(['#f3efe2', '#23282c', '#7a4232']), sleeve: random() < .5 });
const COP = () => ({ skin: pick(SKIN), hair: '#26354a', h: 'cap', shirt: '#4a6a9a', pant: '#26354a', shoe: '#1d2022', sleeve: 1 }), GANG = () => ({ skin: pick(SKIN), hair: '#8a2f4a', h: pick(['cap', 'short']), shirt: '#8a2f4a', pant: '#23282c', shoe: '#f3efe2', sleeve: 0 });
function part(k, x, y, z, rx, rz, c, ry = 0) { T4.copy(E4.compose(P3.set(x, y, z), Q4.setFromEuler(Eu.set(rx, ry, rz, 'YXZ')), S3.set(1, 1, 1))).premultiply(B4); View.ped[k].add(T4, col(c)); }
// 人物动作：走、跑、举枪、出拳、开车坐姿、晒太阳、跳舞、举手、倒地
function drawPed(p) {
  const L = p.look, w = p.walk || 0, v = clamp((p.sp || 0) / 5, 0, 1.5), s = sin(w) * v, bob = abs(cos(w)) * .05 * v; let hip = .74, rx = 0, y = GEAR_Y, legL = s * .85, legR = -s * .85, aL = -s * .8, aR = s * .8, aLz = -.08, aRz = .08, lean = v > 1 ? .18 : .04 * v, hx = 0, ty = 0, gun = p.gun && p.gun !== 'fist';
  if (p.down) { const k = min(1, (p.downT || 0) * 4); rx = PI / 2 * k; y += .22 * k; aL = -2.2; aR = -1.4; legL = .3; legR = -.2; gun = false; }
  else if (p.pose === 'sun') { rx = PI / 2; y = .32; aL = 2.9; aR = .1; legL = -.35; gun = false; }
  else if (p.pose === 'sit') { hip = .5; legL = legR = 1.45; aL = aR = 1.1; }
  else if (p.pose === 'dance') { const d = p.walk * 1.7; hip += abs(sin(d)) * .1; aL = 2.4 + sin(d) * .7; aR = 2.4 - sin(d) * .7; aLz = -.5; aRz = .5; legL = sin(d) * .4; legR = -sin(d) * .4; ty = sin(d * .5) * .4; }
  else if (p.pose === 'jog') { const d = p.walk * 1.8; hip += abs(cos(d)) * .06; legL = sin(d) * .9; legR = -legL; aL = -legL; aR = legL; lean = .15; }
  else if (p.pose === 'box') { const d = sin(p.walk * 2.2); aL = 1.3 + d * .3; aR = 1.3 - d * .3; aLz = .3; aRz = -.3; lean = .15; ty = d * .3; }
  else if (p.pose === 'hands') { aL = aR = 2.9; aLz = -.3; aRz = .3; }
  else if (gun && (p.aimT > 0 || p.k !== 'civ')) { aR = 1.55; aRz = -.1; if (p.gun !== 'pistol' && p.gun !== 'c4') { aL = 1.35; aLz = .5; } }
  if (p.punch > 0) { aR = 1.6; aRz = -.15; lean = .22; }
  if (p.roll > 0) { rx = -(1 - p.roll / .45) * TAU; y += .35; hip = .5; legL = legR = 1.6; aL = aR = 1.5; }
  B4.compose(P3.set(p.x, y + (p.y || 0), p.z), Q4.setFromEuler(Eu.set(rx, p.a, 0, 'YXZ')), S3.set(PS, PS, PS)); if (p.roll > 0 || p.pose === 'sun') { T4.makeTranslation(0, -.7, 0); B4.multiply(T4); }
  const H = hip + bob, sh = H + .55, S = sin(lean), hz = -S * .6; part('leg', -.13, H, 0, legL, 0, L.pant); part('leg', .13, H, 0, legR, 0, L.pant); part('shoe', -.13, H, 0, legL, 0, L.shoe); part('shoe', .13, H, 0, legR, 0, L.shoe);
  part('torso', 0, H - .02, 0, -lean, 0, L.shirt, ty); part('head', 0, H + .6, hz, hx, 0, L.skin); part(L.h, 0, H + .6, hz, hx, 0, L.hair);
  part('sleeve', -.38, sh, hz * .9, aL, aLz, L.shirt); part('sleeve', .38, sh, hz * .9, aR, aRz, L.shirt); part('hand', -.38, sh, hz * .9, aL, aLz, L.sleeve ? L.skin : L.shirt); part('hand', .38, sh, hz * .9, aR, aRz, L.skin);
  if (L.dress) part('dress', 0, H + .02, 0, legL * .15, 0, L.dress, ty);
  if (gun && !p.down) Arms.held(p, .38 + sin(aRz) * .56, sh - .56 * cos(aR), hz - .56 * sin(aR), aR - 1.55);
}
/* ---------- 车辆 ---------- */
function mkCar(k, x, z, a, c) { return { car: 1, k, x, z, a, vx: 0, vz: 0, v: 0, slip: 0, hp: CARS[k].hp, c: k === 'taxi' ? '#f5c02e' : k === 'police' ? '#20303f' : c || pick(PAINTS), drv: null, st: 0, tilt: 0, fire: 0, seed: random() * 9, ai: null, stuck: 0, honk: 0, sir: false, occ: null }; }
function drawCar(c) {
  const y = GEAR_Y * .4 + (c.y || 0), n = U.uN.value; View.cars[c.k].add(mtx(c.x, y, c.z, c.a, 1, c.nose || 0, c.tilt), col(c.dead ? '#2a2624' : c.c)); const f = fwd(c.a);
  if (c.drv && !c.dead) { if (n > .25) { View.light(c.x + f[0] * 7, c.z + f[1] * 7, 7.5, n * .9, col('#ffe9b0')); } if (c.v < -.5 || c.brk) View.light(c.x - f[0] * 3, c.z - f[1] * 3, 3, .5, col('#ff3020')); if (c.k === 'cabrio' && c.occ) { const o = c.occ, s = [cos(c.a), -sin(c.a)]; drawPed({ look: o, x: c.x - s[0] * .4 - f[0] * -.1 - f[0] * .35, z: c.z - s[1] * .4 - f[1] * .35, a: c.a, pose: 'sit', y: -.12, k: 'civ' }); } }
  if (c.sir && !c.dead) { const b = floor(G.t * 7 + c.seed) % 2, s = [cos(c.a), -sin(c.a)]; View.light(c.x + (b ? 1 : -1) * s[0], c.z + (b ? 1 : -1) * s[1], 9, 1.1, col(b ? '#2f6bff' : '#ff2a2a')); View.glow.add(mtx(c.x + (b ? .33 : -.33) * s[0], y + 1.72, c.z + (b ? .33 : -.33) * s[1], c.a, .5, 0, 0, .3, .4), col(b ? '#9fc0ff' : '#ffb0a0')); }
}
/* ---------- 交通 ---------- */
const lanePt = (A, B, s) => { const a = City.xy(A), b = City.xy(B), dx = sign(b[0] - a[0]), dz = sign(b[1] - a[1]); return [a[0] + dx * s - dz * 3.4, a[1] + dz * s + dx * 3.4, dx, dz]; };
const nextNode = (A, B, goal) => { const o = City.adj[B].filter(n => n !== A); if (!o.length) return A; if (goal) { const p = City.path(B, goal); if (p[1]) return p[1]; } const a = City.xy(A), b = City.xy(B), st = o.find(n => { const c = City.xy(n); return c[0] - b[0] === b[0] - a[0] && c[1] - b[1] === b[1] - a[1]; }); return st && random() < .5 ? st : pick(o); };
function steerTo(c, x, z, sp, dt) { const w = headTo(x - c.x, z - c.z), d = angd(c.a, w); let thr = c.v < sp ? 1 : c.v > sp + 2 ? -1 : 0; if (abs(d) > 1.2 && c.v > 9) thr = -.6; c.brk = thr < 0; carStep(c, thr * (c.agg || .7), clamp(d * 2.2, -1, 1), c.agg && abs(d) > .9 && c.v > 14, dt); }
function driveAI(c, dt) {
  const A = c.ai; if (!A.n) A.n = nextNode(A.a, A.b, A.goal); const p = City.xy(A.a), q = City.xy(A.b), dx = sign(q[0] - p[0]), dz = sign(q[1] - p[1]); let s = (c.x - p[0]) * dx + (c.z - p[1]) * dz; if (s > 59) { A.a = A.b; A.b = A.n; A.n = nextNode(A.a, A.b, A.goal); return driveAI(c, dt * .999); }
  const look = 5 + abs(c.v) * .45, turn = (() => { const r = City.xy(A.n); return sign(r[0] - q[0]) !== dx || sign(r[1] - q[1]) !== dz; })(); let u = max(s, 5) + look, T = lanePt(A.a, A.b, min(u, 57)); if (u > 57) { const N = lanePt(A.b, A.n, 7), k = clamp((u - 57) / 13, 0, 1); T = [lerp(T[0], N[0], k), lerp(T[1], N[1], k)]; }
  let sp = c.agg ? A.sp || 24 : 9.5 + c.seed * .25; if (turn && s > 40) sp = min(sp, c.agg ? 11 : 5.5); const f = fwd(c.a);
  if (!c.agg) {
    const L = City.light(A.b, dx !== 0, G.t); if (L && s > 36 && s < 51.5) sp = min(sp, s > 48.5 ? 0 : 4); const R = 4.5 + abs(c.v) * .75; let bl = 0;
    const chk = (o, r) => { const X = o.x - c.x, Z = o.z - c.z, d = X * f[0] + Z * f[1], l = abs(X * f[1] - Z * f[0]); if (d > .5 && d < R + r && l < 1.15 + r * .4) { bl = max(bl, d < 3.4 + r ? 2 : 1); return 1; } }; for (const o of G.cars) if (o !== c && !(o.dead && c.wait > 6)) chk(o, 1.6); for (const o of G.peds) if (!o.down) chk(o, .6); if (!G.p.car) chk(G.p, .6);
    if (bl) { sp = bl > 1 ? 0 : min(sp, 3); if (c.v < 1) { c.wait = (c.wait || 0) + dt; if (c.wait > 2.5 && c.honk <= 0 && dist(c, G.p) < 24) { c.honk = 4; Snd.play('horn', .3, c); } if (c.wait > 9) sp = 5; } } else c.wait = 0; c.honk -= dt; if (c.panic > 0) { c.panic -= dt; sp = 20; }
  }
  if (sp <= 0) { c.brk = 1; const k = exp(-6 * dt); c.vx *= k; c.vz *= k; carStep(c, 0, 0, 0, dt); } else steerTo(c, T[0], T[1], sp, dt);
}
/* ---------- 行人路线：绕街区走人行道，路口走斑马线 ---------- */
const COR = [[9, 9], [55, 9], [55, 55], [9, 55]];
const corner = (i, j, c) => [i * 64 + COR[c][0], j * 64 + COR[c][1]];
function mkPed(k, x, z, o = {}) { const p = { k, x, z, a: rnd(0, TAU), sp: 0, walk: rnd(0, 9), hp: k === 'civ' ? 40 : k === 'cop' ? 75 : 70, look: k === 'civ' ? outfit() : k === 'cop' ? COP() : GANG(), gun: k === 'civ' ? null : 'pistol', cd: rnd(.5, 1.4), aimT: 0, base: rnd(1.3, 2), jit: rnd(-1, 1), ...o }; G.peds.push(p); return p; }
const okBlock = (i, j) => i >= 0 && j >= 0 && i < 10 && j < 11 && i !== 4;
function walkTo(p, x, z, sp, dt) { const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz); if (d < .35) { p.sp = 0; return true; } p.a += clamp(angd(p.a, headTo(dx, dz)), -9 * dt, 9 * dt); p.sp = damp(p.sp, sp, 8, dt); p.x += dx / d * p.sp * dt; p.z += dz / d * p.sp * dt; p.walk += p.sp * dt * 2.9; if (City.hit(p, .35)) { p.bump = (p.bump || 0) + dt; if (p.bump > 1.2) { p.bump = 0; return true; } } return d < sp * dt * 2 + .3; }
function civAI(p, dt) {
  if (p.pose === 'sun') return; if (p.fear > 0) { p.fear -= dt; p.pose = null; p.path = null; const d = hypot(p.x - p.fx, p.z - p.fz) || 1; if (p.cower) { p.pose = 'hands'; p.sp = 0; return; } walkTo(p, p.x + (p.x - p.fx) / d * 9 + p.jit * 4, p.z + (p.z - p.fz) / d * 9 + p.jit * 4, 5.4 + p.jit * .5, dt); if (p.fear <= 0) p.r = null; return; }
  if (p.pose === 'dance') { p.walk += dt * 4.2; return; } if (p.beach) { if (walkTo(p, 654.2 + p.jit, p.tz, p.beach, dt)) { p.tz = clamp(p.z + (random() < .5 ? -1 : 1) * rnd(30, 90), 5, 700); } return; }
  if (p.idle > 0) { p.idle -= dt; p.sp = 0; return; }
  if (!p.r) { const i = clamp(floor(p.x / 64), 0, 9), j = clamp(floor(p.z / 64), 0, 10); let c = 0, m = 1e9; for (let k = 0; k < 4; k++) { const q = corner(i, j, k), d = hypot(q[0] - p.x, q[1] - p.z); if (d < m) { m = d; c = k; } } p.r = { i, j, c, d: random() < .5 ? 1 : 3 }; }
  const r = p.r, q = corner(r.i, r.j, r.c); if (r.cross) { const n = `${r.nx},${r.nz}`, horiz = r.cross === 'x'; if (!r.go) { const L = City.adj[n] ? City.light(n, !horiz ? false : true, G.t) : 0; p.sp = 0; if (L === 0 && random() < dt * 2) r.go = 1; else if (random() < dt * .08) r.go = 1; return; } }
  if (walkTo(p, q[0] + p.jit * 1.1, q[1] + p.jit * 1.1, p.base, dt)) {
    r.cross = 0; r.go = 0; const u = random(); if (u < .1) p.idle = rnd(1, 5);
    if (u > .55) { const right = r.c === 1 || r.c === 2, bot = r.c > 1; if (random() < .5) { const ni = r.i + (right ? 1 : -1); if (okBlock(ni, r.j)) { r.nx = r.i + (right ? 1 : 0); r.nz = r.j + (bot ? 1 : 0); r.i = ni; r.c = [1, 0, 3, 2][r.c]; r.cross = 'x'; return; } } else { const nj = r.j + (bot ? 1 : -1); if (okBlock(r.i, nj)) { r.nx = r.i + (right ? 1 : 0); r.nz = r.j + (bot ? 1 : 0); r.j = nj; r.c = [3, 2, 1, 0][r.c]; r.cross = 'z'; return; } } } r.c = (r.c + r.d) % 4;
  }
}
/* ---------- 持枪敌人：警察和帮派 ---------- */
function foeAI(p, dt) {
  const T = G.p, tx = T.x, tz = T.z, d = hypot(tx - p.x, tz - p.z), W = G.stars, cop = p.k === 'cop'; p.aimT -= dt; p.cd -= dt; if (cop && !W) { p.gun = null; return civAI(p, dt); } if (cop) p.gun = p.gun || 'pistol'; if (!cop && !p.mad) { if (d < 17 && City.ray(p.x, p.z, (tx - p.x) / d, (tz - p.z) / d, d) >= d - 1) G.mad(); p.sp = 0; return; }
  const see = d < (cop ? (G.seen > 2 ? 15 : 27) : 34) && City.ray(p.x, p.z, (tx - p.x) / d, (tz - p.z) / d, d) >= d - 1.5; if (see && cop) G.seen = 0; const arrest = cop && W === 1 && !T.car, want = arrest ? 1.2 : p.gun === 'shotgun' ? 8 : 12 + p.jit * 3;
  if (!see || d > want) { let x = tx, z = tz; if (!see) { if (cop) { x = G.lk.x; z = G.lk.z; } p.side = (p.side || 0) + dt; x += sin(p.side * .7 + p.jit * 5) * 14; z += cos(p.side * .9 + p.jit * 5) * 14; } walkTo(p, x, z, cop ? 4.9 : 4.2, dt); } else { p.sp = damp(p.sp, 0, 9, dt); p.a += clamp(angd(p.a, headTo(tx - p.x, tz - p.z)), -7 * dt, 7 * dt); }
  if (arrest) { if (d < 1.7) G.bust += dt * (T.sp < 1 ? 1 : .35); return; } if (see && d < 26 && p.cd <= 0 && (!cop || W > 1 || T.car)) { const g = GUNS[p.gun]; p.cd = g.cd * 1.6 + rnd(.35, 1); p.aimT = .7; G.shoot(p, headTo(tx - p.x, tz - p.z) + rnd(-.09, .09) * (T.car ? 1.6 : 1) * (T.roll > 0 ? 3 : 1), g, .42); }
}
function copCar(c, dt) {
  const T = G.p, d = dist(c, T), f = [(T.x - c.x) / (d || 1), (T.z - c.z) / (d || 1)], los = City.ray(c.x, c.z, f[0], f[1], min(d, 60)) >= min(d, 60) - 2; if (d < (G.seen > 2 ? 22 : 36) && los) G.seen = 0; c.sir = true; c.agg = 1;
  if (!T.car && d < 13 && los || c.hp < 25) { const k = exp(-4 * dt); c.vx *= k; c.vz *= k; carStep(c, 0, 0, 0, dt); if (abs(c.v) < 2) G.copsOut(c); return; }
  if (T.car && d < 9 && abs(T.car.v) < 2.5 && abs(c.v) < 4) { G.copsOut(c); return; }
  if (c.rev > 0) { c.rev -= dt; carStep(c, -1, c.st > 0 ? -1 : 1, 0, dt); return; } if (abs(c.v) < 1) { c.stuck += dt; if (c.stuck > 1.1) { c.rev = 1; c.stuck = 0; } } else c.stuck = 0;
  if (los && d < (G.seen > 2 ? 22 : 44)) { const k = min(1, d / 30); steerTo(c, T.x + (T.car ? T.car.vx * k : 0), T.z + (T.car ? T.car.vz * k : 0), T.car ? max(16, abs(T.car.v) + 7) : 15, dt); } else { if (!c.ai) { const l = City.lane(c.x, c.z); c.ai = { a: l[0], b: l[1] }; } if (c.lk !== G.lk.n) { c.lk = G.lk.n; c.got = 0; } if (c.ai.b === c.lk) c.got = 1; c.ai.goal = c.got ? null : c.lk; c.ai.sp = c.got ? 15 : 25; driveAI(c, dt); }
}
