(() => {
  const { palette, physics: P, clamp, wrap } = Sky;
  const { path } = Sky.render;
  const mono = 'ui-monospace, monospace';
  const sans = 'system-ui, sans-serif';
  const formatTime = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  const controls = 'W / S  THROTTLE     ↑ / ↓  PITCH     A / D  BANK     C  VIEW     M  AUDIO';

  function text(ctx, value, x, y, size, color = palette.paper, style = `700 ${size}px ${mono}`, align = 'left') {
    ctx.font = style; ctx.fillStyle = color; ctx.textAlign = align;
    ctx.fillText(value, x, y); ctx.textAlign = 'left';
  }
  function rule(ctx, x, y, x2, y2, color, weight = 1) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.stroke();
  }
  function panel(ctx, x, y, w, h, edge = '#f5db9f63') {
    path(ctx, [[x + 9, y], [x + w, y], [x + w, y + h - 9], [x + w - 9, y + h], [x, y + h], [x, y + 9]]);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#142d31ed'); g.addColorStop(1, '#14282bdc');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke();
  }
  function metric(ctx, x, y, name, value, unit, color = palette.paper) {
    text(ctx, name, x, y, 11, '#aac3b6');
    text(ctx, value, x, y + 27, 25, color);
    const w = ctx.measureText(value).width;
    if (unit) text(ctx, unit, x + w + 5, y + 26, 10, '#aac3b6');
  }
  function gateCue(ctx, p, world, cam, w, h) {
    const ring = Sky.flight.target(p, world);
    const point = cam.project([ring.x, ring.y, ring.z]);
    const color = palette.ice;
    const upper = Math.max(94, p.view === 'cockpit' ? 87 : 90);
    const lower = h * (p.view === 'cockpit' ? .67 : .8);
    const onScreen = point && point[0] > 275 && point[0] < w - 255 && point[1] > upper && point[1] < lower;
    if (onScreen) {
      const scale = cam.focal / point[2];
      const y = clamp(point[1] - ring.radius * scale - 24, upper, lower);
      const x = point[0];
      const label = p.ring < world.rings.length ? `GATE ${String(p.ring + 1).padStart(2, '0')}  /  ${ring.name.toUpperCase()}` : 'JUNIPER  /  RECOVERY';
      ctx.font = `700 11px ${mono}`;
      const width = ctx.measureText(label).width + 20;
      panel(ctx, x - width / 2, y - 13, width, 19, '#b1f4d876');
      text(ctx, label, x, y + 1, 11, color, undefined, 'center');
      const pulse = Math.sin(p.elapsed * 6) * 2;
      rule(ctx, x - 6, y + 12 + pulse, x, y + 18 + pulse, color, 2);
      rule(ctx, x, y + 18 + pulse, x + 6, y + 12 + pulse, color, 2);
    } else {
      const bearing = wrap(Math.atan2(ring.x - p.x, ring.z - p.z) - p.heading);
      const x = clamp(w / 2 + bearing * w * .39, 238, w - 220);
      const label = `${bearing < 0 ? '◀' : '▶'}  ${Math.abs(Math.round(bearing * 180 / Math.PI))}° TO GATE`;
      panel(ctx, x - 66, 83, 132, 23, '#b1f4d876');
      text(ctx, label, x, 99, 11, color, undefined, 'center');
    }
  }
  function paintHUD(ctx, p, world, cam, w, h, muted, mousePilot) {
    const cockpit = p.view === 'cockpit';
    const left = 24;
    panel(ctx, left, 20, 311, 68);
    rule(ctx, left + 13, 21, left + 72, 21, palette.warm, 2.5);
    const degrees = (90 + p.heading * 180 / Math.PI + 360) % 360;
    metric(ctx, left + 15, 41, 'ALT', String(Math.round(p.y)).padStart(3, '0'), 'M');
    metric(ctx, left + 117, 41, 'SPD', String(Math.round(p.speed)).padStart(2, '0'), 'M/S');
    metric(ctx, left + 220, 41, 'HDG', `${String(Math.round(degrees) % 360).padStart(3, '0')}°`);
    rule(ctx, left + 103, 32, left + 103, 76, '#9dc1b53d');
    rule(ctx, left + 206, 32, left + 206, 76, '#9dc1b53d');

    const right = w - 302;
    panel(ctx, right, 20, 278, 68);
    rule(ctx, w - 84, 21, w - 25, 21, palette.ice, 2.5);
    metric(ctx, right + 15, 41, 'RING', `${p.ring}/${world.rings.length}`, '', palette.ice);
    metric(ctx, right + 97, 41, 'SCORE', String(p.score).padStart(4, '0'), '');
    metric(ctx, right + 190, 41, 'TIME', formatTime(p.elapsed), '');
    for (let i = 0; i < world.rings.length; i++) {
      ctx.fillStyle = i < p.ring ? palette.ice : i === p.ring ? palette.warm : '#6a878082';
      ctx.fillRect(right + 15 + i * 9, 76, 6, 2);
    }
    rule(ctx, right + 190, 77, right + 247, 77, '#6a878082', 2);
    rule(ctx, right + 190, 77, right + 190 + 57 * clamp(p.remaining / P.time, 0, 1), 77,
      p.remaining < 20 ? '#ff8764' : palette.warm, 2);
    if (p.grounded || cockpit) {
      text(ctx, 'S K Y W A R D   /   C A N Y O N', w / 2, 32, 12, '#ffedcc', undefined, 'center');
      text(ctx, 'S A L T W A T E R    T R A V E R S E', w / 2, 49, 9, '#f2dbbe', undefined, 'center');
    }
    if (p.status === 'flying') gateCue(ctx, p, world, cam, w, h);
    if (mousePilot) {
      ctx.beginPath(); ctx.arc(w / 2, h * .48, 24, 0, Math.PI * 2);
      ctx.strokeStyle = '#e5ffe47d'; ctx.lineWidth = 1; ctx.stroke();
      rule(ctx, w / 2 - 6, h * .48, w / 2 + 6, h * .48, palette.ice);
    }

    const base = h - (cockpit ? 56 : 68);
    const run = p.ring === world.rings.length;
    if (!cockpit) {
      const phase = p.grounded ? '01 / DEPARTURE' : run ? '03 / RECOVERY' : '02 / CANYON RUN';
      panel(ctx, 24, base, 246, 46);
      text(ctx, `PWR ${String(Math.round(p.throttle * 100)).padStart(3, '0')}%`, 38, base + 17, 12, palette.warm);
      text(ctx, phase, 140, base + 17, 10, '#c2d7c4');
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = i < Math.round(p.throttle * 18) ? (i < 13 ? '#f9be72' : '#e58752') : '#586359';
        ctx.fillRect(38 + i * 12, base + 26, 8, 7);
      }
    }
    if (cockpit) {
      const mode = `C VIEW / M ${muted ? 'MUTED' : 'LIVE'}`;
      panel(ctx, w - 146, h - 36, 126, 21);
      text(ctx, mode, w - 83, h - 22, 10, palette.ice, undefined, 'center');
    } else {
      panel(ctx, w - 207, base, 183, 46);
      text(ctx, 'CHASE CAMERA', w - 193, base + 17, 12, palette.ice);
      text(ctx, `C  SWITCH  /  M  ${muted ? 'MUTED' : 'LIVE'}`, w - 193, base + 33, 10, '#c2d7c4');
    }
    let callout = '';
    if (p.grounded) callout = p.speed >= P.rotation ? 'ROTATE  /  ↑ LIFT OFF' : 'RUNWAY 09  /  ROTATE AT 36';
    else if (run) callout = 'RECOVERY  /  30–49 M/S  ·  BELOW 24 M  ·  WINGS LEVEL';
    else if (p.flash > 0) callout = 'GATE CLEARED  /  +4 SEC';
    if (callout && p.status === 'flying') {
      const y = p.view === 'cockpit' ? h * .692 : h - 67;
      ctx.font = `700 12px ${mono}`;
      const width = ctx.measureText(callout).width + 36;
      panel(ctx, (w - width) / 2, y - 15, width, 24);
      text(ctx, callout, w / 2, y + 1, 12, p.flash > 0 ? palette.ice : palette.warm, undefined, 'center');
    }
    if (p.view === 'chase') text(ctx, controls, w / 2, h - 22, 10, '#fcf2d8', undefined, 'center');
  }

  function paintScreen(ctx, p, mode, w, h) {
    const title = mode === 'title';
    const success = mode === 'complete';
    // Keep the completed flight record beside the approach, below the top telemetry.
    const x = title ? w * .055 : success ? 24 : w * .5 - 253;
    const y = title ? h * .126 : success ? 106 : h * .265;
    const width = title ? 446 : success ? 436 : 506, height = title ? 323 : 207;
    panel(ctx, x, y, width, height, '#f5c985a1');
    rule(ctx, x + 19, y + 1, x + 117, y + 1, success ? palette.ice : palette.warm, 3);
    const left = x + 26;
    if (title) {
      text(ctx, 'FIELD GUIDE  /  01     COASTAL AIR RALLY', left, y + 31, 12, palette.ice);
      text(ctx, 'SKYWARD', left - 2, y + 91, 58, '#fff0d4', `900 58px ${sans}`);
      text(ctx, 'CANYON', left - 2, y + 147, 58, '#ffce87', `900 58px ${sans}`);
      text(ctx, 'R I N G   F L I G H T', left, y + 173, 14, '#a1d9c7');
      text(ctx, 'Eight gates from Saltwater to Juniper Strip.', left, y + 201, 14, '#e9dcc3', `500 14px ${sans}`);
      text(ctx, 'W / S  throttle   •   ↑ / ↓  pitch   •   A / D  bank', left, y + 226, 12);
      text(ctx, 'Hold left mouse to steer   •   C  view   •   M  sound', left, y + 248, 11, '#b8cebd');
      ctx.fillStyle = palette.warm; ctx.fillRect(left, y + 266, 302, 34);
      text(ctx, 'Click or press Enter to fly  →', left + 15, y + 288, 14, palette.ink);
    } else {
      text(ctx, success ? 'JUNIPER STRIP  /  FLIGHT RECORD' : 'SKYWARD CONTROL  /  FLIGHT RECORD', left, y + 30, 12, success ? palette.ice : palette.warm);
      text(ctx, success ? 'SORTIE COMPLETE' : 'FLIGHT ENDED', left - 1, y + 76, 39, palette.paper, `900 39px ${sans}`);
      text(ctx, p.reason, left, y + 100, 13, '#e9dcc3', `500 13px ${sans}`);
      metric(ctx, left, y + 125, 'FINAL SCORE', String(p.score), '', palette.ice);
      metric(ctx, left + 135, y + 125, 'RINGS', `${p.ring}/${Sky.course.checkpoints.length}`, '');
      metric(ctx, left + 241, y + 125, 'TIME', formatTime(p.elapsed), '');
      if (success) metric(ctx, left + 350, y + 125, 'GRADE', p.grade, '', palette.warm);
      text(ctx, 'Press R or click to fly again  →', left, y + 183, 13, palette.warm);
    }
  }
  Sky.hud = { paintHUD, paintScreen };
})();
