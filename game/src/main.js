(async () => {
  const query = new URLSearchParams(location.search);
  const canvas = document.getElementById('flight-deck');
  const announcement = document.getElementById('announcement');
  const world = Sky.createTerrain(Number(query.get('seed') ?? '1') | 0);
  const requestedShot = query.get('shot');
  let renderer3d;
  if (query.get('engine') !== '2d') {
    const load = src => new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Could not load ${src}`));
      script.src = src;
      document.head.append(script);
    });
    try {
      await load('vendor/three.min.js');
      await Promise.all(['scenery3d', 'aircraft3d', 'render3d'].map(name => load(`src/${name}.js`)));
      const dusk = query.get('light') === 'dusk' || Sky.shots.isDuskShot(requestedShot);
      renderer3d = Sky.render3d.create(world, dusk);
      canvas.before(renderer3d.canvas);
    } catch (error) {
      console.warn('3D mode unavailable; using Canvas 2D.', error.message);
      announcement.textContent = '3D mode unavailable; using Canvas 2D.';
    }
  }
  const ctx = canvas.getContext('2d', { alpha: !!renderer3d });
  const stage = Sky.shots.getStage(requestedShot, !!renderer3d);
  const audio = Sky.flightAudio();
  const { physics: P } = Sky;
  let frozen = !!stage;
  let autopilot = !frozen && query.get('autopilot') === '1';
  let plane = stage ? stage(world) : Sky.flight.freshFlight();
  let mode = frozen || autopilot ? plane.status : 'title';
  const postcard = Sky.flight.freshFlight();
  if (!renderer3d) Object.assign(postcard, { x: 112, y: 75, z: 821, bank: -.34, pitch: .034, heading: .13, ring: 2, elapsed: 14 });
  let width, height, ratio, scale;
  let last = null, lag = 0;

  function start() {
    const view = frozen ? 'chase' : plane.view;
    plane = Sky.flight.freshFlight(); plane.view = view;
    mode = 'flying'; frozen = false; autopilot = false; lag = 0;
    announcement.textContent = 'Cleared for takeoff. Hold W for throttle, and use arrow up to rotate at thirty-six meters per second.';
  }
  const input = Sky.bindFlightInput(canvas, action => {
    if (action === 'retry' || (['start', 'click'].includes(action) && (mode !== 'flying' || frozen || autopilot))) {
      start(); return true;
    }
    if (action === 'camera') { plane.view = plane.view === 'chase' ? 'cockpit' : 'chase'; if (frozen) draw(); }
    if (action === 'audio') { audio.toggle(); if (frozen) draw(); }
    return false;
  });

  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    ratio = Math.min(devicePixelRatio || 1, 2);
    scale = Math.min(1.65, width / 940, height / 480);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    renderer3d?.resize(width, height, ratio);
    draw();
  }
  function draw() {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const pilot = mode === 'title' ? postcard : plane;
    const cam = renderer3d ? renderer3d.paintWorld(pilot, mode) : Sky.render.paintWorld(ctx, pilot, world, pilot.view, width, height);
    if (renderer3d) ctx.clearRect(0, 0, width, height);
    ctx.setTransform(ratio * scale, 0, 0, ratio * scale, 0, 0);
    const w = width / scale, h = height / scale;
    if (pilot.view === 'cockpit') Sky.cockpit.paintCockpit(ctx, pilot, w, h);
    if (mode !== 'title') Sky.hud.paintHUD(ctx, plane, world, { ...cam,
      focal: cam.focal / scale,
      project(v) { const q = cam.project(v); return q && [q[0] / scale, q[1] / scale, q[2]]; },
    }, w, h, audio.muted, input.mousePilot);
    if (mode !== 'flying') Sky.hud.paintScreen(ctx, plane, mode, w, h);
    canvas.dataset.mode = mode;
    canvas.dataset.view = pilot.view;
    canvas.dataset.rings = plane.ring;
  }
  function frame(now) {
    if (!frozen && mode === 'flying') {
      lag += last === null ? 0 : Math.min(.08, (now - last) / 1000);
      const controls = input.read();
      while (lag >= P.step && mode === 'flying') {
        lag -= P.step;
        Sky.flight.stepFlight(plane, autopilot ? Sky.shots.demoControls(plane, world) : controls, world);
        if (plane.event) {
          audio.signal(plane.event);
          if (plane.event === 'ring') announcement.textContent = `Gate ${plane.ring} cleared. Four seconds added.`;
        }
        if (plane.status !== 'flying') { mode = plane.status; announcement.textContent = plane.reason; }
      }
      audio.update(plane, mode === 'flying');
      draw();
    } else if (canvas.dataset.mode !== mode || (!frozen && canvas.dataset.view !== plane.view && mode !== 'title')) draw();
    last = now;
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();
