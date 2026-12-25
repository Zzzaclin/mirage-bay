'use strict';
/* ===== arms.js：八槽武器轮盘、弹匣与换弹、火箭弹、C4、改装 ===== */
const WHEEL = ['fist', 'pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'rocket', 'c4'];
// 改装件：部位 → [编号, 名称, 价格, 说明, 效果]
const MODS = {
  muz: { n: '枪口', L: [['sup', '消音器', 450, '枪声小，不惊动路人和警察', { sil: 1, d: .95 }], ['comp', '制退器', 350, '更稳', { sp: .6 }], ['bar', '重型枪管', 600, '伤害和射程提高', { d: 1.18, r: 1.12 }]] },
  sight: { n: '瞄具', L: [['dot', '红点镜', 300, '更准', { sp: .75 }], ['scope', '四倍镜', 700, '射程大增', { r: 1.35, sp: .7 }]] },
  mag: { n: '弹匣', L: [['ext', '扩容弹匣', 400, '多装六成子弹', { mag: 1.6 }], ['fast', '快拔弹匣', 350, '换弹快一倍', { rl: .5 }]] },
  grip: { n: '握把', L: [['vert', '垂直握把', 280, '连射更稳', { sp: .65 }], ['light', '轻型握把', 420, '射速提高', { cd: .86 }]] },
  ammo: { n: '弹药', L: [['hollow', '空尖弹', 500, '对人伤害提高', { d: 1.25 }], ['ap', '穿甲弹', 550, '打车伤害翻倍', { car: 2.2 }]] },
  skin: { n: '涂装', L: [['#ffffff', '原厂黑', 0, ''], ['#ffd36a', '亮金', 800, ''], ['#ff8fc0', '霓虹粉', 300, ''], ['#6fd8e8', '海湾蓝', 300, ''], ['#8fd07a', '丛林绿', 300, ''], ['#ff7a6a', '落日红', 300, '']] }
};
const FIT = { pistol: ['muz', 'sight', 'mag', 'ammo', 'skin'], smg: ['muz', 'sight', 'mag', 'grip', 'ammo', 'skin'], shotgun: ['muz', 'sight', 'mag', 'grip', 'skin'], rifle: ['muz', 'sight', 'mag', 'grip', 'ammo', 'skin'], sniper: ['muz', 'mag', 'ammo', 'skin'], rocket: ['mag', 'skin'] };
// 枪身像素图（44×16 格）：[x,y,w,h,色]；挂件位置：枪口、瞄具、弹匣、握把；三维挂件位置（前后, 高低）
const GART = {
  fist: [[14, 3, 14, 10, 0], [16, 1, 3, 3, 0], [20, 1, 3, 3, 0], [24, 1, 3, 3, 0], [11, 6, 4, 4, 0], [16, 5, 11, 1, 2]], pistol: [[12, 4, 20, 4, 0], [12, 8, 6, 6, 1], [19, 8, 4, 2, 2], [30, 5, 3, 2, 2]], smg: [[8, 4, 24, 4, 0], [32, 5, 5, 2, 2], [17, 8, 3, 7, 2], [10, 8, 3, 5, 1], [3, 5, 5, 2, 2], [2, 5, 2, 5, 2]], shotgun: [[12, 5, 27, 2, 0], [18, 7, 12, 3, 1], [3, 5, 10, 4, 1], [2, 6, 2, 5, 1], [12, 7, 3, 3, 2]],
  rifle: [[10, 4, 20, 4, 0], [30, 5, 11, 2, 2], [22, 4, 9, 4, 1], [16, 8, 4, 6, 2], [11, 8, 3, 5, 1], [2, 4, 8, 4, 1], [2, 8, 2, 3, 1]], sniper: [[10, 6, 14, 3, 0], [24, 6, 18, 2, 2], [12, 2, 12, 2, 2], [14, 4, 2, 2, 2], [20, 4, 2, 2, 2], [2, 6, 9, 4, 3], [2, 10, 2, 2, 3], [18, 8, 12, 2, 3], [12, 9, 3, 4, 1]], rocket: [[4, 5, 30, 5, 3], [33, 4, 4, 7, 0], [37, 5, 5, 5, 4], [2, 4, 3, 7, 0], [14, 10, 3, 5, 2], [22, 10, 3, 4, 2], [18, 2, 5, 3, 2]], c4: [[10, 4, 24, 9, 5], [10, 7, 24, 1, 2], [18, 5, 8, 5, 2], [20, 6, 4, 2, 4], [26, 2, 6, 2, 4]]
}, GAT = { pistol: [33, 5, 20, 4, 14, 13, 0, 0, -.42, .06, -.08, -.16], smg: [37, 5, 18, 4, 18, 14, 25, 8, -.72, .08, -.29, -.3], shotgun: [39, 5, 20, 5, 0, 0, 24, 10, -.95, .05, -.4, -.1], rifle: [41, 5, 17, 4, 17, 13, 26, 8, -1, .09, -.33, -.32], sniper: [42, 6, 0, 0, 17, 9, 0, 0, -1.36, .07, -.2, -.1], rocket: [0, 0, 0, 0, 0, 0, 0, 0, -1, .1, 0, 0] };
function drawGun(cv, k, m = {}) {
  cv.width = 44; cv.height = 16; const g = cv.getContext('2d'), sk = m.skin && m.skin !== '#ffffff' ? m.skin : '#c9cfd2', C = [k === 'fist' ? '#f0c9a4' : sk, '#a9744a', k === 'fist' ? '#b07850' : '#6b7277', '#7f8f6a', '#ff6a5a', '#e0d2a8'], R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }; for (const [x, y, w, h, c] of GART[k]) R(x, y, w, h, C[c]);
  const a = GAT[k]; if (!a) return; if (m.muz === 'sup') R(a[0] - 1, a[1] - 1, min(7, 44 - a[0]), 4, '#8a9096'); if (m.muz === 'comp') R(a[0] - 2, a[1] - 1, 3, 4, '#ffd36a'); if (m.muz === 'bar') R(a[0] - 6, a[1] - 1, 7, 3, '#aab2b8'); if (m.sight === 'dot') { R(a[2], a[3] - 3, 5, 3, '#8a9096'); R(a[2] + 3, a[3] - 2, 1, 1, '#ff4a4a'); } if (m.sight === 'scope') { R(a[2] - 3, a[3] - 3, 12, 2, '#8a9096'); R(a[2] + 7, a[3] - 4, 3, 4, '#aab2b8'); } if (m.mag === 'ext' && a[4]) R(a[4] - 1, a[5] - 1, 4, 3, '#ffd36a'); if (m.mag === 'fast' && a[4]) R(a[4] - 1, a[5], 4, 1, '#8dff7a'); if (m.grip && a[6]) R(a[6], a[7], 2, 5, m.grip === 'vert' ? '#8a9096' : '#8dff7a');
}
const Arms = {
  clip: {}, rl: 0, proj: [], bombs: [], memo: {},
  mods: k => Save.d.mods[k] || {},
  stat(k) { const m = this.mods(k), id = k + JSON.stringify(m); if (this.memo[id]) return this.memo[id]; const s = { ...GUNS[k], car: 1 }; for (const p in m) { const o = MODS[p].L.find(o => o[0] === m[p]), e = o && o[4]; if (e) for (const q in e) s[q] = q === 'sil' ? 1 : (s[q] === undefined ? 1 : s[q]) * e[q]; } if (s.mag) s.mag = round(s.mag); return this.memo[id] = s; },
  left(k) { if (this.clip[k] === undefined) this.clip[k] = min(this.stat(k).mag, G.ammo[k] || 0); return min(this.clip[k], G.ammo[k] || 0); },
  reload(k = G.p.gun) { const s = this.stat(k); if (!s.mag || this.rl > 0 || this.left(k) >= min(s.mag, G.ammo[k] || 0)) return; this.rl = s.rl; this.rk = k; Snd.play('reload'); },
  select(k) { const p = G.p; if (k !== 'fist' && !(G.ammo[k] > 0)) return; p.gun = k; this.rl = 0; p.cd = max(p.cd, .2); Snd.play('ui'); },
  // 扣扳机：返回是否开火
  use(k) { if (this.rl > 0) return false; if (this.left(k) <= 0) { this.reload(k); return false; } this.clip[k]--; if (--G.ammo[k] <= 0) { delete G.ammo[k]; delete this.clip[k]; } return true; },
  fire(T, aim) {
    const p = G.p, k = p.gun, s = this.stat(k); if (k === 'c4') { if (!(G.ammo.c4 > 0)) return; p.cd = .6; if (--G.ammo.c4 <= 0) delete G.ammo.c4; this.plant(); if (!G.ammo.c4) G.cycle(); return; } if (!this.use(k)) return; p.cd = s.cd; p.aimT = .5; const a = abs(angd(p.a, aim)) < .7 ? aim : p.a;
    if (k === 'rocket') { const f = fwd(a); this.proj.push({ x: p.x + f[0] * 1.6, z: p.z + f[1] * 1.6, a, t: 0 }); Snd.play('rocket'); View.shake = max(View.shake, .4); G.fear(p.x, p.z, 26); G.crime(6); } else { G.shoot(p, a, s); View.shake = max(View.shake, k === 'sniper' ? .35 : .12); }
    if (!(G.ammo[k] > 0)) G.cycle();
  },
  plant() { const p = G.p, f = fwd(p.a), x = p.x + f[0] * .9, z = p.z + f[1] * .9; let c = null; for (const q of G.cars) if (hypot(q.x - x, q.z - z) < 2.6) c = q; const b = { x, z, y: .15, c }; if (c) { const g = fwd(c.a), X = x - c.x, Z = z - c.z; b.l = clamp(X * g[0] + Z * g[1], -1.8, 1.8); b.s = clamp(X * -g[1] + Z * g[0], -.95, .95); b.y = .8; UI.tip('C4 贴在车上了，按“引爆”'); } else UI.tip('C4 放好了，走远点再按“引爆”'); this.bombs.push(b); Snd.play('door'); },
  detonate() { const L = this.bombs.splice(0); if (!L.length) return; Snd.play('ui'); L.forEach((b, i) => this.fuse.push([.12 + i * .22, b])); G.crime(10); }, fuse: [],
  tick(dt) {
    const p = G.p; if (this.rl > 0) { this.rl -= dt; if (this.rl <= 0) { this.clip[this.rk] = min(this.stat(this.rk).mag, G.ammo[this.rk] || 0); Snd.play('door'); } }
    for (const b of this.bombs.concat(this.fuse.map(f => f[1]))) if (b.c) { const g = fwd(b.c.a); b.x = b.c.x + g[0] * b.l - g[1] * b.s; b.z = b.c.z + g[1] * b.l + g[0] * b.s; }
    this.fuse = this.fuse.filter(f => { f[0] -= dt; if (f[0] > 0) return true; G.boom(f[1].x, f[1].z, 1, 2.6); return false; });
    this.proj = this.proj.filter(r => {
      r.t += dt; const f = fwd(r.a), n = 4, st = min(46, 16 + r.t * 90) * dt / n; for (let i = 0; i < n; i++) {
        r.x += f[0] * st; r.z += f[1] * st; let hit = City.ray(r.x, r.z, f[0], f[1], .5) < .4 || r.t > 1.9; for (const c of G.cars) if (c !== p.car && hypot(c.x - r.x, c.z - r.z) < 1.9) hit = true; for (const e of G.peds) if (!e.down && !e.mate && hypot(e.x - r.x, e.z - r.z) < .9) hit = true; const h = G.heli; if (h && hypot(h.x - r.x, h.z - r.z) < 2.6) { h.hp = 0; hit = true; } if (hit) { G.boom(r.x, r.z, 1, 2.2); return false; }
      } if (random() < .9) G.puff(r.x - f[0], 1.4, r.z - f[1], '#c9c4ba', 1); View.light(r.x, r.z, 7, 1.2, col('#ffb060')); return true;
    });
  },
  draw() { for (const r of this.proj) View.ped.missile.add(mtx(r.x, 1.4, r.z, r.a, PS), col('#ffffff')); for (const b of this.bombs) { View.ped.c4.add(mtx(b.x, b.y, b.z, 0, PS), col('#ffffff')); if (floor(G.t * 4) % 2) View.glow.add(mtx(b.x, b.y + .16, b.z, 0, .12), col('#ff3a2a')); } },
  // 在人手里画枪和挂件
  held(p, x, y, z, rx) { const m = p.k === 'me' ? this.mods(p.gun) : {}, a = GAT[p.gun], P = (k, oz, oy) => part(k, x, y + oy * cos(rx) - oz * sin(rx), z + oy * sin(rx) + oz * cos(rx), rx, 0, '#ffffff'); part(p.gun, x, y, z, rx, 0, m.skin || '#ffffff'); if (!a) return; if (m.muz) P('a_' + m.muz, a[8], 0); if (m.sight) P('a_' + m.sight, -.12, a[9]); if (m.mag === 'ext') P('a_mag', a[10], a[11]); if (m.grip) P('a_grip', a[8] * .62, -.05); },
  // ---- 改装台 ----
  bench(k) {
    const guns = Object.keys(FIT).filter(k => G.ammo[k] > 0 || Save.d.guns[k]); if (!guns.length) return UI.tip('你还没有能改装的枪'); if (!k) return UI.list(() => ({ title: '改装台', note: '选一把枪', items: guns.map(k => ({ t: GUNS[k].n, s: Object.keys(this.mods(k)).filter(q => q !== 'skin').length + ' 个配件', gun: k, f: () => this.bench(k) })) }));
    const bars = () => { const s = this.stat(k), b = GUNS[k], d = document.createElement('div'); d.className = 'gst'; const c = document.createElement('canvas'); drawGun(c, k, this.mods(k)); d.append(c); for (const [n, v, w] of [['伤害', s.d * (s.n2 || 1) / 110, b.d * (b.n2 || 1) / 110], ['射速', .09 / s.cd + .1, .09 / b.cd + .1], ['精准', 1 - s.sp * 5, 1 - b.sp * 5], ['射程', s.r / 70, b.r / 70], ['弹匣', s.mag / 60, b.mag / 60]]) { const r = document.createElement('p'), t = document.createElement('span'), o = document.createElement('i'), u = document.createElement('u'); t.textContent = n; o.style.width = clamp(v, .04, 1) * 100 + '%'; if (v > w + .001) o.className = 'up'; if (v < w - .001) o.className = 'dw'; u.append(o); r.append(t, u); d.append(r); } return d; };
    const own = Save.d.own, page = pt => UI.list(() => ({ title: GUNS[k].n + '：' + MODS[pt].n, head: bars(), back: () => this.bench(k), items: MODS[pt].L.map(([id, n, c, note]) => { const key = k + pt + id, cur = this.mods(k)[pt] === id, has = own[key] || !c; return { t: n, s: note, r: cur ? '已装' : has ? '装上' : '$' + c, on: cur, f: () => { if (!has) { if (!Life.pay(c, '改装：' + n)) return; own[key] = 1; } const m = { ...this.mods(k) }; if (cur && pt !== 'skin') delete m[pt]; else m[pt] = id; Save.put({ mods: { ...Save.d.mods, [k]: m }, own }); delete this.clip[k]; Snd.play('reload'); } }; }) }));
    UI.list(() => ({ title: '改装：' + GUNS[k].n, head: bars(), back: () => this.bench(), items: FIT[k].map(pt => { const m = this.mods(k)[pt], o = MODS[pt].L.find(o => o[0] === m); return { t: MODS[pt].n, r: o ? o[1] : '空', f: () => page(pt) }; }) }));
  },
  shop() { UI.list(() => ({ title: '老贝枪店', note: `你有 $${Save.d.money}`, items: WHEEL.slice(1).map(k => ({ t: GUNS[k].n, s: `${GUNS[k].pack} 发，现有 ${G.ammo[k] || 0}`, r: '$' + GUNS[k].price, gun: k, f: () => { if (Life.pay(GUNS[k].price, GUNS[k].n)) { Save.d.guns[k] = 1; G.give(k, GUNS[k].pack); } } })).concat([{ t: '防弹衣', s: '护甲回满', r: '$350', f: () => { if (Life.pay(350, '防弹衣')) G.p.arm = 100; } }]) })); }
};
// ---- 轮盘：按住右上武器框，朝方向滑动再松手；轻点则停留，点选 ----
const Wheel = {
  on: false, sel: 0,
  init() {
    const w = $('wheel'), box = $('gunbox'); WHEEL.forEach((k, i) => { const b = document.createElement('button'), a = i * TAU / 8 - PI / 2; b.style.left = 50 + cos(a) * 37 + '%'; b.style.top = 50 + sin(a) * 37 + '%'; b.append(document.createElement('canvas'), document.createElement('small')); b.onclick = () => { this.sel = i; this.close(true); }; $('wring').append(b); });
    $('wrl').onclick = () => { this.close(false); Arms.reload(); }; w.addEventListener('pointerdown', e => { if (e.target === w) this.close(false); });
    box.addEventListener('pointerdown', e => { e.preventDefault(); if (this.on) return; this.open(); this.id = e.pointerId; this.o = In.pt(e); this.far = false; }); addEventListener('pointermove', e => { if (!this.on || e.pointerId !== this.id) return; const q = In.pt(e), x = q[0] - this.o[0], y = q[1] - this.o[1]; if (hypot(x, y) > 26) { this.far = true; this.pick(x, y); } }); const up = e => { if (this.on && e.pointerId === this.id) { this.id = null; if (this.far) this.close(true); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  },
  pick(x, y) { this.sel = (round((atan2(y, x) + PI / 2) / (TAU / 8)) + 8) % 8; this.show(); },
  open() { if (UI.paused || G.st !== 'play' || G.room) return; this.on = true; this.sel = max(0, WHEEL.indexOf(G.p.gun)); document.body.classList.add('wh'); [...$('wring').children].forEach((b, i) => { const k = WHEEL[i]; if (k) drawGun(b.children[0], k, Arms.mods(k)); }); this.show(); Snd.play('ui'); },
  show() { [...$('wring').children].forEach((b, i) => { const k = WHEEL[i], has = k === 'fist' || G.ammo[k] > 0; b.className = (i === this.sel ? 'on ' : '') + (has ? '' : 'no'); b.children[1].textContent = k === 'fist' ? '' : has ? k === 'c4' ? G.ammo[k] : `${Arms.left(k)}/${G.ammo[k] - Arms.left(k)}` : '无'; }); const k = WHEEL[this.sel]; $('wname').textContent = GUNS[k].n; $('wnote').textContent = k === 'fist' ? '' : Object.entries(Arms.mods(k)).filter(m => m[0] !== 'skin').map(([p, v]) => MODS[p].L.find(o => o[0] === v)[1]).join(' ') || (k === 'c4' ? '放置后按引爆' : '未改装'); },
  close(ok) { if (!this.on) return; this.on = false; document.body.classList.remove('wh'); if (ok) Arms.select(WHEEL[this.sel]); }
};
