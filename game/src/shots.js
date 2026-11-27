(() => {
  const { clamp, wrap, physics: P, course } = Sky;
  const shots3d = new Set(['chase3d', 'skim3d']);
  const validShots = new Set(['takeoff', 'chase', 'cockpit', 'finish', ...shots3d]);

  // Follow short look-ahead waypoints with the same throttle, stick and bank as a player.
  function demoControls(p, world) {
    if (p.grounded) return { throttle: 1, pitch: p.speed > P.rotation - 2 ? .8 : 0, bank: 0 };
    const ring = world.rings[p.ring];
    const previous = world.rings[p.ring - 1] ?? { x: 0, y: 13, z: 120 };
    const next = ring ?? { x: 0, y: 15, z: course.threshold };
    const near = Math.max(0, next.z - p.z);
    const ahead = Math.min(next.z, p.z + 64);
    const f = clamp((ahead - previous.z) / (next.z - previous.z), 0, 1);
    const goalX = Sky.mix(previous.x, next.x, f);
    const goalY = Sky.mix(previous.y, next.y, f);
    const heading = Math.atan2(goalX - p.x, Math.max(23, Math.min(64, near)));
    const liftNeeded = clamp((goalY - p.y) * .36 - p.vSpeed * .25, -12, 14);
    const speed = ring ? (p.ring === 0 ? 52 : 62) : 41;
    const trimLift = clamp((p.speed - P.trim) * .059, -2.9, 2) - Math.abs(p.bank) * 2.3;
    return {
      throttle: clamp(((speed + p.pitch * 9) / P.topSpeed - p.throttle) * 6, -1, 1),
      pitch: clamp((liftNeeded - trimLift) / Math.max(21, p.speed) / .37, -.92, .92),
      bank: clamp(wrap(heading - p.heading) * 3.65, -.84, .84),
    };
  }

  function stageFlight(name, world) {
    const p = Sky.flight.freshFlight();
    if (!validShots.has(name)) return p;
    for (let i = 0; i < 130 / P.step && p.status === 'flying'; i++) {
      Sky.flight.stepFlight(p, demoControls(p, world), world);
      if (name === 'takeoff' && p.speed >= 33) break;
      if (name === 'chase' && p.ring === 2 && p.z >= 916) break;
      if (name === 'cockpit' && p.ring === 3 && p.z >= 1237) break;
      if (name === 'chase3d' && p.ring === 2 && p.z >= 954) break;
      if (name === 'skim3d' && p.ring === 4 && p.z >= 1503) {
        // A lower, wider line than the demo pilot flies: pose a still just inside the east wall.
        p.x = world.section(p.z).right - 16;
        p.y = world.height(p.x, p.z) + 14;
        p.heading = Math.atan2(world.section(p.z + 25).right - world.section(p.z - 25).right, 50) - .06;
        p.bank = -.57; p.pitch = .018;
        break;
      }
      // The finish shot uses the terminal state from stepFlight, including recovery points and grade.
    }
    if (name === 'cockpit') p.view = 'cockpit';
    return p;
  }
  Sky.shots = { stageFlight, demoControls, validShots, shots3d };
})();
