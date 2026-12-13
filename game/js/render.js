/* Ticking Crystal Arena — render.js
 * Canvas renderer + particle effects. DOM-free except the canvas context
 * passed in. Reads BC.sim state; never mutates it.
 */
window.BC = window.BC || {};
(function (BC) {
  'use strict';
  const U = BC.U, T = BC.T, S = BC.S, W = BC.W, H = BC.H, PI2 = Math.PI / 2;
  const PAL = BC.PAL, COL = BC.COLORS;

  /* ---------- particles / screen shake ---------- */
  const fx = BC.fx = { parts: [], shake: 0, flash: 0 };
  fx.reset = function () { fx.parts.length = 0; fx.shake = 0; fx.flash = 0; };
  fx.add = function (type, x, y, c) {
    const n = type === 'boom' ? 30 : type === 'goal' ? 34 : type === 'rotate' ? 12 : 10;
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, U.TAU), sp = U.rand(50, type === 'boom' ? 360 : 230);
      fx.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (type === 'goal' ? 70 : 0),
        t: 0, life: U.rand(0.35, type === 'boom' ? 1.0 : 0.65),
        c: c || PAL.verd2, size: U.rand(2, type === 'boom' ? 7 : 4.5),
        grav: type === 'boom' ? 520 : 220,
        spark: type === 'boom' || type === 'goal'
      });
    }
  };
  fx.update = function (dt) {
    fx.shake = Math.max(0, fx.shake - dt * 40);
    fx.flash = Math.max(0, fx.flash - dt * 3);
    for (const p of fx.parts) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt;
      p.vx *= 0.985;
    }
    fx.parts = fx.parts.filter(p => p.t < p.life);
  };
  fx.draw = function (ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of fx.parts) {
      const k = 1 - p.t / p.life;
      ctx.globalAlpha = k;
      ctx.fillStyle = p.c;
      if (p.spark) {
        // stretched spark along velocity
        const sp = Math.hypot(p.vx, p.vy) || 1;
        const ux = p.vx / sp, uy = p.vy / sp, len = p.size * (1 + sp * 0.04);
        ctx.strokeStyle = p.c; ctx.lineWidth = Math.max(1, p.size * 0.5); ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x - ux * len, p.y - uy * len);
        ctx.lineTo(p.x + ux * len * 0.3, p.y + uy * len * 0.3);
        ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * k + 0.5, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  /* ---------- chamber-space helpers ---------- */
  function padSide(a, ang) {
    const dx = a.x + a.w / 2 - S / 2, dy = a.y + a.h / 2 - S / 2;
    const c = Math.cos(ang), s = Math.sin(ang);
    const sx = dx * c - dy * s, sy = dx * s + dy * c;
    return { sx, sy, on: Math.abs(sx) > Math.abs(sy) };
  }

  function metalGradient(ctx, x, y, w, h, c0, c1) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, c0); g.addColorStop(0.5, c1); g.addColorStop(1, c0);
    return g;
  }

  function drawChamber(ctx, sim, now) {
    const ang = sim.ang;
    // metal backplate — vertical brushed gradient + plate seams
    const gr = ctx.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, '#2a1a08'); gr.addColorStop(0.45, PAL.rust); gr.addColorStop(1, '#170d03');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, S, S);
    // brushed streaks
    ctx.strokeStyle = 'rgba(255,220,160,0.03)'; ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const yy = (i * 67) % S;
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(S, yy + ((i * 31) % 17 - 8)); ctx.stroke();
    }
    // plate seams
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * S / 4, 0); ctx.lineTo(i * S / 4, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * S / 4); ctx.lineTo(S, i * S / 4); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,200,140,0.06)'; ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * S / 4 + 2, 0); ctx.lineTo(i * S / 4 + 2, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * S / 4 + 2); ctx.lineTo(S, i * S / 4 + 2); ctx.stroke();
    }
    // rivets
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      const rx = i * S / 4 + 7, ry = j * S / 4 + 7;
      const rg = ctx.createRadialGradient(rx - 1, ry - 1, 0, rx, ry, 4);
      rg.addColorStop(0, 'rgba(220,200,170,0.5)'); rg.addColorStop(1, 'rgba(60,40,20,0.4)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(rx, ry, 3, 0, 7); ctx.fill();
    }
    // dark inner edge frame
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, S - 10, S - 10);

    // ledges — steel platforms with top highlight and bolts
    for (const l of sim.layout.ledges) {
      const lg = metalGradient(ctx, l[0], l[1], l[2], l[3], '#6a5638', '#3a2c18');
      ctx.fillStyle = lg; ctx.fillRect(l[0], l[1], l[2], l[3]);
      ctx.fillStyle = 'rgba(255,230,180,0.25)'; ctx.fillRect(l[0], l[1], l[2], 3);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(l[0], l[1] + l[3] - 5, l[2], 5);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      for (let bx = l[0] + 10; bx < l[0] + l[2] - 4; bx += 26)
        ctx.fillRect(bx, l[1] + 4, 3, 3);
    }
    // spikes — mounted strips of steel teeth pointing to chamber center
    for (const sp of sim.layout.spikes) {
      const horizontal = sp[3] <= 14;
      const len = horizontal ? sp[2] : sp[3];
      // base rail
      ctx.fillStyle = '#4a3a24';
      ctx.fillRect(sp[0], sp[1], sp[2], sp[3]);
      const n = Math.floor(len / 14);
      for (let i = 0; i < n; i++) {
        const o = i * 14;
        ctx.fillStyle = '#c8d6c9';
        ctx.beginPath();
        if (horizontal) {
          const dir = sp[1] + sp[3] / 2 > S / 2 ? -1 : 1; // point toward chamber center
          const tipY = sp[1] + sp[3] / 2 + dir * 9;
          ctx.moveTo(sp[0] + o, sp[1] + (dir < 0 ? sp[3] : 0));
          ctx.lineTo(sp[0] + o + 7, tipY);
          ctx.lineTo(sp[0] + o + 14, sp[1] + (dir < 0 ? sp[3] : 0));
        } else {
          const dir = sp[0] + sp[2] / 2 > S / 2 ? -1 : 1;
          const tipX = sp[0] + sp[2] / 2 + dir * 9;
          ctx.moveTo(sp[0] + (dir < 0 ? sp[2] : 0), sp[1] + o);
          ctx.lineTo(tipX, sp[1] + o + 7);
          ctx.lineTo(sp[0] + (dir < 0 ? sp[2] : 0), sp[1] + o + 14);
        }
        ctx.fill();
        // glint
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        if (horizontal) ctx.fillRect(sp[0] + o + 6, sp[1] + 2, 1.5, 2);
        else ctx.fillRect(sp[0] + 2, sp[1] + o + 6, 2, 1.5);
        ctx.fillStyle = '#c8d6c9';
      }
    }

    // walls — heavy frame with inner light channel
    ctx.lineWidth = 10; ctx.strokeStyle = '#1c1408';
    ctx.strokeRect(3, 3, S - 6, S - 6);
    ctx.lineWidth = 6; ctx.strokeStyle = PAL.verd;
    ctx.strokeRect(6, 6, S - 12, S - 12);
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(140,220,200,0.5)';
    ctx.strokeRect(10, 10, S - 20, S - 20);
    // corner bolts
    for (const [bx, by] of [[10, 10], [S - 10, 10], [10, S - 10], [S - 10, S - 10]]) {
      const bg = ctx.createRadialGradient(bx - 1, by - 1, 0, bx, by, 4);
      bg.addColorStop(0, 'rgba(220,240,230,0.8)'); bg.addColorStop(1, 'rgba(40,60,50,0.8)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(bx, by, 4, 0, 7); ctx.fill();
    }

    // goals — glowing portals with animated energy core
    sim.layout.goals.forEach((w, gi) => {
      const pl = sim.players[w];
      if (!pl || (sim.mode === 'elim' && !pl.alive)) return;
      const g = BC.goalRect(w);
      const col = sim.mode === 'solo' ? COL[0] : COL[w];
      const pulse = 0.6 + 0.4 * Math.sin(now / 300 + w);
      ctx.save();
      ctx.shadowColor = col; ctx.shadowBlur = 18 * pulse;
      ctx.fillStyle = col; ctx.globalAlpha = 0.9;
      ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.globalAlpha = 1;
      // inner energy slit
      const horiz = g.w > g.h;
      const grad = horiz
        ? ctx.createLinearGradient(g.x, 0, g.x + g.w, 0)
        : ctx.createLinearGradient(0, g.y, 0, g.y + g.h);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.85)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      if (horiz) ctx.fillRect(g.x + 6, g.y + g.h / 2 - 3, g.w - 12, 6);
      else ctx.fillRect(g.x + g.w / 2 - 3, g.y + 6, 6, g.h - 12);
      // floating motes
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 3; i++) {
        const mt = (now / 700 + i * 0.37 + w * 0.11) % 1;
        const mx = horiz ? g.x + g.w * mt : g.x + g.w / 2 + Math.sin(now / 300 + i) * 8;
        const my = horiz ? g.y + g.h / 2 + Math.sin(now / 300 + i * 2) * 8 : g.y + g.h * mt;
        ctx.globalAlpha = Math.sin(mt * Math.PI) * 0.8;
        ctx.beginPath(); ctx.arc(mx, my, 2, 0, 7); ctx.fill();
      }
      ctx.restore();
    });

    // arrow pads — hazard-striped plates with live glow + chevron
    const fl = Math.floor(now / 250) % 2;
    for (const a of BC.ARROWS) {
      const s = padSide(a, ang);
      const live = s.on && sim.rotCool <= 0 && !sim.over;
      ctx.save();
      ctx.fillStyle = '#241a0c';
      ctx.fillRect(a.x - 2, a.y - 2, a.w + 4, a.h + 4);
      if (live) {
        ctx.shadowColor = fl ? PAL.verd2 : PAL.verd; ctx.shadowBlur = 14;
        ctx.fillStyle = fl ? PAL.verd2 : PAL.verd;
      } else {
        ctx.fillStyle = '#3b4a3c';
      }
      ctx.fillRect(a.x, a.y, a.w, a.h);
      ctx.restore();
      // chevron arrow
      if (s.on) {
        ctx.save();
        ctx.translate(a.x + a.w / 2, a.y + a.h / 2);
        ctx.rotate(-ang);
        ctx.fillStyle = live ? PAL.ink : 'rgba(0,0,0,0.5)';
        ctx.font = 'bold 22px Georgia';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(s.sx > 0 ? '↻' : '↺', -Math.sign(s.sx) * 20, 0);
        ctx.restore();
      }
    }
  }

  function drawCrystal(ctx, sim, now) {
    const cr = sim.crystal;
    if (cr.respawn > 0 || cr.x === undefined || cr.x < -100) return;
    ctx.save();
    ctx.translate(cr.x, cr.y);
    const rot = now / 600 + cr.x * 0.01;
    // glow halo
    const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, T.cr + 16);
    hg.addColorStop(0, 'rgba(143,227,208,0.5)'); hg.addColorStop(1, 'rgba(143,227,208,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, T.cr + 16, 0, 7); ctx.fill();
    ctx.rotate(rot);
    // faceted gem — elongated diamond with inner facet lines
    const r = T.cr + 3;
    ctx.shadowColor = PAL.glow; ctx.shadowBlur = 14 + 6 * Math.sin(now / 200);
    const fg = ctx.createLinearGradient(-r, -r, r, r);
    fg.addColorStop(0, '#e8fffa'); fg.addColorStop(0.5, '#8fe3d0'); fg.addColorStop(1, '#3a9a88');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.3); ctx.lineTo(r * 0.8, 0); ctx.lineTo(0, r * 1.3); ctx.lineTo(-r * 0.8, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.3); ctx.lineTo(0, r * 1.3);
    ctx.moveTo(-r * 0.8, 0); ctx.lineTo(r * 0.8, 0);
    ctx.stroke();
    // sparkle
    const sp = (now / 400) % 1;
    if (sp < 0.3) {
      ctx.globalAlpha = 1 - sp / 0.3;
      ctx.fillStyle = '#fff';
      ctx.fillRect(-1, -r * 1.3 - 8 - sp * 20, 2, 8);
      ctx.fillRect(-4, -r * 1.3 - 5 - sp * 20, 8, 2);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function shadeHex(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return `rgb(${r},${g},${b})`;
  }

  function drawPlayer(ctx, sim, p, now) {
    if (!p.alive) return;
    const flicker = p.spawnProt > 0 && Math.floor(now / 90) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-sim.ang);
    const alpha = (p.stun > 0 ? 0.55 : 1) * (flicker ? 0.4 : 1);
    ctx.globalAlpha = alpha;
    // shadow/base ring
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, T.r * 0.7, T.r * 0.9, T.r * 0.4, 0, 0, 7); ctx.fill();
    // body — shaded sphere in player color
    const col = COL[p.i];
    const bg = ctx.createRadialGradient(-T.r * 0.35, -T.r * 0.4, 2, 0, 0, T.r * 1.15);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.25, col);
    bg.addColorStop(1, shadeHex(col, -60));
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, 0, T.r, 0, 7); ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, T.r, 0, 7); ctx.stroke();
    // rim light
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, T.r - 2, -2.4, -0.8); ctx.stroke();
    // visor toward screen-right (direction of travel)
    const vx = Math.cos(sim.ang), vy = -Math.sin(sim.ang);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath(); ctx.arc(vx * 6, vy * 6, 5.5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(160,230,255,0.8)';
    ctx.beginPath(); ctx.arc(vx * 6 - 1, vy * 6 - 1, 2, 0, 7); ctx.fill();
    // carried crystal indicator
    if (p.carrying) {
      ctx.fillStyle = PAL.glow;
      ctx.beginPath(); ctx.arc(-vx * 8, -vy * 8, 4, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(143,227,208,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(-vx * 8, -vy * 8, 6.5, 0, 7); ctx.stroke();
    }
    // bomb timer tag — dark plate with digits
    const low = p.t < T.tickBelow;
    ctx.fillStyle = low ? 'rgba(80,10,0,0.9)' : 'rgba(0,3,1,0.85)';
    ctx.fillRect(-14, -T.r - 22, 28, 18);
    ctx.strokeStyle = low ? PAL.warn : 'rgba(169,199,174,0.6)'; ctx.lineWidth = 1;
    ctx.strokeRect(-13.5, -T.r - 21.5, 27, 17);
    ctx.fillStyle = low ? PAL.warn : PAL.verd2;
    ctx.font = 'bold 13px Georgia';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const blink = low && Math.floor(now / 200) % 2 === 0;
    ctx.globalAlpha = alpha * (blink ? 0.5 : 1);
    ctx.fillText(Math.max(0, p.t).toFixed(1), 0, -T.r - 12.5);
    ctx.globalAlpha = alpha;
    // stun stars
    if (p.stun > 0) {
      ctx.fillStyle = PAL.warn;
      for (let i = 0; i < 3; i++) {
        const a = now / 200 + i * 2.1;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (T.r + 8), Math.sin(a) * (T.r + 8) - 8, 2.5, 0, 7);
        ctx.fill();
      }
    }
    // player number
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 11px Georgia';
    ctx.fillText(String(p.i + 1), -T.r + 7, -T.r - 4);
    ctx.restore();
  }

  /* ---------- frame ---------- */
  BC.render = function (ctx, sim, now, opts) {
    opts = opts || {};
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 0, W, H);

    // ambient glow behind chamber
    const amb = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 480);
    amb.addColorStop(0, 'rgba(60,40,16,0.35)'); amb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = amb; ctx.fillRect(0, 0, W, H);

    // screen shake (screen space)
    const sh = fx.shake;
    const ox = sh ? U.rand(-sh, sh) : 0, oy = sh ? U.rand(-sh, sh) : 0;

    ctx.save();
    ctx.translate(W / 2 + ox, H / 2 + oy);
    ctx.rotate(sim.ang);
    ctx.translate(-S / 2, -S / 2);

    drawChamber(ctx, sim, now);
    drawCrystal(ctx, sim, now);
    for (const p of sim.players) drawPlayer(ctx, sim, p, now);
    fx.draw(ctx);
    ctx.restore();

    drawHUD(ctx, sim, now, opts);
  };

  function drawHUD(ctx, sim, now, opts) {
    // player plates — left column, color tab + info card
    sim.players.forEach((p, i) => {
      const y = 46 + i * 60;
      ctx.fillStyle = 'rgba(0,3,1,0.72)';
      ctx.fillRect(18, y - 22, 196, 46);
      ctx.strokeStyle = 'rgba(169,199,174,0.3)'; ctx.lineWidth = 1;
      ctx.strokeRect(18.5, y - 21.5, 195, 45);
      ctx.fillStyle = COL[i];
      ctx.fillRect(18, y - 22, 8, 46);
      ctx.fillStyle = PAL.verd2;
      ctx.font = 'bold 18px Georgia';
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      const tag = sim.mode === 'solo' ? 'You'
        : `P${i + 1}${p.human ? '' : ' (bot)'}`;
      ctx.fillText(tag, 36, y - 4);
      const low = p.alive && p.t < T.tickBelow;
      ctx.fillStyle = !p.alive ? '#5a3410' : low ? PAL.warn : PAL.verd;
      ctx.font = 'bold 17px Georgia';
      const extra = sim.mode === 'ffa' ? `   deaths ${p.deaths}` : '';
      const carrying = p.carrying ? '  ◆' : '';
      if (low && Math.floor(now / 200) % 2 === 0) ctx.globalAlpha = 0.55;
      ctx.fillText(p.alive ? `${Math.max(0, p.t).toFixed(1)}s${extra}${carrying}` : 'blown up', 36, y + 17);
      ctx.globalAlpha = 1;
    });

    ctx.textAlign = 'right';
    const label = { solo: 'Solo Survivor', elim: 'Eliminator', ffa: 'Free-For-All' }[sim.mode] || '';
    ctx.fillStyle = PAL.verd; ctx.font = 'bold 17px Georgia';
    ctx.fillText(label, W - 24, 46);
    ctx.fillStyle = 'rgba(169,199,174,0.75)'; ctx.font = '15px Georgia';
    if (sim.mode === 'solo' && sim.stage)
      ctx.fillText(`${sim.stage.name} — par ${sim.stage.par}s`, W - 24, 68);
    if (sim.mode === 'elim')
      ctx.fillText(`round ${sim.round} · first to ${sim.roundsToWin}`, W - 24, 68);
    if (sim.mode === 'ffa')
      ctx.fillText(`${Math.max(0, sim.clock).toFixed(0)}s left`, W - 24, 68);
    ctx.fillStyle = 'rgba(117,150,125,0.55)'; ctx.font = '13px Georgia';
    ctx.fillText('Esc: pause', W - 24, H - 20);
  }
})(window.BC);
