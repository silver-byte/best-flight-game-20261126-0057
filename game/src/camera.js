(() => {
  const { mix } = Sky;
  const lenses = {
    follow: { back: 24, up: 7.3, side: 0, pitch: -.075, yaw: 0, roll: .13, center: .43 },
    chase: { back: 17.5, up: 6.3, side: 4.5, pitch: -.105, yaw: -.065, roll: .19, center: .425 },
    canyon: { back: 13.7, up: 3.25, side: 1.8, pitch: -.043, yaw: .12, roll: .27, center: .47 },
    finish: { back: 21, up: 8.8, side: -7.4, pitch: -.09, yaw: .12, roll: .12, center: .43 },
  };

  function makeCamera(p, view, width, height, shot) {
    const cockpit = view === 'cockpit';
    const rig = lenses[shot] ?? lenses.follow;
    const yaw = p.heading + (cockpit ? 0 : rig.yaw);
    const pitch = cockpit ? p.pitch * .83 : rig.pitch + p.pitch * .30;
    const roll = p.bank * (cockpit ? .72 : rig.roll);
    const back = cockpit ? 0 : rig.back, side = cockpit ? 0 : rig.side;
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const sp = Math.sin(pitch), cp = Math.cos(pitch), sr = Math.sin(roll), cr = Math.cos(roll);
    const sh = Math.sin(p.heading), ch = Math.cos(p.heading);
    const eye = { x: p.x - sh * back + ch * side, y: p.y + (cockpit ? 1.3 : rig.up), z: p.z - ch * back - sh * side };
    const focal = Math.max(height * 1.045, width * .44);
    const ox = width / 2, oy = height * (cockpit ? .405 : rig.center);
    function local([x, y, z]) {
      const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z;
      const u = dx * cy - dz * sy, f = dz * cy + dx * sy;
      return [u, dy * cp - f * sp, f * cp + dy * sp];
    }
    function screen([x, y, z]) {
      const u = x * focal / z, v = -y * focal / z;
      return [ox + u * cr - v * sr, oy + u * sr + v * cr, z];
    }
    const project = point => { const v = local(point); return v[2] >= 2 ? screen(v) : null; };
    return { local, screen, project, eye, focal, yaw, pitch, roll, width, height, horizon: oy + Math.tan(pitch) * focal };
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
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
  }
  function screenFace(ctx, cam, points, color, seam = false) {
    if (points.length < 3 || points.every(([x]) => x < -2) || points.every(([x]) => x > cam.width + 2)
      || points.every(([, y]) => y < -2) || points.every(([, y]) => y > cam.height + 2)) return;
    path(ctx, points);
    ctx.fillStyle = color; ctx.fill();
    if (seam) { ctx.strokeStyle = color; ctx.lineWidth = .75; ctx.stroke(); }
  }
  function faceLocal(ctx, cam, points, color, seam) {
    const clipped = points.every(v => v[2] >= 2) ? points : clipNear(points);
    screenFace(ctx, cam, clipped.map(cam.screen), color, seam);
  }
  function face(ctx, cam, vertices, color, seam) {
    faceLocal(ctx, cam, vertices.map(cam.local), color, seam);
  }
  Sky.camera = { makeCamera, path, face, faceLocal, screenFace };
})();
