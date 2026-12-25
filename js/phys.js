'use strict';
/* ===== phys.js：车辆物理。刚体、碰撞、摩擦由 Box2D（planck.js）求解；轮胎、重量转移、悬挂在这里算 ===== */
// 质量（吨）、轮胎抓地、驱动方式（0 前驱 1 后驱 .5 四驱）、重心高
const SPEC = { sedan: [1.3, 1.35, 0, .45], taxi: [1.4, 1.35, 1, .45], police: [1.6, 1.55, .5, .42], sport: [1.25, 1.7, 1, .34], pickup: [1.9, 1.2, 1, .6], van: [2.4, 1.15, 1, .75], cabrio: [1.2, 1.45, 1, .4] };
const WB = 1.35, TW = .82, GR = 9.8;      // 半轴距、半轮距、重力
const Phys = {
  w: null, bodies: new Set(), hits: [], n: 0,
  init() {
    const P = planck, w = this.w = new P.World({ gravity: { x: 0, y: 0 }, allowSleep: true }), g = w.createBody(), add = s => g.createFixture(s, { friction: .1, restitution: .18 });
    for (const s of City.c.solid) add(new P.Box((s[2] - s[0]) / 2, (s[3] - s[1]) / 2, { x: (s[0] + s[2]) / 2, y: (s[1] + s[3]) / 2 }, 0));
    const L = [{ x: -13.4, y: -13.4 }, { x: -13.4, y: 717.4 }]; for (let z = 717.4; z > 361; z -= 12) L.push({ x: City.shore(z) - 4, y: z }); L.push({ x: City.shore(361) - 4, y: 361 }, { x: 799, y: 361 }, { x: 799, y: 343 }, { x: City.shore(343) - 4, y: 343 }); for (let z = 336; z > -13; z -= 12) L.push({ x: City.shore(z) - 4, y: z }); L.push({ x: City.shore(-13.4) - 4, y: -13.4 }); add(new P.Chain(L, true));
    w.on('post-solve', (c, im) => { const a = c.getFixtureA().getBody().car, b = c.getFixtureB().getBody().car; let j = 0; for (const v of im.normalImpulses) j += v || 0; if (j < .5) return; const m = c.getWorldManifold(null), p = m && m.points[0]; this.hits.push([a, b, j, p ? p.x : 0, p ? p.y : 0]); });
  },
  body(c) {
    const S = SPEC[c.k], b = c.b = this.w.createBody({ type: 'dynamic', position: { x: c.x, y: c.z }, angle: -c.a, linearVelocity: { x: c.vx, y: c.vz }, linearDamping: .03, angularDamping: .6 }); b.car = c;
    b.createFixture(new planck.Box(1, 2.2), { density: S[0] / 8.8, friction: .28, restitution: .12 }); b.s = [c.x, c.z, c.a, c.vx, c.vz]; c.ax = c.ay = 0; c.ctl = null; c.rt = c.rp = 0; this.bodies.add(b); return b;
  },
  // 游戏逻辑直接改了位置或速度（任务摆车、爆炸推开、刹停）时，写回刚体
  push(c) { const b = c.b || this.body(c), s = b.s; if (c.x !== s[0] || c.z !== s[1] || c.a !== s[2]) { b.setTransform({ x: c.x, y: c.z }, -c.a); b.setAwake(true); } if (c.vx !== s[3] || c.vz !== s[4]) b.setLinearVelocity({ x: c.vx, y: c.vz }); },
  tyres(c, h) {
    const b = c.b, D = CARS[c.k], S = SPEC[c.k], u = c.ctl, m = S[0], a = -b.getAngle(), f = fwd(a), r = [cos(a), -sin(a)], V = b.getLinearVelocity(), vf = V.x * f[0] + V.y * f[1], sp = abs(vf), top = D.v * (c.hp < 30 ? .75 : 1);
    if (!u) { if (!b.isAwake()) return; } const t = u ? u.t : 0, hb = u ? u.hb : 1, free = !u;
    // 车速越快，能打的方向越小，不会一打就甩
    const lim = min(.62, atan2(2 * WB * S[1] * GR * .82, vf * vf + 1)); c.st = damp(c.st, u ? u.s : 0, 11, h); const st = c.st * lim;
    let drive = 0, brake = 0; if (t > 0) { if (vf < -.5) brake = 1; else drive = D.a * t * max(0, 1 - vf / top); } else if (t < 0) { if (vf > .5) brake = -t; else drive = D.a * .7 * t * max(0, 1 + vf / 9); } else if (u) brake = .045;
    let slid = 0; const px = b.getPosition();
    for (let i = 0; i < 4; i++) {
      const front = i < 2, lx = i % 2 ? TW : -TW, lz = front ? WB : -WB, x = px.x + r[0] * lx + f[0] * lz, z = px.y + r[1] * lx + f[1] * lz, wa = a + (front ? st : 0), F = fwd(wa), R = [cos(wa), -sin(wa)];
      const N = max(.05, m / 4 * (GR - (front ? 1 : -1) * c.ax * S[3] / WB + (i % 2 ? -1 : 1) * c.ay * S[3] / TW)), v = b.getLinearVelocityFromWorldPoint({ x, y: z }), vl = v.x * F[0] + v.y * F[1], vs = v.x * R[0] + v.y * R[1];
      let mu = S[1]; if (c.dead) mu *= .7; const lock = hb && (!front || free); if (lock && !free) mu *= .5;
      let jl = drive * m * h * (front ? 1 - S[2] : S[2]) / 2, js = -vs * m / 4 * .55; const stop = (lock ? 1 : brake) * 13 * m / 4 * h; if (stop) jl -= sign(vl) * min(abs(vl) * m / 4 * .8, stop);
      const J = hypot(jl, js), max_ = mu * N * h; if (J > max_) { const k = max_ * .9 / J; jl *= k; js *= k; if (abs(vs) > 2.2 || lock) slid = max(slid, front ? .5 : 1); }
      b.applyLinearImpulse({ x: F[0] * jl + R[0] * js, y: F[1] * jl + R[1] * js }, { x, y: z }, true);
    }
    // 车身稳定系统：把打滑的横摆拉回驾驶者想要的弧线，手刹时放开
    if (u && !hb) { const want = -vf * Math.tan(st) / (2 * WB), w = b.getAngularVelocity(); b.setAngularVelocity(w + (want - w) * min(1, h * 9)); }
    c.sld = slid;
  },
  step(dt) {
    const L = G.cars, n = max(1, ceil(dt * 90)), h = dt / n; this.n++;
    for (const c of L) { this.push(c); c.b.seen = this.n; } for (const b of this.bodies) if (b.seen !== this.n) { this.bodies.delete(b); b.car.b = null; this.w.destroyBody(b); }
    this.hits.length = 0; const before = new Map(L.map(c => [c, [c.vx, c.vz]]));
    for (let i = 0; i < n; i++) { for (const c of L) this.tyres(c, h); this.w.step(h, 6, 3); }
    for (const c of L) {
      const b = c.b, p = b.getPosition(), v = b.getLinearVelocity(), s = b.s, o = before.get(c); c.a += angd(c.a, -b.getAngle()); c.x = p.x; c.z = p.y; c.vx = v.x; c.vz = v.y; s[0] = c.x; s[1] = c.z; s[2] = c.a; s[3] = c.vx; s[4] = c.vz;
      const f = fwd(c.a), r = [cos(c.a), -sin(c.a)], ax = clamp(((c.vx - o[0]) * f[0] + (c.vz - o[1]) * f[1]) / dt, -16, 16), ay = clamp(((c.vx - o[0]) * r[0] + (c.vz - o[1]) * r[1]) / dt, -16, 16); c.ax = damp(c.ax, ax, 9, dt); c.ay = damp(c.ay, ay, 9, dt); c.v = c.vx * f[0] + c.vz * f[1]; c.slip = c.vx * r[0] + c.vz * r[1];
      // 悬挂：弹簧加阻尼，刹车点头、加速抬头、过弯侧倾
      const q = SPEC[c.k][3] * .028; c.rt += ((c.ay * q - c.tilt) * 95 - c.rt * 11) * dt; c.tilt = clamp(c.tilt + c.rt * dt, -.2, .2); c.nose = c.nose || 0; c.rp += ((c.ax * q * .55 - c.nose) * 95 - c.rp * 11) * dt; c.nose = clamp(c.nose + c.rp * dt, -.1, .1);
      if (c.sld > .4 && hypot(c.vx, c.vz) > 4 && (abs(c.slip) > 2.4 || (c.ctl && c.ctl.hb)) && dist(c, G.p) < 45) for (const s of [-.85, .85]) G.skid(c.x - f[0] * 1.4 + r[0] * s, c.z - f[1] * 1.4 + r[1] * s, c.a);
      c.ctl = null; c.hc = max(0, (c.hc || 0) - dt);
    }
    const M = new Map(); for (const [a, b, j, x, z] of this.hits) { const k = (a ? L.indexOf(a) : 'w') + '|' + (b ? L.indexOf(b) : 'w'), e = M.get(k); if (e) { e[2] += j; } else M.set(k, [a, b, j, x, z]); }
    for (const [a, b, j, x, z] of M.values()) a && b ? this.crash(a, b, j * (1 / SPEC[a.k][0] + 1 / SPEC[b.k][0]) / 1.12, x, z) : this.wall(a || b, j / SPEC[(a || b).k][0] / 1.18, x, z);
  },
  wall(c, v, x, z) { if (v < 6 || c.hc > 0) return; c.hc = .3; G.hurtCar(c, (v - 5.5) * 1.6); G.spark(x, .7, z, 6); if (dist(c, G.p) < 30) Snd.play('crash', v / 25); if (c === G.p.car) View.shake = max(View.shake, min(1, v / 26)); },
  crash(a, b, v, x, z) {
    if (v < 3.5 || (a.hc > 0 && b.hc > 0)) return; a.hc = b.hc = .25; G.hurtCar(a, v * .75, b.drv); G.hurtCar(b, v * .75, a.drv); G.spark(x, .7, z, 5); if (dist(a, G.p) < 30) Snd.play('crash', v / 25);
    for (const [p, q] of [[a, b], [b, a]]) if (p === G.p.car) { View.shake = max(View.shake, min(.8, v / 28)); if (q.k === 'police' && q.drv) G.crime(12); else if (v > 9 && q.drv) G.crime(5); }
  }
};
// 油门 thr -1..1，方向 steer -1..1（正为左），hb 手刹；真正的受力在 Phys.step 里统一算
function carStep(c, thr, steer, hb) { c.ctl = { t: thr, s: clamp(steer, -1, 1), hb: hb ? 1 : 0 }; }
/* ---------- 省心驾驶：摇杆推向哪就开向哪，自动油门、对准车道、路口自动减速转弯 ---------- */
const Assist = {
  roads: null,
  road(x, z, h) {      // 某点所在的横路或竖路中心线，没有则 null
    if (!this.roads) this.roads = new Set(City.c.edges.map(e => e.join())); const u = h ? x : z, w = h ? z : x, j = round(w / 64); if (abs(w - j * 64) > 9.5) return null; const i = floor(u / 64), has = i => this.roads.has(h ? ['h', i, j].join() : ['v', j, i].join()), d = u - i * 64; return has(i) || (d < 9 && has(i - 1)) || (d > 55 && has(i + 1)) ? j * 64 : null;
  },
  card: h => round(h / (PI / 2)) * PI / 2,
  // 沿路方向 A 行驶时应取的朝向：res 是拇指偏差，偏得多就换到路的另一侧
  lane(c, A, res) {
    const f = fwd(A), hz = abs(f[0]) > .5, m = this.road(c.x, c.z, hz); if (m === null) return null; const r = [cos(A), -sin(A)], off = hz ? (c.z - m) * r[1] : (c.x - m) * r[0], dead = .2, e = abs(res) < dead ? 0 : res - sign(res) * dead; const T = e ? clamp(off - e * 16, -4.4, 4.4) : lerp(clamp(off, -4.4, 4.4), 3.4, .55); return A - clamp((T - off) / (5 + abs(c.v) * .55), -.5, .5);
  },
  run(c, dt) {
    const D = CARS[c.k], gas = In.gas, brk = In.brk, m = min(1, hypot(In.sx, In.sy)), on = m > .12, w = on ? View.dir(In.sx, In.sy) : null, v = c.v, Mv = this.card(c.a); let H = on ? headTo(w[0], w[1]) : abs(angd(c.a, Mv)) < .35 ? Mv : c.a, thr, st;
    if (!on && In.lr) { c.rv = c.back = 0; return [gas - brk, In.lr]; }      // 键盘或左右键：手动打方向
    if (In.hb) { const d = angd(c.a, H); c.rv = 0; return [gas - brk, on ? clamp(d * 1.8, -1, 1) : 0]; }
    const dif = abs(angd(c.a, H));
    if (brk) { const e = angd(c.a + (v < 0 ? PI : 0), H); return [-1, on ? clamp(e * 1.6, -1, 1) * (v < -.3 ? -1 : 1) : 0]; }
    // 顶住东西动不了：自动倒一把
    if ((on || gas) && abs(v) < .6 && !c.rv) { c.jam = (c.jam || 0) + dt; if (c.jam > .8) { c.jam = 0; c.back = .9; } } else if (!(c.back > 0)) c.jam = 0;
    if (c.back > 0) { c.back -= dt; const e = angd(c.a, H); return [-.9, abs(e) > .15 ? -sign(e) : 0]; }
    // 摇杆往车尾推：减速后自动掉头；前面被堵住才倒车（车尾朝摇杆方向走）
    if (on && dif > (c.rv ? 1.75 : 2.55) && !gas) {
      if (v > 5.5) return [-1, 0]; const f = fwd(c.a), r = [cos(c.a), -sin(c.a)], room = City.ray(c.x, c.z, f[0], f[1], 9) >= 8 && v > -1;
      if (room && !c.rv) { if (!c.ut) { const hz = abs(f[0]) > .7, l = this.road(c.x, c.z, hz), o = l === null ? City.ray(c.x, c.z, -r[0], -r[1], 14) - City.ray(c.x, c.z, r[0], r[1], 14) : hz ? (c.z - l) * r[1] : (c.x - l) * r[0]; c.ut = o >= 0 ? 1 : -1; } return [clamp((5 - v) * .5, -1, 1), c.ut]; } c.rv = 1; const e = angd(c.a + PI, H); return [v < -9 ? 0 : -.8 * m, -clamp(e * 1.6, -1, 1)]; } c.rv = 0; if (dif < 1) c.ut = 0;
    let sp = gas ? D.v : on ? lerp(5, min(19, D.v * .68), clamp((m - .15) / .7, 0, 1)) : 0; const A = this.card(H), res = angd(A, H), g = fwd(Mv), hz = abs(g[0]) > .5, side = abs(angd(Mv, A)); let hold = false;
    if (on && abs(res) < .62 && side > 1 && side < 2 && abs(angd(c.a, Mv)) < .5 && v > 3) {      // 想在前面路口拐弯：先沿路走，减速，到点再打方向
      const line = this.road(c.x, c.z, hz); if (line !== null) { const u = hz ? c.x : c.z, s = hz ? sign(g[0]) : sign(g[1]), k = s > 0 ? ceil((u - 3) / 64) : floor((u + 3) / 64), d = (k * 64 - u) * s, right = angd(Mv, A) < 0, at = right ? 9.4 : 5.6, q = fwd(A), nx = hz ? k * 64 : line, nz = hz ? line : k * 64;
        if (d > at && d < 15 + v * 1.1 && this.road(nx + q[0] * 20, nz + q[1] * 20, !hz) !== null) { hold = true; sp = min(sp, sqrt(81 + 2 * 8 * (d - at))); const n = this.lane(c, Mv, 0); H = n === null ? Mv : n; } }
    }
    if (!hold) { const n = abs(res) < .55 && (v > 1 || !on) ? on || H === Mv ? this.lane(c, on ? A : Mv, on ? res : 0) : null : null; if (n !== null) H = n; }
    let d = angd(c.a, H); if (c.ut && abs(d) > 2.2) d = c.ut * abs(d); const e = abs(d); if (e > .3) sp = min(sp, lerp(14, 7.5, clamp((e - .3) / .7, 0, 1)), e > 1.5 ? 5.5 : 99);
    thr = on || gas ? clamp((sp - v) * .55, -1, 1) : v > .6 ? -.55 : 0; if (thr < 0 && v < .6) thr = 0; st = clamp(d * 2.1, -1, 1) * (v < -.5 ? -1 : 1); return [thr, st];
  }
};
