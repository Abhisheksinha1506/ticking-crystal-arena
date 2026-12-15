/* Ticking Crystal Arena — render.js
 * Canvas renderer and effects. A riveted brass-and-verdigris chamber hangs in
 * a dark engine hall and turns as the pads are pushed; bomb-strapped runners
 * chase a glowing crystal. Reads BC.sim state; never mutates it.
 * Keeps the BC.fx interface main.js uses: reset, add, update, draw, shake, flash.
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';
  const U = BC.U, T = BC.T, S = BC.S, W = BC.W, H = BC.H;
  const PAL = BC.PAL, COL = BC.COLORS;
  const TAU = Math.PI * 2;
  const rnd = n => FX.rnd(n); // FX loads before this file in the page; tests load this file without it
  const INK = '#050806';
  const SERIF = "Georgia,'Times New Roman',serif";
  const BRASS = ['#f3d58a', '#c79a3e', '#6e4a14'];

  /* ---------- effects (chamber space, drawn inside the rotated chamber) ---------- */
  const fx = BC.fx = { parts: [], shake: 0, flash: 0 };
  fx.reset = function () { FX.clear(); fx.shake = 0; fx.flash = 0; };
  fx.add = function (type, x, y, c) {
    const col = c || PAL.verd2;
    if (type === 'boom') {
      FX.emit({ x, y, life: 0.5, size: 10, grow: 260, color: '#ffd27a', kind: 'ring', width: 10 });
      FX.burst(34, 420, { x, y, life: 0.7, size: 4, color: '#ffb347', kind: 'spark', width: 3 });
      FX.burst(16, 200, { x, y, life: 0.9, size: 5, color: '#5a4630', kind: 'chunk', g: 500 });
      FX.burst(10, 80, { x, y, life: 1.4, size: 14, grow: 40, color: '#2a2a26', kind: 'smoke', alpha: 0.6 });
      fx.flash = 1;
    } else if (type === 'goal') {
      FX.emit({ x, y, life: 0.6, size: 8, grow: 200, color: col, kind: 'ring', width: 8 });
      FX.burst(30, 260, { x, y, life: 0.8, size: 4, color: col, kind: 'spark', width: 2.5 });
      FX.burst(14, 160, { x, y, life: 1, size: 3, color: '#bff5e8', kind: 'dot', g: 200 });
    } else {
      FX.burst(type === 'rotate' ? 10 : 8, 160, { x, y, life: 0.5, size: 3, color: col, kind: 'dot', g: 200 });
    }
  };
  fx.update = function (dt) {
    fx.shake = Math.max(0, fx.shake - dt * 40);
    fx.flash = Math.max(0, fx.flash - dt * 3);
  };
  fx.draw = function (ctx) { FX.particles(ctx); };

  /* ---------- engine hall behind the chamber ---------- */
  function paintHall(g, v) {
    g.fillStyle = FX.fade(g, 0, v.y, 0, v.y + v.h, ['#0d1412', '#06090a', '#020303']); g.fillRect(v.x, v.y, v.w, v.h);
    // pipes and girders
    g.strokeStyle = '#1a2420'; g.lineWidth = 26;
    for (let i = 0; i < 6; i++) { const x = v.x + (i + 0.5) * v.w / 6; g.beginPath(); g.moveTo(x, v.y); g.lineTo(x + (rnd(i) - 0.5) * 80, v.y + v.h); g.stroke(); }
    g.strokeStyle = 'rgba(120,150,125,.08)'; g.lineWidth = 4;
    for (let i = 0; i < 6; i++) { const x = v.x + (i + 0.5) * v.w / 6 - 8; g.beginPath(); g.moveTo(x, v.y); g.lineTo(x + (rnd(i) - 0.5) * 80, v.y + v.h); g.stroke(); }
    for (let k = 0; k < 3; k++) {
      const y = v.y + v.h * (0.2 + k * 0.3);
      g.fillStyle = '#1b1610'; g.fillRect(v.x, y, v.w, 18);
      g.fillStyle = 'rgba(199,154,62,.15)'; g.fillRect(v.x, y, v.w, 3);
      for (let x = v.x; x < v.x + v.w; x += 40) { g.fillStyle = 'rgba(199,154,62,.25)'; FX.disc(g, x, y + 9, 2.5); g.fill(); }
    }
    // big cogs in the dark
    for (let i = 0; i < 5; i++) {
      const cx = v.x + rnd(i + 30) * v.w, cy = v.y + rnd(i + 40) * v.h, r = 50 + rnd(i + 50) * 90;
      cog(g, cx, cy, r, rnd(i) * 2, 'rgba(60,70,55,.35)');
    }
    const lamp = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 520);
    lamp.addColorStop(0, 'rgba(143,227,208,.16)'); lamp.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lamp; g.fillRect(v.x, v.y, v.w, v.h);
  }
  function cog(g, cx, cy, r, a, col) {
    g.save(); g.translate(cx, cy); g.rotate(a); g.fillStyle = col;
    g.beginPath();
    const n = Math.max(8, Math.round(r / 9));
    for (let i = 0; i < n * 2; i++) { const rr = i % 2 ? r : r * 0.86, aa = i * Math.PI / n; g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
    g.closePath(); g.fill();
    g.globalCompositeOperation = 'destination-out'; FX.disc(g, 0, 0, r * 0.3); g.fill();
    g.restore();
  }
  function hall(ctx, v, t) {
    const c = FX.layer('hall', v.w, v.h, g => { g.translate(-v.x, -v.y); paintHall(g, v); });
    ctx.drawImage(c, v.x, v.y, v.w, v.h);
    if (!v.calm) for (let i = 0; i < 2; i++) cog(ctx, W / 2 + (i ? 330 : -330), H / 2 + (i ? 180 : -170), 70, t * (i ? -0.25 : 0.3), 'rgba(110,74,20,.25)');
  }

  /* ---------- chamber (chamber space) ---------- */
  function paintPlate(g) {
    const gr = g.createLinearGradient(0, 0, S, S);
    gr.addColorStop(0, '#3a2408'); gr.addColorStop(0.5, '#5a3410'); gr.addColorStop(1, '#24160a');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { g.fillStyle = rnd(i) < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,220,160,.05)'; g.fillRect(rnd(i + 1) * S, rnd(i + 2) * S, 2 + rnd(i + 3) * 3, 1.5); }
    for (let i = 0; i < 14; i++) { const x = rnd(i + 70) * S, y = rnd(i + 80) * S, r = 14 + rnd(i + 90) * 40; const pat = g.createRadialGradient(x, y, 0, x, y, r); pat.addColorStop(0, 'rgba(117,150,125,.35)'); pat.addColorStop(1, 'rgba(117,150,125,0)'); g.fillStyle = pat; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * S / 4, 0); g.lineTo(i * S / 4, S); g.stroke(); g.beginPath(); g.moveTo(0, i * S / 4); g.lineTo(S, i * S / 4); g.stroke(); }
    g.strokeStyle = 'rgba(255,220,160,.08)'; g.lineWidth = 1;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * S / 4 + 2, 0); g.lineTo(i * S / 4 + 2, S); g.stroke(); g.beginPath(); g.moveTo(0, i * S / 4 + 2); g.lineTo(S, i * S / 4 + 2); g.stroke(); }
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      const x = Math.min(S - 10, Math.max(10, i * S / 4)), y = Math.min(S - 10, Math.max(10, j * S / 4));
      for (const [ox, oy] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { FX.disc(g, x + ox, y + oy, 3); g.fillStyle = FX.fade(g, x + ox - 3, y + oy - 3, x + ox + 3, y + oy + 3, BRASS); g.fill(); }
    }
    // big gauge in the middle of the back plate
    FX.disc(g, S / 2, S / 2, 70); g.fillStyle = 'rgba(0,0,0,.25)'; g.fill();
    g.strokeStyle = 'rgba(199,154,62,.35)'; g.lineWidth = 3; FX.disc(g, S / 2, S / 2, 70); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.beginPath(); g.moveTo(S / 2 + Math.cos(a) * 56, S / 2 + Math.sin(a) * 56); g.lineTo(S / 2 + Math.cos(a) * 66, S / 2 + Math.sin(a) * 66); g.stroke(); }
  }
  function ledge(ctx, l) {
    const [x, y, w, h] = l;
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x + 3, y + 4, w, h);
    ctx.fillStyle = FX.fade(ctx, x, y, x + (w < h ? w : 0), y + (w < h ? 0 : h), ['#a9c7ae', '#75967d', '#3d5544']); ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; if (w > h) ctx.fillRect(x + 2, y + 2, w - 4, 2); else ctx.fillRect(x + 2, y + 2, 2, h - 4);
    ctx.fillStyle = BRASS[1];
    if (w > h) for (let k = x + 8; k < x + w - 4; k += 18) { FX.disc(ctx, k, y + h / 2, 2); ctx.fill(); }
    else for (let k = y + 8; k < y + h - 4; k += 18) { FX.disc(ctx, x + w / 2, k, 2); ctx.fill(); }
  }
  function spikes(ctx, sp) {
    const horizontal = sp[3] <= 14, len = horizontal ? sp[2] : sp[3], n = Math.floor(len / 14);
    for (let i = 0; i < n; i++) {
      const o = i * 14;
      ctx.beginPath();
      if (horizontal) {
        const dir = sp[1] + sp[3] / 2 > S / 2 ? -1 : 1;
        ctx.moveTo(sp[0] + o, sp[1] + (dir < 0 ? sp[3] : 0)); ctx.lineTo(sp[0] + o + 7, sp[1] + sp[3] / 2 + dir * 9); ctx.lineTo(sp[0] + o + 14, sp[1] + (dir < 0 ? sp[3] : 0));
      } else {
        const dir = sp[0] + sp[2] / 2 > S / 2 ? -1 : 1;
        ctx.moveTo(sp[0] + (dir < 0 ? sp[2] : 0), sp[1] + o); ctx.lineTo(sp[0] + sp[2] / 2 + dir * 9, sp[1] + o + 7); ctx.lineTo(sp[0] + (dir < 0 ? sp[2] : 0), sp[1] + o + 14);
      }
      ctx.closePath(); FX.ink(ctx, FX.fade(ctx, sp[0], sp[1], sp[0] + sp[2], sp[1] + sp[3], ['#f1f5f2', '#8d9b90']), 1.2, INK);
    }
    FX.glow(ctx, sp[0] + sp[2] / 2, sp[1] + sp[3] / 2, Math.max(sp[2], sp[3]) * 0.7, 'rgba(255,90,60,.6)', 0.25);
  }
  function frame(ctx) {
    // heavy brass rim with bolts
    ctx.lineWidth = 14; ctx.strokeStyle = FX.fade(ctx, 0, 0, S, S, BRASS); ctx.strokeRect(-3, -3, S + 6, S + 6);
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.strokeRect(-10, -10, S + 20, S + 20); ctx.strokeRect(4, 4, S - 8, S - 8);
    ctx.fillStyle = '#3d2a0c';
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) {
      const d = 20 + i * (S - 40) / 8, pts = [[d, -3], [S + 3, d], [S - d, S + 3], [-3, S - d]];
      FX.disc(ctx, pts[k][0], pts[k][1], 2.6); ctx.fill();
    }
  }
  function goal(ctx, sim, w, t) {
    const pl = sim.players[w];
    if (!pl || (sim.mode === 'elim' && !pl.alive)) return;
    const g = BC.goalRect(w), col = sim.mode === 'solo' ? COL[0] : COL[w];
    const pulse = 0.6 + 0.4 * Math.sin(t * 3.3 + w);
    FX.glow(ctx, g.x + g.w / 2, g.y + g.h / 2, Math.max(g.w, g.h) * 0.9, col, 0.5 * pulse + 0.2);
    ctx.fillStyle = '#120c06'; ctx.fillRect(g.x - 3, g.y - 3, g.w + 6, g.h + 6);
    ctx.fillStyle = FX.fade(ctx, g.x, g.y, g.x + (g.w > g.h ? 0 : g.w), g.y + (g.w > g.h ? g.h : 0), [col, '#ffffff', col]); ctx.globalAlpha = 0.85; ctx.fillRect(g.x, g.y, g.w, g.h); ctx.globalAlpha = 1;
    ctx.strokeStyle = BRASS[1]; ctx.lineWidth = 2; ctx.strokeRect(g.x - 3, g.y - 3, g.w + 6, g.h + 6);
    ctx.save(); ctx.beginPath(); ctx.rect(g.x, g.y, g.w, g.h); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    const run = (t * 60) % 20;
    if (g.w > g.h) for (let x = g.x - 20 + run; x < g.x + g.w; x += 20) ctx.fillRect(x, g.y, 6, g.h);
    else for (let y = g.y - 20 + run; y < g.y + g.h; y += 20) ctx.fillRect(g.x, y, g.w, 6);
    ctx.restore();
  }
  function padSide(a, ang) {
    const dx = a.x + a.w / 2 - S / 2, dy = a.y + a.h / 2 - S / 2;
    const c = Math.cos(ang), s = Math.sin(ang);
    const sx = dx * c - dy * s, sy = dx * s + dy * c;
    return { sx, sy, on: Math.abs(sx) > Math.abs(sy) };
  }
  function pads(ctx, sim, t) {
    for (const a of BC.ARROWS) {
      const s = padSide(a, sim.ang), live = s.on && sim.rotCool <= 0 && !sim.over;
      const on = live && (FX.view.calm || Math.floor(t * 4) % 2 === 0);
      ctx.fillStyle = '#1d2a22'; ctx.fillRect(a.x - 2, a.y - 2, a.w + 4, a.h + 4);
      ctx.fillStyle = !s.on ? '#2b3a2e' : sim.rotCool > 0 ? '#3b4a3c' : on ? PAL.glow : PAL.verd;
      ctx.fillRect(a.x, a.y, a.w, a.h);
      if (live) FX.glow(ctx, a.x + a.w / 2, a.y + a.h / 2, 46, PAL.glow, on ? 0.7 : 0.35);
      if (s.on) {
        ctx.save(); ctx.translate(a.x + a.w / 2, a.y + a.h / 2); ctx.rotate(-sim.ang);
        FX.text(ctx, s.sx > 0 ? '↻' : '↺', -Math.sign(s.sx) * 24, 1, { size: 24, weight: 900, color: live ? '#e8fff8' : '#6d7f71', line: INK, width: 3, font: SERIF });
        ctx.restore();
      }
    }
  }
  function crystal(ctx, sim, t) {
    const cr = sim.crystal;
    if (!cr || cr.respawn > 0 || cr.x === undefined || cr.x < -100) return;
    const r = T.cr + 4;
    FX.glow(ctx, cr.x, cr.y, 46 + Math.sin(t * 5) * 6, PAL.glow, 0.9);
    ctx.save(); ctx.translate(cr.x, cr.y); ctx.rotate(t * 1.6 + cr.x * 0.01);
    const facets = [['#e8fff8', 0, -r, r * 0.7, 0, 0, 0], ['#8fe3d0', r * 0.7, 0, 0, r, 0, 0], ['#4fb8a2', 0, r, -r * 0.7, 0, 0, 0], ['#bff5e8', -r * 0.7, 0, 0, -r, 0, 0]];
    for (const [c, ...p] of facets) { FX.poly(ctx, p); ctx.fillStyle = c; ctx.fill(); }
    FX.poly(ctx, [0, -r, r * 0.7, 0, 0, r, -r * 0.7, 0]); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    if (!FX.view.calm && Math.random() < 0.3) FX.emit({ x: cr.x + (Math.random() - 0.5) * 10, y: cr.y + (Math.random() - 0.5) * 10, life: 0.7, size: 1.8, color: '#e8fff8', kind: 'dot', vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30 });
  }
  function runner(ctx, sim, p, t) {
    if (!p.alive) return;
    const flicker = p.spawnProt > 0 && Math.floor(t * 11) % 2 === 0, col = COL[p.i], R = T.r;
    const low = p.t < T.tickBelow;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-sim.ang);
    ctx.globalAlpha = (p.stun > 0 ? 0.6 : 1) * (flicker ? 0.45 : 1);
    if (p.carrying) FX.glow(ctx, 0, 0, R * 3, PAL.glow, 0.6);
    if (low) FX.glow(ctx, 0, 0, R * 2.6, '#ff5a2b', 0.4 + 0.3 * Math.sin(t * (20 - p.t) ));
    FX.shadow(ctx, 2, R - 1, R * 0.9, 4, 0.4);
    // legs: screen-down is "down" after the counter-rotation
    const run = p.ground ? Math.sin(t * 18 + p.i) * Math.min(1, Math.abs(p.vx || 0) / 120) : 0.6;
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-4, R * 0.6); ctx.lineTo(-5 - run * 5, R + 3); ctx.moveTo(4, R * 0.6); ctx.lineTo(5 + run * 5, R + 3); ctx.stroke();
    // round body with a brass band
    FX.disc(ctx, 0, 0, R); FX.ink(ctx, FX.fade(ctx, -R, -R, R, R, ['#ffffff', col, '#1a1a1a']), 2.5, INK);
    ctx.save(); FX.disc(ctx, 0, 0, R); ctx.clip();
    ctx.fillStyle = FX.fade(ctx, 0, -4, 0, 6, BRASS); ctx.fillRect(-R, -1, R * 2, 7);
    ctx.restore();
    // visor
    ctx.fillStyle = 'rgba(10,20,18,.85)'; FX.box(ctx, -2, -R * 0.62, R * 0.95, R * 0.5, 4); ctx.fill();
    ctx.fillStyle = 'rgba(191,245,232,.7)'; ctx.fillRect(2, -R * 0.55, 4, 2);
    // bomb pack with fuse readout
    FX.box(ctx, -R - 6, -6, 14, 16, 3); FX.ink(ctx, '#2a2a26', 1.5, INK);
    ctx.strokeStyle = '#c62828'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-R - 4, -6); ctx.quadraticCurveTo(-R - 8, -14, -R - 2, -16); ctx.stroke();
    if (low && Math.floor(t * (4 + (T.tickBelow - p.t))) % 2 === 0) { ctx.fillStyle = '#ffeb3b'; FX.disc(ctx, -R - 2, -16, 2.5); ctx.fill(); }
    const tag = Math.max(0, p.t).toFixed(1);
    ctx.font = `700 13px ${SERIF}`; const tw = ctx.measureText(tag).width + 10;
    FX.box(ctx, -tw / 2, -R - 24, tw, 17, 5); FX.ink(ctx, low ? '#5a0e06' : 'rgba(0,3,1,.85)', 1.5, low ? '#ff7a2b' : BRASS[1]);
    FX.text(ctx, tag, 0, -R - 15, { size: 13, weight: 700, color: low ? '#ffd0a0' : '#bff5e8', font: SERIF });
    FX.text(ctx, String(p.i + 1), R + 4, -R + 2, { size: 11, weight: 900, color: col, line: INK, width: 3 });
    if (p.carrying) { ctx.fillStyle = '#bff5e8'; FX.poly(ctx, [0, -R - 34, 5, -R - 29, 0, -R - 24, -5, -R - 29]); ctx.fill(); }
    if (p.stun > 0) for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; FX.text(ctx, '✦', Math.cos(a) * (R + 9), Math.sin(a) * 5 - R - 4, { size: 11, color: PAL.warn }); }
    ctx.restore();
  }

  function chamber(ctx, sim, t, ox, oy) {
    const v = FX.view;
    ctx.save();
    ctx.translate(W / 2 + ox, H / 2 + oy); ctx.rotate(sim.ang); ctx.translate(-S / 2, -S / 2);
    FX.shadow(ctx, S / 2 + 14, S / 2 + 18, S * 0.62, S * 0.62, 0.5);
    const plate = FX.layer('plate', S, S, g => paintPlate(g));
    ctx.drawImage(plate, 0, 0, S, S);
    if (sim.layout) { for (const l of sim.layout.ledges) ledge(ctx, l); for (const sp of sim.layout.spikes) spikes(ctx, sp); }
    frame(ctx);
    for (let w = 0; w < 4; w++) goal(ctx, sim, w, t);
    pads(ctx, sim, t);
    crystal(ctx, sim, t);
    for (const p of sim.players) runner(ctx, sim, p, t);
    fx.draw(ctx);
    ctx.restore();
    if (fx.flash > 0) { ctx.fillStyle = `rgba(255,220,170,${fx.flash * 0.35})`; ctx.fillRect(v.x, v.y, v.w, v.h); }
  }

  /* ---------- frame ---------- */
  BC.render = function (ctx, sim, now, opts) {
    const v = FX.begin(ctx, W, H), t = v.t;
    hall(ctx, v, t);
    const sh = v.calm ? 0 : fx.shake;
    chamber(ctx, sim, t, sh ? U.rand(-sh, sh) : 0, sh ? U.rand(-sh, sh) : 0);
    FX.vignette(ctx, 0.55);
    drawHUD(ctx, sim, t, opts || {});
  };

  /* Title backdrop: an empty chamber turning slowly behind the menu. */
  const idle = { ang: 0, angT: 0, rotCool: 1, over: true, mode: 'solo', players: [], layout: { ledges: [[100, S - 95, 110, 14], [S - 210, S - 95, 110, 14], [S / 2 - 55, S / 2 - 7, 110, 14]], spikes: [] }, crystal: { x: S / 2, y: S / 2 - 60, respawn: 0 } };
  BC.renderIdle = function (ctx) {
    const v = FX.begin(ctx, W, H), t = v.t;
    if (!v.calm) idle.ang = t * 0.12;
    idle.crystal.y = S / 2 - 60 + Math.sin(t * 1.5) * 8;
    hall(ctx, v, t);
    chamber(ctx, idle, t, 0, 0);
    FX.vignette(ctx, 0.6);
  };

  function plate(ctx, x, y, w, h, edge) {
    FX.box(ctx, x, y, w, h, 8); FX.ink(ctx, FX.fade(ctx, 0, y, 0, y + h, ['rgba(49,28,4,.92)', 'rgba(0,3,1,.92)']), 2, edge || BRASS[1]);
  }
  function drawHUD(ctx, sim, t, opts) {
    const v = FX.view, left = Math.max(v.x + 14, -150), right = Math.min(v.x + v.w - 14, W + 150), top = Math.max(v.y + 14, 8);
    sim.players.forEach((p, i) => {
      const y = top + i * 66, w = 200, x = left;
      plate(ctx, x, y, w, 58, COL[i]);
      ctx.fillStyle = COL[i]; FX.box(ctx, x + 6, y + 6, 8, 46, 3); ctx.fill();
      const tag = sim.mode === 'solo' ? 'You' : `P${i + 1}${p.human ? '' : ' · bot'}`;
      FX.text(ctx, tag + (p.carrying ? '  ◆' : ''), x + 22, y + 18, { size: 16, align: 'left', weight: 700, color: PAL.verd2, font: SERIF });
      if (p.alive) {
        const frac = p.t0 ? U.clamp(p.t / p.t0, 0, 1) : 1, low = p.t < T.tickBelow;
        FX.bar(ctx, x + 22, y + 32, 120, 12, frac, low ? ['#ffb07a', '#d84315'] : ['#bff5e8', '#3fa7a0']);
        FX.text(ctx, `${Math.max(0, p.t).toFixed(1)}s`, x + w - 10, y + 38, { size: 15, align: 'right', weight: 700, color: low ? '#ffb07a' : '#e8f2ec', font: SERIF });
        if (sim.mode === 'ffa') FX.text(ctx, `deaths ${p.deaths}`, x + w - 10, y + 18, { size: 12, align: 'right', color: PAL.verd, font: SERIF });
      } else FX.text(ctx, 'blown up', x + 22, y + 40, { size: 15, align: 'left', color: '#ff7a2b', weight: 700, font: SERIF });
    });
    const label = { solo: 'Solo Survivor', elim: 'Eliminator', ffa: 'Free-For-All' }[sim.mode] || '';
    let sub = '';
    if (sim.mode === 'solo' && sim.stage) sub = `${sim.stage.name} — par ${sim.stage.par}s`;
    if (sim.mode === 'elim') sub = `round ${sim.round} · first to ${sim.roundsToWin}`;
    if (sim.mode === 'ffa') sub = `${Math.max(0, sim.clock).toFixed(0)}s left`;
    plate(ctx, right - 230, top, 230, 58);
    FX.text(ctx, label, right - 14, top + 22, { size: 19, align: 'right', weight: 700, color: PAL.verd2, font: SERIF });
    FX.text(ctx, sub, right - 14, top + 44, { size: 14, align: 'right', color: PAL.verd, font: SERIF, fit: 200 });
    if (sim.mode === 'elim' && sim.scores) sim.players.forEach((p, i) => { for (let k = 0; k < sim.roundsToWin; k++) { FX.disc(ctx, right - 220 + i * 50 + k * 12, top + 70, 4.5); FX.ink(ctx, k < (sim.scores[i] || 0) ? COL[i] : 'rgba(255,255,255,.1)', 1, INK); } });
    const bottom = Math.min(v.y + v.h - 16, H + 100);
    const rot = sim.rotCool > 0 ? `chamber locked ${sim.rotCool.toFixed(1)}s` : 'touch a glowing pad to turn the chamber';
    if (!sim.over) FX.text(ctx, rot, W / 2, bottom - 4, { size: 14, color: sim.rotCool > 0 ? '#6d7f71' : PAL.glow, font: SERIF, line: INK, width: 3 });
    FX.text(ctx, 'Esc: pause', right, bottom - 4, { size: 13, align: 'right', color: 'rgba(117,150,125,.7)', font: SERIF });
  }
})(window.BC);
