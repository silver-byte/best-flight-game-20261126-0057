(() => {
  const { clamp, mix, smooth, palette, course } = Sky;
  const TAU = Math.PI * 2;

  function makeCamera(p, view, w, h) {
    const cockpit = view === 'cockpit';
    const yaw = p.heading, sy = Math.sin(yaw), cy = Math.cos(yaw);
    const pitch = cockpit ? p.pitch * .83 : -.075 + p.pitch * .3;
    const roll = p.bank * (cockpit ? .72 : .12);
    const back = cockpit ? 0 : 26;
    const eye = { x: p.x - sy * back, y: p.y + (cockpit ? 1.3 : 7.1), z: p.z - cy * back };
    const sp = Math.sin(pitch), cp = Math.cos(pitch), sr = Math.sin(roll), cr = Math.cos(roll);
    const focal = Math.max(h * 1.25, w * .45);
    const ox = w / 2, oy = h * (cockpit ? .39 : .434);
    function local([x, y, z]) {
      const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z;
      const u = dx * cy - dz * sy, f = dz * cy + dx * sy;
      return [u, dy * cp - f * sp, f * cp + dy * sp];
    }
    function screen([x, y, z]) {
      const u = x * focal / z, v = -y * focal / z;
      return [ox + u * cr - v * sr, oy + u * sr + v * cr, z];
    }
    const project = v => { const c = local(v); return c[2] > 2 ? screen(c) : null; };
    return { local, screen, project, eye, focal, yaw, pitch, roll, horizon: oy + Math.tan(pitch) * focal };
  }

  function clipNear(vertices, near = 2) {
    const out = [];
    let a = vertices.at(-1);
    for (const b of vertices) {
      if ((a[2] >= near) !== (b[2] >= near)) {
        const t = (near - a[2]) / (b[2] - a[2]);
        out.push([mix(a[0], b[0], t), mix(a[1], b[1], t), near]);
      }
      if (b[2] >= near) out.push(b);
      a = b;
    }
    return out;
  }

  function path(ctx, points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
  }

  function face(ctx, cam, vertices, fill, seam = false) {
    const points = clipNear(vertices.map(cam.local)).map(cam.screen);
    if (points.length < 3) return;
    path(ctx, points);
    ctx.fillStyle = fill;
    ctx.fill();
    if (seam) { ctx.strokeStyle = fill; ctx.lineWidth = .75; ctx.stroke(); }
  }

  function shade(base, light, fog) {
    return `rgb(${base.map((x, i) => Math.round(mix(clamp(x + light, 0, 255), palette.fog[i], fog))).join(',')})`;
  }

  function paintSky(ctx, cam, w, h) {
    const horizon = cam.horizon;
    const sky = ctx.createLinearGradient(0, 0, 0, Math.max(h * .55, horizon + 75));
    sky.addColorStop(0, '#315a6c'); sky.addColorStop(.36, '#78989a');
    sky.addColorStop(.7, '#d5b6a3'); sky.addColorStop(1, '#ffd2a1');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const sx = w * .778 - cam.yaw * w * .20, sy = horizon - h * .179;
    const aura = ctx.createRadialGradient(sx, sy, 5, sx, sy, h * .36);
    aura.addColorStop(0, '#ffe9a9ad'); aura.addColorStop(.28, '#ffd39363'); aura.addColorStop(1, '#ffcc9400');
    ctx.fillStyle = aura; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff0bd'; ctx.beginPath(); ctx.arc(sx, sy, h * .043, 0, TAU); ctx.fill();
    for (let i = 0; i < 14; i++) {
      const x = ((i * 251 + cam.yaw * 120) % (w + 420)) - 170;
      const y = horizon - 25 - (i * 37 % 112), len = 90 + (i * 97 % 245);
      const g = ctx.createLinearGradient(x, 0, x + len, 0);
      g.addColorStop(0, '#ffe2c000'); g.addColorStop(.5, i % 3 ? '#ffe3c141' : '#ffe7c36b'); g.addColorStop(1, '#ffe2c000');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + len * .36, y - 3, x + len * .64, y - 15, x + len, y - 4);
      ctx.quadraticCurveTo(x + len * .60, y + 3, x, y + 2); ctx.fill();
    }
  }

  const rock = [[111, 80, 78], [158, 97, 79], [181, 107, 81], [218, 134, 91], [151, 79, 70],
    [196, 104, 81], [226, 159, 109], [179, 103, 84], [143, 84, 77], [129, 75, 77]];
  const banks = [[36, 112, 118], [52, 129, 132], [101, 137, 112], [82, 105, 83], [116, 119, 86], [151, 126, 88], [176, 130, 88]];
  const ledges = [0, 19, 40, 65, 92, 116, 151, 225, 390, 720, 1200];

  function landscapeRow(world, z) {
    const s = world.section(z);
    const sea = 1 - smooth(340, 550, z);
    const strip = [s.left, mix(s.left, s.r - s.width - 36, .54), Math.max(s.left, s.r - s.width - 13),
      Math.max(s.left, s.r - s.width), Math.max(s.left, s.r - s.width * .21), s.r + s.width,
      s.r + s.width + 15, mix(s.r + s.width + 20, s.right, .56), s.right];
    const bankColors = [banks[6], banks[5], banks[2], banks[0], banks[1], banks[2], banks[3], banks[4]];
    const left = ledges.slice(1).reverse().map(d => s.left - d);
    const right = ledges.slice(1).map(d => s.right + d);
    return {
      points: [...left, ...strip, ...right].map(x => [x, world.height(x, z), z]),
      colors: [...rock.slice().reverse().map((c, i) => c.map((n, j) => mix(n + 11, (i % 3 ? [34, 107, 119] : [41, 119, 130])[j], sea))),
        ...bankColors, ...rock.map(c => c.map(n => n - 10))],
    };
  }

  function groundQuad(ctx, cam, x, z, w, length, y, color) {
    face(ctx, cam, [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y, z + length], [x - w / 2, y, z + length]], color);
  }

  function waterHighlights(ctx, cam, world, a, b, fog) {
    if (fog > .68 || a < -140) return;
    const s = world.section(a), motes = a < 390 ? 9 : 4;
    for (let i = 0; i < motes; i++) {
      const id = Math.floor(a / 12), n = world.noise(id, i + 31);
      const z = mix(a + 1, b - 3, n);
      const coastal = i >= 4;
      const x = coastal ? s.left - 28 - world.noise(id, i + 75) * 420 : s.r + (n - .5) * s.width * 1.42;
      if (coastal && a > 340 && (i + id) % 2) continue;
      const w = coastal ? 10 + 32 * n : 2 + 6 * n;
      const y = world.height(x, z) + .37;
      const tint = coastal ? '163,222,210' : '192,230,204';
      ctx.save(); ctx.globalAlpha = (1 - fog) * (.14 + n * .21);
      face(ctx, cam, [[x - w, y, z], [x + w * .52, y, z - .45], [x + w, y, z + .72], [x - w * .46, y, z + 1.25]], `rgb(${tint})`);
      ctx.restore();
    }
  }

  const runwayNumerals = {
    '0': ['111', '101', '101', '101', '111'],
    '9': ['111', '101', '111', '001', '111'],
  };

  function runwaySegment(ctx, cam, runway, a, b, fog, recovery) {
    const z = Math.max(a, runway.start), end = Math.min(b, runway.end), len = end - z;
    if (len <= 0) return;
    const { x, level: y, width } = runway;
    const color = (rgb, n = 0) => shade(rgb, n, fog);
    groundQuad(ctx, cam, x, z, width + 11, len, y + .055, color([157, 113, 78]));
    groundQuad(ctx, cam, x, z, width, len, y + .15, color([60, 63, 68], Math.sin(z) * 2));
    for (const dir of [-1, 1]) {
      groundQuad(ctx, cam, x + dir * (width / 2 - 2.3), z, .85, len, y + .18, color([235, 196, 135]));
    }
    const mark = (x, start, width, size, rgb) => {
      const from = Math.max(z, start), till = Math.min(end, start + size);
      if (till > from) groundQuad(ctx, cam, x, from, width, till - from, y + .23, color(rgb));
    };
    const ivory = [250, 231, 191];
    for (let m = Math.floor(z / 39) * 39; m < end; m += 39) {
      mark(x, m, 1.3, 19, ivory);
      for (const dir of [-1, 1]) {
        mark(x + dir * (width / 2 + 1.2), m + 8, 1.8, 2.8, recovery ? [107, 249, 215] : [255, 188, 95]);
        mark(x + dir * 12, m + 10, .7, 4, [133, 134, 126]);
      }
    }
    const threshold = recovery ? course.threshold : 109;
    for (let i = -4; i <= 4; i++) if (i) mark(x + i * 3.5, threshold, 1.9, 14, ivory);
    for (const side of [-1, 1]) mark(x + side * 11, threshold + 29, 3.2, 18, ivory);
    [...runway.code].forEach((digit, d) => runwayNumerals[digit].forEach((row, r) => {
      for (let c = 0; c < 3; c++) if (row[c] === '1') {
        mark(x + (d - .5) * 5.5 + (c - 1) * 1.47, threshold + 18 + (4 - r) * 1.88, 1.51, 1.94, ivory);
      }
    }));
  }

  function paintRing(ctx, cam, ring, active, elapsed, finish) {
    const projected = cam.project([ring.x, ring.y, ring.z]);
    if (!projected) return;
    const sin = Math.sin(ring.heading), cos = Math.cos(ring.heading);
    const rad = ring.radius, scale = cam.focal / projected[2];
    if (projected[2] < 21 || scale * rad > 500) return;
    const tube = active ? '#91ffee' : '#ffcf8b';
    function point(a, r) {
      return cam.project([ring.x + Math.cos(a) * r * cos, ring.y + Math.sin(a) * r, ring.z - Math.cos(a) * r * sin]);
    }
    function arc(a, b, r) {
      const count = Math.ceil((b - a) * 11);
      ctx.beginPath();
      for (let i = 0; i <= count; i++) {
        const v = point(mix(a, b, i / count), r);
        if (v) i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]);
      }
    }
    ctx.save();
    const from = finish ? .05 : 0, until = finish ? Math.PI - .05 : TAU;
    arc(from, until, rad);
    ctx.strokeStyle = active ? '#0f6365c9' : '#a35e3db3'; ctx.lineWidth = clamp(scale * 4.8, 1, 12); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    if (active) {
      ctx.globalAlpha = .19 + .055 * Math.sin(elapsed * 4.5);
      ctx.strokeStyle = '#31f7d2'; ctx.lineWidth = clamp(scale * 10, 4, 28); ctx.stroke();
      ctx.globalAlpha = .29; ctx.lineWidth = clamp(scale * 5, 2, 17); ctx.stroke();
    }
    ctx.globalAlpha = active ? .99 : .60; ctx.strokeStyle = tube;
    ctx.lineWidth = clamp(scale * 1.9, 1.15, 5); ctx.stroke();
    if (active) {
      ctx.globalAlpha = .84; ctx.strokeStyle = '#e2fff5'; ctx.lineWidth = clamp(scale * .75, .7, 2);
      for (let i = 0; i < 8; i++) {
        if (finish && i >= 4) continue;
        arc(i * TAU / 8 + .08, (i + 1) * TAU / 8 - .21, rad + 2.9); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function planeAxes(p) {
    const sy = Math.sin(p.heading), cy = Math.cos(p.heading);
    const sb = Math.sin(p.bank), cb = Math.cos(p.bank);
    const sp = Math.sin(p.pitch), cp = Math.cos(p.pitch);
    return ([x, y, z]) => {
      const r = x * cb + y * sb, u = -x * sb + y * cb;
      const f = z * cp - u * sp;
      return [p.x + r * cy + f * sy, p.y + u * cp + z * sp, p.z - r * sy + f * cy];
    };
  }

  function paintAircraft(ctx, cam, p) {
    const world = planeAxes(p);
    const mesh = [];
    const plate = (color, ...v) => mesh.push({ color, v: v.map(world) });
    for (const sign of [-1, 1]) {
      const side = (color, ...v) => plate(color, ...v.map(([x, y, z]) => [x * sign, y, z]));
      const lit = sign === -1;
      side(lit ? '#ffc98e' : '#e28e62', [.35,.12,1.08], [4.65,.11,.34], [4.89,.04,-.21], [4.44,.01,-.92], [.43,.13,-1.53]);
      side(lit ? '#fff0c6' : '#f5bd8c', [.46,.16,.96], [3.95,.15,.31], [4.15,.12,-.05], [.48,.17,-.49]);
      side(lit ? '#c74838' : '#aa382f', [3.88,.132,.47], [4.65,.13,.35], [4.89,.06,-.21], [4.45,.03,-.91], [4.04,.05,-.97]);
      side('#fbc079', [3.91,.15,.43], [4.15,.14,.39], [4.3,.08,-.92], [4.07,.07,-.96]);
      side(lit ? '#a44c36' : '#7c382e', [.43,.13,-1.53], [4.44,.01,-.92], [4.59,-.12,-.73], [.47,-.12,-1.41]);
      side('#ef9d68', [.12,.22,-2.64], [1.91,.2,-2.81], [2.05,.16,-3.06], [.13,.15,-3.38]);
      side('#724031', [.13,.15,-3.38], [2.05,.16,-3.06], [1.96,.06,-3.09], [.13,.06,-3.41]);
      side(lit ? '#efae7c' : '#bf6346', [.39,.42,1.95], [.57,.36,.86], [.50,.35,-.99], [.11,.31,-3.33], [.15,.02,-3.38], [.61,-.19,-.78], [.64,-.26,1.39]);
      side(lit ? '#ffe3a9' : '#e4a477', [.55,.35,.79], [.52,.30,-1], [.16,.31,-3.01], [.21,.18,-3.06], [.57,.09,-1.08], [.63,.16,.81]);
      side('#7f3028', [.63,.13,1.37], [.58,.2,1.98], [.24,.05,2.52], [.19,-.27,2.32], [.61,-.26,1.39]);
      if (p.grounded || p.y < 32) {
        side('#84513d', [.37,-.15,.11], [.87,-.8,.02], [.90,-.82,.32], [.47,-.14,.34]);
        side('#292929', [.79,-.63,.52], [1.00,-.66,.34], [1.01,-1.03,.26], [.82,-1.06,.48], [.77,-.83,.63]);
      }
    }
    plate('#d47758', [-.59,.37,.78], [.58,.37,.78], [.48,.38,-.8], [.10,.36,-3.27], [-.13,.36,-3.27], [-.48,.38,-.8]);
    plate('#af3c32', [-.58,.35,.78], [.58,.35,.78], [.40,.44,1.96], [.24,.29,2.48], [-.24,.29,2.48], [-.40,.44,1.96]);
    plate('#ffdb99', [-.35,.448,1.86], [.35,.448,1.86], [.24,.37,2.2], [-.24,.37,2.2]);
    plate('#3a5d65', [-.43,.44,.87], [.43,.44,.87], [.34,.96,.57], [-.34,.96,.57]);
    plate('#66979a', [-.34,.96,.57], [.34,.96,.57], [.34,.93,-.42], [-.34,.93,-.42]);
    plate('#24434c', [-.34,.93,-.42], [.34,.93,-.42], [.46,.41,-1.12], [-.46,.41,-1.12]);
    plate('#d7ede1', [-.31,.966,.48], [-.13,.967,.49], [.17,.948,-.29], [.05,.946,-.32]);
    plate('#f2b16e', [-.36,.937,-.45], [.36,.937,-.45], [.37,.908,-.49], [-.37,.908,-.49]);
    plate('#a34433', [0,.33,-2.07], [.02,1.48,-2.9], [0,1.55,-3.39], [0,.22,-3.41]);
    plate('#f7bf83', [0,.95,-2.51], [0,1.48,-2.9], [0,1.55,-3.39], [0,1.16,-3.39]);
    for (const m of mesh) m.depth = m.v.reduce((a, v) => a + cam.local(v)[2], 0) / m.v.length;
    mesh.sort((a, b) => b.depth - a.depth);
    const prop = cam.project(world([0,.02,2.65]));
    if (prop) {
      const r = cam.focal / prop[2] * 1.52;
      ctx.save(); ctx.translate(prop[0], prop[1]); ctx.rotate(p.bank * .74);
      ctx.scale(.83, 1);
      ctx.fillStyle = '#ffdca923'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      for (let i = 0; i < 3; i++) {
        const a = p.elapsed * 42 + i * TAU / 3;
        ctx.beginPath(); ctx.arc(0, 0, r * .91, a, a + .85);
        ctx.strokeStyle = '#ffedc57d'; ctx.lineWidth = 1.6; ctx.stroke();
      }
      ctx.restore();
    }
    for (const m of mesh) face(ctx, cam, m.v, m.color);
  }

  function paintShadow(ctx, cam, p, world) {
    const z = p.z + 5, x = p.x - p.y * .23;
    const y = world.height(x, z) + .45;
    const s = cam.project([x, y, z]);
    if (!s) return;
    const rx = clamp(cam.focal / s[2] * (6 + p.y * .055), 5, 150), ry = Math.max(5, rx * .32);
    ctx.save(); ctx.translate(s[0], s[1]); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, '#1a262881'); g.addColorStop(.47, '#20262758'); g.addColorStop(1, '#1c252800');
    ctx.fillStyle = g; ctx.fillRect(-rx, -rx, 2 * rx, 2 * rx); ctx.restore();
  }

  function drawLandscape(ctx, cam, p, world) {
    const near = Math.floor((cam.eye.z - 165) / 17) * 17;
    const ends = [near];
    while (ends.at(-1) < p.z + 2600) {
      const z = ends.at(-1);
      ends.push(z + (z < p.z + 460 ? 17 : z < p.z + 1080 ? 29 : 56));
    }
    let far = landscapeRow(world, ends.at(-1));
    const q = (a, b, c, d, color) => face(ctx, cam, [a, b, c, d], color, true);
    for (let j = ends.length - 2; j >= 0; j--) {
      const a = ends[j], b = ends[j + 1], row = landscapeRow(world, a);
      const fog = clamp(1 - Math.exp(-Math.max(0, a - p.z) * .00079), 0, .89);
      for (let i = 0; i < row.points.length - 1; i++) {
        const A = row.points[i], B = row.points[i + 1], C = far.points[i + 1], D = far.points[i];
        const base = row.colors[i];
        const n = (world.noise(Math.floor(a / 12), i + 1) - .5) * (i === 13 || i === 14 ? 14 : 23);
        q(A, B, C, D, shade(base, n, fog));
        if ((i < 10 || i > 17) && j % 2 === 0) {
          const mid = A.map((x, axis) => mix(x, C[axis], .66));
          face(ctx, cam, [A, B, C, mid], shade(base, n + (i < 10 ? 7 : -6), fog));
        }
      }
      waterHighlights(ctx, cam, world, a, b, fog);
      runwaySegment(ctx, cam, course.launch, a, b, fog, false);
      runwaySegment(ctx, cam, course.recovery, a, b, fog, true);
      for (const r of world.rings) if (r.index >= p.ring && r.z >= a && r.z < b) paintRing(ctx, cam, r, r.index === p.ring, p.elapsed, false);
      if (p.status === 'flying' && p.ring === world.rings.length && world.finish.z >= a && world.finish.z < b) {
        paintRing(ctx, cam, world.finish, true, p.elapsed, true);
      }
      far = row;
    }
  }

  function paintWorld(ctx, p, world, view, w, h) {
    const cam = makeCamera(p, view, w, h);
    paintSky(ctx, cam, w, h);
    drawLandscape(ctx, cam, p, world);
    if (view === 'chase') { paintShadow(ctx, cam, p, world); paintAircraft(ctx, cam, p); }
    return cam;
  }
  Sky.render = { path, paintWorld };
})();
