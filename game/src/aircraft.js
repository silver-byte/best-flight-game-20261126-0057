(() => {
  const { clamp, mix } = Sky;
  const { face } = Sky.camera;
  const cream = [244, 216, 160], orange = [224, 124, 61], red = [185, 61, 44];
  const metal = [151, 136, 116], glass = [52, 112, 129], rubber = [49, 47, 49];
  const TAU = Math.PI * 2;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = a => { const d = Math.hypot(...a) || 1; return a.map(v => v / d); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  function airframeTransform(p) {
    const sy = Math.sin(p.heading), cy = Math.cos(p.heading);
    const sb = Math.sin(p.bank), cb = Math.cos(p.bank);
    const sp = Math.sin(p.pitch), cp = Math.cos(p.pitch);
    return ([x, y, z]) => {
      const r = x * cb + y * sb, u = -x * sb + y * cb;
      const f = z * cp - u * sp;
      return [p.x + r * cy + f * sy, p.y + u * cp + z * sp, p.z - r * sy + f * cy];
    };
  }

  function loft(faces, sections, angles, material) {
    const loop = ([z, cx, cy, rx, ry]) => angles.map(a => [cx + rx * Math.cos(a), cy + ry * Math.sin(a), z]);
    const rings = sections.map(loop);
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < angles.length; i++) {
        const k = (i + 1) % angles.length;
        faces.push({ material: material(j, i), v: [rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]] });
      }
    }
    faces.push({ material: material(0, 0), v: [...rings[0]].reverse() });
    faces.push({ material: material(rings.length - 2, 0), v: rings.at(-1) });
  }

  function buildAirframe() {
    const mesh = [];
    const plate = (material, v, decal = false) => mesh.push({ material, v, decal });
    const rim = Array.from({ length: 10 }, (_, i) => i * TAU / 10 - .126);
    loft(mesh, [[-3.94,0,.21,.10,.19], [-3.05,0,.13,.27,.33], [-1.2,0,.00,.63,.57],
      [.94,0,-.01,.78,.64], [2.20,0,.02,.62,.54], [2.68,0,.02,.27,.31]], rim,
    (section, i) => section === 4 ? red : (i === 0 || i === 4 ? cream : i >= 6 ? orange : [214, 93, 51]));
    loft(mesh, [[-.98,0,.51,.53,.11], [-.47,0,.57,.53,.52], [.50,0,.59,.52,.51], [1.03,0,.51,.43,.16]], rim,
      (section, i) => i === 2 ? [125, 185, 187] : i === 0 || i === 4 ? [39, 71, 91] : glass);
    for (const sign of [-1, 1]) {
      const wing = (mat, ...v) => plate(mat, v.map(([x, y, z]) => [x * sign, y, z]));
      wing(cream, [.38,.04,1.15], [4.95,.19,.40], [5.62,.16,-.03], [4.67,.16,-.83], [.39,.05,-1.24]);
      wing(orange, [.38,.04,1.15], [4.95,.19,.40], [5.62,.16,-.03], [4.59,-.14,-.61], [.42,-.21,-1.09]);
      wing([125,73,51], [.39,.05,-1.24], [4.67,.16,-.83], [5.62,.16,-.03], [4.59,-.14,-.61], [.42,-.21,-1.09]);
      wing(red, [4.07,.178,.54], [4.95,.202,.41], [5.62,.172,-.02], [4.67,.172,-.81], [4.11,.16,-.86]);
      wing([241,171,79], [3.84,.181,.58], [4.09,.183,.56], [4.14,.167,-.86], [3.88,.16,-.90]);
      wing([196,150,103], [.58,.075,-.86], [3.66,.158,-.63], [3.81,.159,-.94], [.60,.07,-1.20]);
      wing(cream, [.13,.33,-2.77], [1.83,.40,-2.91], [2.4,.40,-3.27], [1.78,.35,-3.58], [.12,.28,-3.64]);
      wing(orange, [.12,.28,-3.64], [1.78,.35,-3.58], [2.4,.40,-3.27], [1.76,.20,-3.49], [.14,.11,-3.6]);
      // Thin polished strips catch the light without outlining the entire silhouette.
      plate([255,239,195], [[.72,.057,1.117],[3.77,.167,.623],[3.77,.167,.593],[.72,.057,1.082]].map(([x,y,z]) => [x * sign,y,z]), true);
      plate([37,94,105], [[1.62,.103,.18],[2.52,.132,.044],[2.72,.142,-.34],[1.82,.114,-.43]].map(([x,y,z]) => [x * sign,y,z]), true);
      plate([231,238,200], [[1.91,.122,-.20],[2.05,.128,-.02],[2.17,.134,-.17],[2.33,.138,-.045],[2.51,.144,-.26],[2.05,.137,-.32]].map(([x,y,z]) => [x * sign,y,z]), true);
      plate([235,195,119], [[sign*.085,.46,-2.59],[sign*.055,1.62,-3.03],[sign*.046,1.82,-3.80],[sign*.108,.43,-3.9]]);
      plate(red, [[sign*.075,1.11,-2.83],[sign*.055,1.62,-3.03],[sign*.046,1.82,-3.80],[sign*.069,1.19,-3.85]]);
    }
    return mesh;
  }
  const model = buildAirframe();
  const wheels = [];
  for (const sign of [-1, 1]) {
    const x = sign * .94;
    wheels.push({ material: metal, v: [[x*.47,-.21,.32],[x,-.83,.13],[x,-.84,.39],[x*.47,-.25,.64]] });
    loft(wheels, [[.12,x,-.91,.18,.29],[.54,x,-.91,.19,.30]],
      Array.from({ length: 8 }, (_, i) => i * TAU / 8), () => rubber);
  }

  function litFacet(material, v, eye, tone, decal) {
    const n = norm(cross(sub(v[1], v[0]), sub(v[2], v[0])));
    if (dot(n, sub(eye, v[0])) < 0) for (let i = 0; i < 3; i++) n[i] = -n[i];
    const key = .60 + .39 * Math.max(0, dot(n, tone.light)) + .25 * Math.max(0, n[1]);
    const rim = Math.pow(1 - clamp(Math.abs(dot(n, norm(sub(eye, v[0])))), 0, 1), 3) * 20;
    const chroma = tone.rockLight;
    return `rgb(${material.map((base, i) => Math.round(clamp(base * (decal ? 1 : key) * mix(1, chroma[i], .54) + tone.ambient[i] + rim, 0, 255))).join(',')})`;
  }

  function paintAircraft(ctx, cam, p, tone) {
    const world = airframeTransform(p), eye = [cam.eye.x, cam.eye.y, cam.eye.z];
    const mesh = p.grounded || p.y < 32 ? model.concat(wheels) : model;
    const faces = mesh.map(({ v, material, decal }) => {
      const vertices = v.map(world);
      const depth = vertices.reduce((sum, q) => sum + cam.local(q)[2], 0) / vertices.length;
      return { vertices, depth, material, decal };
    });
    const prop = cam.project(world([0, .03, 2.83]));
    if (prop) {
      const r = cam.focal / prop[2] * 1.66;
      ctx.save(); ctx.translate(prop[0], prop[1]); ctx.rotate(p.bank * .8); ctx.scale(.92, 1);
      ctx.fillStyle = tone.gleam + '24'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      for (let i = 0; i < 3; i++) {
        const a = p.elapsed * 42 + i * TAU / 3;
        ctx.beginPath(); ctx.arc(0, 0, r * .92, a, a + .91);
        ctx.strokeStyle = tone.gleam + '9c'; ctx.lineWidth = 1.6; ctx.stroke();
      }
      ctx.restore();
    }
    faces.sort((a, b) => b.depth - a.depth);
    for (const { vertices, material, decal } of faces) {
      face(ctx, cam, vertices, litFacet(material, vertices, eye, tone, decal));
    }
  }

  function paintGroundShadow(ctx, cam, p, terrain, tone) {
    const floor = terrain.height(p.x, p.z), altitude = Math.max(1.5, p.y - floor);
    const x = p.x + altitude * .67, z = p.z + altitude * 2.2 + 8;
    const y = terrain.height(x, z) + .4;
    const c = cam.project([x, y, z]), tip = cam.project([x + 11, y, z - 8]);
    if (!c || !tip) return;
    const scale = cam.focal / c[2], r = clamp(scale * (6 + altitude * .13), 7, 106);
    ctx.save(); ctx.translate(c[0], c[1]);
    ctx.rotate(clamp(Math.atan2(tip[1] - c[1], tip[0] - c[0]), -.46, .46));
    ctx.scale(r, Math.max(5, r * .32));
    const gradient = ctx.createRadialGradient(0, 0, .1, 0, 0, 1);
    gradient.addColorStop(0, tone.shadow + 'd6'); gradient.addColorStop(.46, tone.shadow + '93');
    gradient.addColorStop(1, tone.shadow + '00');
    ctx.fillStyle = gradient; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  Sky.aircraft = { paintAircraft, paintGroundShadow };
})();
