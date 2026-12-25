'use strict';
/* ===== core.js：数学工具、存档、城市数据（路网、碰撞、寻路） ===== */
const { sin, cos, abs, min, max, floor, round, hypot, atan2, sqrt, random, PI, exp, sign, ceil } = Math, TAU = PI * 2;
const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + random() * (b - a), pick = a => a[floor(random() * a.length)];
const angd = (a, b) => { let d = (b - a) % TAU; return d > PI ? d - TAU : d < -PI ? d + TAU : d; }, damp = (a, b, k, dt) => lerp(a, b, 1 - exp(-k * dt)), dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const fwd = a => [-sin(a), -cos(a)], headTo = (dx, dz) => atan2(-dx, -dz);          // 朝向 0 = 北（-z）
// 新系统的存档：改装、背包、恋爱、房产、短信……
function Save0() { return { mods: {}, own: {}, guns: {}, bag: { soda: 1, flower: 1 }, fit: {}, fitn: {}, homes: {}, love: {}, met: {}, fam: {}, fv: {}, tn: {}, cd: {}, cars: [], sms: [], log: [] }; }
const Save = {
  k: 'mirage-bay', d: { money: 250, done: 0, gun: {}, skin: 0, snd: true, mus: true, steer: 'stick', asst: true, res: 270, shadow: true, tod: 'auto', hour: 6.2, rot: .6, best: 0, voice: true, dnd: false, hr: 0, yacht: 0, rent: null, sold: 0, ...Save0() },
  load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem(this.k) || '{}')); } catch (e) { } }, put(o) { Object.assign(this.d, o); try { localStorage.setItem(this.k, JSON.stringify(this.d)); } catch (e) { } }
};
const City = {
  init() {
    const C = this.c = ASSETS.city; this.S = C.S; this.adj = {}; this.poi = C.poi; this.grid = new Map();
    for (const [t, i, j] of C.edges) { const a = `${i},${j}`, b = t === 'h' ? `${i + 1},${j}` : `${i},${j + 1}`; (this.adj[a] = this.adj[a] || []).push(b); (this.adj[b] = this.adj[b] || []).push(a); }
    this.nodes = Object.keys(this.adj); C.solid.forEach((s, n) => { for (let x = floor(s[0] / 16); x <= floor(s[2] / 16); x++) for (let z = floor(s[1] / 16); z <= floor(s[3] / 16); z++) { const k = x * 1000 + z; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(s); } });
  },
  xy(n) { const [i, j] = n.split(','); return [i * this.S, j * this.S]; },
  shore: z => 706 + 7 * sin(z * .021) + 4 * sin(z * .053 + 1),
  // 圆形碰撞：返回撞击法线（没撞到为 null）
  hit(o, r) {
    let n = null; const X = floor(o.x / 16), Z = floor(o.z / 16);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
      const L = this.grid.get((X + a) * 1000 + Z + b); if (!L) continue;
      for (const s of L) {
        const px = clamp(o.x, s[0], s[2]), pz = clamp(o.z, s[1], s[3]), dx = o.x - px, dz = o.z - pz, d = dx * dx + dz * dz; if (d >= r * r) continue;
        if (d > 1e-6) { const q = sqrt(d); n = [dx / q, dz / q]; o.x = px + n[0] * r; o.z = pz + n[1] * r; }
        else { const e = [o.x - s[0], s[2] - o.x, o.z - s[1], s[3] - o.z], m = e.indexOf(min(...e)); n = [[-1, 0], [1, 0], [0, -1], [0, 1]][m]; if (m < 2) o.x = m ? s[2] + r : s[0] - r; else o.z = m > 2 ? s[3] + r : s[1] - r; }
      }
    }
    if (o.x > 1000) { const q = G.room && ASSETS.rooms[G.room]; if (q) { const a = q.w / 2 - r, b = q.d / 2 - r, x = clamp(o.x, q.x - a, q.x + a), z = clamp(o.z, q.z - b, q.z + b); if (x !== o.x || z !== o.z) { n = [sign(x - o.x), sign(z - o.z)]; o.x = x; o.z = z; } } return n; }
    const W = (c, f, v, nn) => { if (c) { o[f] = v; n = nn; } }, pier = abs(o.z - 352) < 9 && o.x > 672, E = pier ? 799 : this.shore(o.z) - 4;
    W(o.x < -13.4 + r, 'x', -13.4 + r, [1, 0]); W(o.z < -13.4 + r, 'z', -13.4 + r, [0, 1]); W(o.z > 717.4 - r, 'z', 717.4 - r, [0, -1]); W(o.x > E - r, 'x', E - r, [-1, 0]); return n;
  },
  // 射线：返回命中距离
  ray(x, z, dx, dz, L) {
    for (let d = 0; d < L; d += 1.2) { const X = x + dx * d, Z = z + dz * d, A = this.grid.get(floor(X / 16) * 1000 + floor(Z / 16)); if (A) for (const s of A) if (s[4] > 1.4 && X > s[0] && X < s[2] && Z > s[1] && Z < s[3]) return d; } return L;
  },
  near(x, z) { let b, m = 1e9; for (const n of this.nodes) { const [a, c] = this.xy(n), d = hypot(a - x, c - z); if (d < m) { m = d; b = n; } } return b; },
  path(a, b) { const f = { [a]: 0 }, q = [a]; for (let i = 0; i < q.length && !(b in f); i++) for (const n of this.adj[q[i]]) if (!(n in f)) { f[n] = q[i]; q.push(n); } const o = []; for (let n = b; n; n = f[n]) o.unshift(n); return o; },
  // 离某点最近的车道：{a,b} 有向边
  lane(x, z) { let r, m = 1e9; for (const [t, i, j] of this.c.edges) { const S = this.S, h = t === 'h', cx = i * S + (h ? 32 : 0), cz = j * S + (h ? 0 : 32), d = h ? abs(z - cz) + max(0, abs(x - cx) - 30) : abs(x - cx) + max(0, abs(z - cz) - 30); if (d < m) { m = d; const A = `${i},${j}`, B = h ? `${i + 1},${j}` : `${i},${j + 1}`, s = h ? z > cz : x < cx; r = s ? [A, B] : [B, A]; } } return r; },
  light(n, horiz, t) { const [i, j] = n.split(','), k = (t / 8 + ((+i + +j) % 2) * .5) % 2; return horiz ? (k < .82 ? 0 : k < 1 ? 1 : 2) : (k > 1 && k < 1.82 ? 0 : k >= 1.82 ? 1 : 2); }   // 0 绿 1 黄 2 红
};
