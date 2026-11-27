(() => {
  const { clamp, mix } = Sky;
  const { makeCamera, path } = Sky.camera;
  const { lighting, paintSky } = Sky.atmosphere;
  const { paintLandscape } = Sky.scenery;
  const { paintAircraft, paintGroundShadow } = Sky.aircraft;
  const TAU = Math.PI * 2;

  function paintRing(ctx, cam, ring, active, elapsed, finish) {
    const center = cam.project([ring.x, ring.y, ring.z]);
    if (!center) return;
    const scale = cam.focal / center[2];
    if (center[2] < 24 || scale * ring.radius > cam.height * 1.08) return;
    const sin = Math.sin(ring.heading), cos = Math.cos(ring.heading);
    function arc(first, last, radius) {
      const segments = Math.ceil((last - first) * 13);
      let drawing = false;
      ctx.beginPath();
      for (let i = 0; i <= segments; i++) {
        const a = mix(first, last, i / segments), lateral = Math.cos(a) * radius;
        const p = cam.project([ring.x + lateral * cos, ring.y + Math.sin(a) * radius, ring.z - lateral * sin]);
        if (!p) { drawing = false; continue; }
        if (drawing) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
        drawing = true;
      }
    }
    ctx.save();
    arc(finish ? .05 : 0, finish ? Math.PI - .05 : TAU, ring.radius);
    ctx.strokeStyle = active ? '#155957ca' : '#a35e3db3'; ctx.lineWidth = clamp(scale * 4.8, 1, 16); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    if (active) {
      ctx.strokeStyle = '#29eec5';
      ctx.globalAlpha = .14 + .05 * Math.sin(elapsed * 4.5);
      ctx.lineWidth = clamp(scale * 12, 5, 33); ctx.stroke();
      ctx.globalAlpha = .28; ctx.lineWidth = clamp(scale * 6, 3, 21); ctx.stroke();
    }
    ctx.globalAlpha = active ? .97 : .62; ctx.strokeStyle = active ? '#8bffe3' : '#ffd69e';
    ctx.lineWidth = clamp(scale * 1.65, 1.25, 6); ctx.stroke();
    if (active) {
      ctx.globalAlpha = .86; ctx.strokeStyle = '#e1fff3'; ctx.lineWidth = clamp(scale * .62, .9, 2.25);
      const segments = finish ? 4 : 8;
      for (let i = 0; i < segments; i++) {
        arc(i * TAU / 8 + .10, (i + 1) * TAU / 8 - .23, ring.radius + 2.8); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function paintWorld(ctx, plane, terrain, view, w, h, shot, timeOfDay) {
    const cam = makeCamera(plane, view, w, h, shot);
    const tone = lighting(timeOfDay);
    paintSky(ctx, cam, tone, plane.elapsed);
    paintLandscape(ctx, cam, plane, terrain, tone, (a, b) => {
      for (let i = plane.ring; i < terrain.rings.length; i++) {
        const ring = terrain.rings[i];
        if (ring.z >= a && ring.z < b) paintRing(ctx, cam, ring, i === plane.ring, plane.elapsed, false);
      }
      const finish = terrain.finish;
      if (plane.status === 'flying' && plane.ring === terrain.rings.length && finish.z >= a && finish.z < b) {
        paintRing(ctx, cam, finish, true, plane.elapsed, true);
      }
    }, timeOfDay === 'dusk');
    if (view === 'chase') {
      paintGroundShadow(ctx, cam, plane, terrain, tone);
      paintAircraft(ctx, cam, plane, tone);
    }
    return cam;
  }
  Sky.render = { path, paintWorld };
})();
