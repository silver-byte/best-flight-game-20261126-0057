(() => {
  const { clamp, mix } = Sky;
  const day = {
    sky: ['#247390', '#5c9fad', '#a9c8bf', '#f8d9a5'], sun: '#fff5be', halo: '#ffe29a',
    fog: [208, 181, 157], rockLight: [1.09, 1.005, .94], ambient: [13, 9, 5],
    cloud: ['#fff4d7', '#f9dab0', '#989fa8'], water: [37, 118, 125], gleam: '#ffebaf', shadow: '#243c44',
    light: [-.52, .76, .38], dust: '#f8d2a4', sunHeight: .22,
  };
  const dusk = {
    sky: ['#262a54', '#65406d', '#bc6f87', '#ffbb83'], sun: '#fff1c0', halo: '#ff9b6e',
    fog: [180, 112, 126], rockLight: [.96, .66, .81], ambient: [10, 3, 19],
    cloud: ['#fac09e', '#da8491', '#5a456e'], water: [54, 66, 106], gleam: '#ffc494', shadow: '#211c3d',
    light: [.73, .36, .58], dust: '#f3a583', sunHeight: .11,
  };
  function lighting(timeOfDay) { return timeOfDay === 'dusk' ? dusk : day; }
  function terrainTint(rgb, light, fog, tone) {
    return `rgb(${rgb.map((v, i) => Math.round(mix(clamp(v * tone.rockLight[i] + tone.ambient[i] + light, 0, 255), tone.fog[i], fog))).join(',')})`;
  }

  // Large billows and wisps are projected from fixed altitudes instead of stuck to the lens.
  const cloudFleet = [
    [-760, 225, 1040, 440, 31], [-321, 260, 1520, 470, 43], [404, 219, 1475, 380, 23],
    [820, 335, 2380, 670, 63], [-1120, 380, 2580, 620, 57], [380, 492, 2910, 870, 62],
    [-500, 220, 3200, 420, 21], [32, 487, 2015, 530, 55], [1140, 418, 1580, 590, 27],
    [-880, 405, 3880, 730, 57], [154, 203, 4400, 690, 29], [500, 125, 4200, 560, 15],
    [-435, 260, 4165, 610, 40], [540, 570, 4730, 770, 66], [-450, 365, 5630, 800, 44],
    [-530, 230, 1070, 380, 47], [430, 240, 1120, 380, 47], [165, 278, 1950, 570, 44],
  ];
  function cloudSilhouette(ctx, x, y, width, depth, tone, seed) {
    const g = ctx.createLinearGradient(0, y - depth, 0, y + depth * .57);
    g.addColorStop(0, tone.cloud[0] + 'e8'); g.addColorStop(.53, tone.cloud[1] + 'c9');
    g.addColorStop(1, tone.cloud[2] + '38');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - width * .59, y + depth * .17);
    ctx.bezierCurveTo(x - width * .45, y - depth * .03, x - width * .41, y - depth * .55, x - width * .29, y - depth * .47);
    ctx.bezierCurveTo(x - width * .21, y - depth * (1.16 + seed), x - width * .05, y - depth * 1.08, x + width * .02, y - depth * .51);
    ctx.bezierCurveTo(x + width * .13, y - depth * .83, x + width * .19, y - depth * .39, x + width * .32, y - depth * .31);
    ctx.bezierCurveTo(x + width * .46, y - depth * .30, x + width * .53, y + depth * .05, x + width * .62, y + depth * .21);
    ctx.bezierCurveTo(x + width * .28, y + depth * .56, x - width * .35, y + depth * .61, x - width * .59, y + depth * .17);
    ctx.fill();
    const streak = ctx.createLinearGradient(x - width * .55, y, x + width * .52, y);
    streak.addColorStop(0, tone.cloud[0] + '00'); streak.addColorStop(.46, tone.cloud[0] + '72'); streak.addColorStop(1, tone.cloud[0] + '00');
    ctx.fillStyle = streak;
    ctx.beginPath(); ctx.ellipse(x - width * .09, y + depth * .27, width * .55, depth * .13, -.027, 0, Math.PI * 2); ctx.fill();
  }
  function paintSky(ctx, cam, tone, elapsed) {
    const { width: w, height: h, horizon } = cam;
    const g = ctx.createLinearGradient(0, 0, 0, Math.max(h * .33, horizon + h * .14));
    tone.sky.forEach((color, i) => g.addColorStop([0, .42, .75, 1][i], color));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const sx = w * .76 - cam.yaw * w * .20, sy = Math.max(h * .088, horizon - h * tone.sunHeight);
    const halo = ctx.createRadialGradient(sx, sy, 1, sx, sy, h * .43);
    halo.addColorStop(0, tone.halo + 'a2'); halo.addColorStop(.31, tone.halo + '4d'); halo.addColorStop(1, tone.halo + '00');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = tone.sun; ctx.beginPath(); ctx.arc(sx, sy, h * .033, 0, Math.PI * 2); ctx.fill();
    for (const [i, [x, y, z, width, depth]] of cloudFleet.entries()) {
      const v = cam.project([x + elapsed * 1.5, y, z]);
      if (!v || v[2] < 240) continue;
      const s = cam.focal / v[2], span = s * width;
      if (v[0] + span < 0 || v[0] - span > w || v[1] + s * depth < 0) continue;
      cloudSilhouette(ctx, v[0], v[1], span, Math.max(3, depth * s), tone, (i % 4) * .07);
    }
  }

  function cloudShade(x, z, elapsed) {
    const drift = elapsed * 2.6;
    const band = Math.sin((z + x * .71 - drift) * .018) * .64 + Math.sin((z - x * .42 + drift) * .007) * .36;
    return -28 * clamp((band - .12) * 1.55, 0, 1);
  }

  // These low sheets are depth sorted with the terrain, so the foreground can occlude them.
  function paintDustSheet(ctx, cam, terrain, z, tone, duskShot) {
    const s = terrain.section(z), p = cam.project([s.r + 17, 12, z]);
    if (!p || p[2] < (duskShot ? 55 : 165)) return;
    const k = cam.focal / p[2], w = Math.min(cam.width * .74, (s.right - s.left) * k * .94);
    const h = clamp(k * (duskShot ? 11 : 7), 3, 25);
    if (p[0] + w < 0 || p[0] - w > cam.width) return;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, tone.dust + (duskShot ? '6d' : '37')); g.addColorStop(.53, tone.dust + (duskShot ? '39' : '20'));
    g.addColorStop(1, tone.dust + '00');
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(cam.roll - .018); ctx.scale(w, h);
    ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }

  Sky.atmosphere = { lighting, terrainTint, paintSky, cloudShade, paintDustSheet };
})();
