(() => {
  const { clamp, palette, wrap } = Sky;
  const { path } = Sky.render;
  const TAU = Math.PI * 2;
  const arc = (ctx, x, y, r, a = 0, b = TAU) => { ctx.beginPath(); ctx.arc(x, y, r, a, b); };
  const circle = (ctx, x, y, r, color) => { arc(ctx, x, y, r); ctx.fillStyle = color; ctx.fill(); };
  function line(ctx, a, b, color, width = 1) {
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  }
  function type(ctx, text, x, y, size, color = palette.paper) {
    ctx.font = `700 ${size}px ui-monospace, monospace`;
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(text, x, y); ctx.textAlign = 'left';
  }
  function bezel(ctx, x, y, r) {
    circle(ctx, x, y + 3, r + 7, '#060e11');
    const g = ctx.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, '#9a927a'); g.addColorStop(.24, '#404846'); g.addColorStop(1, '#141d21');
    circle(ctx, x, y, r + 4, g); circle(ctx, x, y, r, '#111e22');
    arc(ctx, x, y, r - 1); ctx.lineWidth = 1; ctx.strokeStyle = '#4b6461'; ctx.stroke();
  }
  function dial(ctx, x, y, r, label, val, max, format) {
    bezel(ctx, x, y, r);
    const angle = n => .78 * Math.PI + n * 1.44 * Math.PI;
    const polar = (a, d) => [x + Math.cos(a) * d, y + Math.sin(a) * d];
    arc(ctx, x, y, r - 6, angle(.43), angle(.77)); ctx.strokeStyle = '#5ee5c7'; ctx.lineWidth = 2.7; ctx.stroke();
    for (let i = 0; i <= 20; i++) {
      const a = angle(i / 20);
      line(ctx, polar(a, r - 7), polar(a, r - (i % 5 ? 10 : 14)), i % 5 ? '#858879' : '#fff3cd', i % 5 ? 1 : 1.5);
      if (i % 5 === 0) {
        const [tx, ty] = polar(a, r - 20);
        type(ctx, Math.round(max * i / 20), tx, ty + 2, 7);
      }
    }
    const a = angle(clamp(val / max, 0, 1));
    line(ctx, polar(a, -8), polar(a, r - 11), '#bc6036', 4);
    line(ctx, polar(a, 0), polar(a, r - 11), '#ffca77', 1.8);
    circle(ctx, x, y, 4, '#c7b49a'); circle(ctx, x, y, 2, '#302f2a');
    ctx.fillStyle = '#071619'; ctx.fillRect(x - 17, y + 10, 34, 14);
    type(ctx, format(val), x, y + 20, 10, palette.ice);
    type(ctx, label, x, y + r - 4, 8, '#bcbd9e');
  }
  function attitude(ctx, x, y, r, p) {
    bezel(ctx, x, y, r);
    ctx.save(); arc(ctx, x, y, r - 3); ctx.clip();
    ctx.translate(x, y); ctx.rotate(-p.bank);
    const horizon = p.pitch * r * 2.2;
    const blue = ctx.createLinearGradient(0, -r, 0, horizon);
    blue.addColorStop(0, '#19526b'); blue.addColorStop(1, '#72b6b6');
    ctx.fillStyle = blue; ctx.fillRect(-2 * r, -2 * r, 4 * r, 2 * r + horizon);
    const earth = ctx.createLinearGradient(0, horizon, 0, 2 * r);
    earth.addColorStop(0, '#a65c3e'); earth.addColorStop(1, '#462c22');
    ctx.fillStyle = earth; ctx.fillRect(-2 * r, horizon, 4 * r, 2 * r);
    for (let i = -3; i <= 3; i++) {
      const width = i === 0 ? r * 2 : i % 2 ? 13 : 23;
      line(ctx, [-width, horizon + i * 9], [width, horizon + i * 9], '#fff4d1', i ? .8 : 2);
    }
    ctx.restore();
    line(ctx, [x - 23, y], [x - 9, y], '#ffdb8a', 2.3);
    line(ctx, [x + 9, y], [x + 23, y], '#ffdb8a', 2.3);
    circle(ctx, x, y, 2, '#ffdb8a');
    path(ctx, [[x - 4, y - r + 5], [x + 4, y - r + 5], [x, y - r + 12]]); ctx.fillStyle = '#ffdb8a'; ctx.fill();
  }
  function compass(ctx, x, y, p) {
    const heading = (90 + p.heading * 180 / Math.PI + 360) % 360;
    ctx.save(); ctx.beginPath(); ctx.roundRect(x - 126, y, 252, 29, 4); ctx.clip();
    ctx.fillStyle = '#0a2024'; ctx.fillRect(x - 126, y, 252, 29);
    for (let d = Math.floor((heading - 48) / 5) * 5; d < heading + 48; d += 5) {
      const at = x + (d - heading) * 3.05;
      const key = ((d % 360) + 360) % 360;
      line(ctx, [at, y + 24], [at, y + (d % 15 ? 19 : 14)], '#7fc8bd');
      if (!(d % 15)) type(ctx, ({ 0:'N', 90:'E', 180:'S', 270:'W' })[key] ?? key, at, y + 12, 9, '#c9e9d6');
    }
    ctx.restore();
    path(ctx, [[x - 5, y + 28], [x + 5, y + 28], [x, y + 20]]); ctx.fillStyle = '#ffc876'; ctx.fill();
  }
  function paintCockpit(ctx, p, w, h) {
    const mx = w / 2, top = h * .745, y = top + 63;
    const glass = ctx.createLinearGradient(0, 0, 0, top);
    glass.addColorStop(0, '#88d4cd27'); glass.addColorStop(.64, '#a0e8d000'); glass.addColorStop(1, '#b4ebba22');
    ctx.fillStyle = glass; ctx.fillRect(0, 0, w, top + 55);
    for (const sign of [-1, 1]) {
      const a = [mx + sign * w * .343, -4], b = [mx + sign * w * .449, top + 66];
      line(ctx, a, b, '#101e21', 20); line(ctx, [a[0] - sign * 4, a[1]], [b[0] - sign * 4, b[1]], '#947965', 2);
      line(ctx, [a[0] - sign * 10, a[1]], [b[0] - sign * 10, b[1]], '#ffd5a74d', 1);
      path(ctx, [[a[0] - sign * 44, 0], [a[0] - sign * 20, 0], [b[0] - sign * 55, b[1]], [b[0] - sign * 65, b[1]]]);
      ctx.fillStyle = '#e6f7d615'; ctx.fill();
    }
    const panel = ctx.createLinearGradient(0, top, 0, h);
    panel.addColorStop(0, '#53605a'); panel.addColorStop(.21, '#273534'); panel.addColorStop(1, '#101b21');
    ctx.beginPath(); ctx.moveTo(0, top + 34);
    ctx.quadraticCurveTo(w * .12, top + 12, w * .244, top + 10);
    ctx.lineTo(w * .319, top + 9); ctx.quadraticCurveTo(w * .351, top - 8, w * .381, top - 8);
    ctx.lineTo(w * .619, top - 8); ctx.quadraticCurveTo(w * .649, top - 8, w * .681, top + 9);
    ctx.lineTo(w * .756, top + 10); ctx.quadraticCurveTo(w * .88, top + 12, w, top + 34);
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    ctx.fillStyle = panel; ctx.fill(); ctx.strokeStyle = '#0d1619'; ctx.lineWidth = 9; ctx.stroke();
    ctx.strokeStyle = '#98816a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.save(); ctx.clip();
    const reflection = ctx.createLinearGradient(0, top + 16, 0, top + 53);
    reflection.addColorStop(0, '#f6c08329'); reflection.addColorStop(1, '#eab77400');
    ctx.fillStyle = reflection; ctx.fillRect(0, top + 16, w, 37);
    for (const sign of [-1, 1]) {
      const edge = mx + sign * w * .493;
      for (let i = 0; i < 7; i++) {
        const x = edge - sign * i * 8;
        line(ctx, [x, top + 47], [x - sign * 9, top + 64], '#bdc4a526', 1.4);
      }
    }
    ctx.restore();
    compass(ctx, mx, top - 12, p);
    const r = Math.min(40, h * .083), spread = Math.min(114, w * .102);
    dial(ctx, mx - spread, y, r, 'AIR SPEED', p.speed, 80, Math.round);
    attitude(ctx, mx, y, r + 1, p);
    dial(ctx, mx + spread, y, r, 'ALTITUDE', p.y, 160, Math.round);
    for (const sign of [-1, 1]) {
      const x = mx + sign * Math.min(w * .29, 360);
      const label = sign < 0 ? 'POWER / RPM' : 'RATE / M·S⁻¹';
      ctx.fillStyle = '#111d1e'; ctx.beginPath(); ctx.roundRect(x - 62, y - 21, 124, 48, 5); ctx.fill();
      type(ctx, label, x, y - 6, 10, '#b4bea1');
      type(ctx, sign < 0 ? Math.round(760 + p.throttle * 2100) : `${p.vSpeed >= 0 ? '+' : ''}${p.vSpeed.toFixed(1)}`, x, y + 15, 18, palette.ice);
      for (const d of [-1, 1]) { circle(ctx, x + d * 72, y + 10, 4, '#7e7763'); line(ctx, [x + d * 72 - 2, y + 11], [x + d * 72 + 2, y + 9], '#28312b'); }
    }
  }
  Sky.cockpit = { paintCockpit };
})();
