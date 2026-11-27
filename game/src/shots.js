(() => {
  const { clamp, wrap, physics: P, course } = Sky;
  const legacy = new Set(['takeoff', 'chase', 'cockpit', 'finish']);
  const scenes3d = new Map([['chase', 'chase'], ['chase3d', 'chase'], ['canyon', 'canyon'],
    ['skim3d', 'canyon'], ['cockpit', 'cockpit'], ['finish', 'finish']]);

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

  function stageFlight(name, world, scene3d) {
    const p = Sky.flight.freshFlight();
    for (let i = 0; i < 130 / P.step && p.status === 'flying'; i++) {
      const controls = demoControls(p, world);
      if (scene3d === 'finish' && p.ring === world.rings.length && p.z >= course.recovery.start - 200) {
        // Use the regular landing rules, but aim to flare onto the strip before the fly-through gate.
        const descent = clamp((course.recovery.level - 3 - p.y) * .33 - p.vSpeed * .28, -10, 8);
        const trim = clamp((p.speed - P.trim) * .059, -2.9, 2) - Math.abs(p.bank) * 2.3;
        controls.pitch = clamp((descent - trim) / p.speed / .37, -.92, .92);
      }
      Sky.flight.stepFlight(p, controls, world);
      if (name === 'takeoff' && p.speed >= 33) break;
      if (scene3d === 'chase' && p.ring === 2 && p.z >= 985) break;
      if (scene3d === 'cockpit' && p.ring === 3 && p.z >= 1274) break;
      if (!scene3d && name === 'chase' && p.ring === 2 && p.z >= 916) break;
      if (!scene3d && name === 'cockpit' && p.ring === 3 && p.z >= 1237) break;
      if (scene3d === 'canyon' && p.ring === 4 && p.z >= 1503) {
        // Widen and lower this frozen pose so the pilot skims the east wall at dusk.
        p.x = world.section(p.z).right - 15;
        p.y = world.height(p.x, p.z) + 10;
        p.heading = Math.atan2(world.section(p.z + 25).right - world.section(p.z - 25).right, 50) - .025;
        p.bank = -.55; p.pitch = .015;
        break;
      }
    }
    if (name === 'cockpit') p.view = 'cockpit';
    return p;
  }
  function getStage(name, use3d) {
    const scene3d = use3d && scenes3d.get(name);
    if (!scene3d && !legacy.has(name)) return null;
    return world => stageFlight(name, world, scene3d);
  }
  Sky.shots = { getStage, demoControls, isDuskShot: name => scenes3d.get(name) === 'canyon' };
})();
