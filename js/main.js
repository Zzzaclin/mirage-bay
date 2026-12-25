'use strict';
/* ===== main.js：启动、镜头、主循环、自动画质 ===== */
const Main = {
  last: 0, acc: 0, n: 0, slow: 0,
  boot() { Save.load(); City.init(); Phys.init(); View.init($('cv')); G.init(); UI.init(); In.init(); UI.layout(); View.yaw = View.tyaw = Save.d.rot; $('load').remove(); document.fonts && document.fonts.load('12px Px'); requestAnimationFrame(t => { this.last = t; this.loop(t); }); },
  cam(dt) {
    const p = G.p, c = p.car, v = View; if (G.st === 'menu') { const t = G.t * .035; v.tx = 640 + sin(t) * 22; v.tz = 330 + cos(t * 1.3) * 90; v.vh = 44; v.vc = { x: v.tx, z: v.tz }; return; }
    const s = c ? abs(c.v) : 0, vh = c ? 27 + s * .36 : p.boat && !G.room ? 34 + abs(G.boat.v) * .3 : G.room ? 14.5 : p.gun === 'sniper' ? 24 : 17.5; if (G.room) v.tyaw = clamp(v.tyaw, .12, 1.4); let lx = 0, lz = 0; if (c) { lx = c.vx * .34; lz = c.vz * .34; } else { const f = fwd(p.a); lx = f[0] * 1.4; lz = f[1] * 1.4; const L = p.lock; if (L && p.gun !== 'fist' && L.k !== 'civ') { lx = clamp((L.x - p.x) * .3, -4, 4); lz = clamp((L.z - p.z) * .3, -4, 4); } }
    if (hypot(v.tx - p.x, v.tz - p.z) > 60) { v.tx = p.x; v.tz = p.z; } v.lx = damp(v.lx || 0, lx, 3, dt); v.lz = damp(v.lz || 0, lz, 3, dt); v.vh = damp(v.vh, vh, 1.8, dt); v.tx = p.x + v.lx; v.tz = p.z + v.lz; if (G.room) { const q = ASSETS.rooms[G.room]; v.tx = lerp(p.x, q.x, .35); v.tz = lerp(p.z, q.z, .5) - (UI.open === 'talk' ? -3.4 : 0); } v.vc = { x: v.tx, z: v.tz };
  },
  step(dt) { In.read(); G.update(dt); if (G.st === 'play') { In.q = In.q.skip && G.mis ? { skip: In.q.skip } : {}; } },
  loop(t) {
    requestAnimationFrame(t => this.loop(t)); let dt = min(.1, (t - this.last) / 1000); this.last = t; if (dt <= 0) return; if (Wheel.on) dt *= .15;
    if (!UI.paused) { let k = dt; while (k > 0) { const s = min(k, 1 / 30); this.step(s); k -= s; } }
    this.cam(UI.paused ? 0 : dt); const u = View.q.material.uniforms; u.hurt.value = G.st === 'menu' ? 0 : max(G.flash, G.p.hp < 25 && !G.p.down ? .3 + .15 * sin(t / 200) : 0); u.gray.value = damp(u.gray.value, G.st === 'end' || (UI.paused && !['help', 'talk', 'list', 'game'].includes(UI.open)) ? .8 : 0, 5, dt);
    const p = G.p; U.uF.value = G.st === 'menu' ? 0 : 1; U.uP.value.set(p.x, 1, p.z); G.draw(); View.draw(UI.paused && UI.open !== 'talk' ? 0 : dt, G.t); Snd.tick(); if (G.st !== 'menu') { UI.hud(); if (this.n % 3 === 0 && !G.room) { if (this.n % 15 === 0) UI.route(); UI.mini(); } }
    if (this.n % 600 === 599 && G.st !== 'menu' && Save.d.tod === 'auto') Save.put({ hour: +View.hour.toFixed(2) });
    // 掉帧就先降阴影、再降分辨率
    this.n++; if (dt > .034 && !document.hidden && !UI.paused) this.slow++; if (this.n % 180 === 0) { if (this.slow > 110 && !window.NOAUTO) { if (Save.d.shadow) UI.opt('shadow'); else if (Save.d.res > 216) { Save.d.res = 270; UI.opt('res'); UI.opt('res'); } } this.slow = 0; }
  }
};
addEventListener('load', () => { try { Main.boot(); } catch (e) { console.error(e); const l = $('load'); if (l) l.textContent = '这台设备没能启动 3D 画面，请换一个浏览器再试。'; } });
