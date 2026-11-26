(() => {
  const { course, physics: P, mix, clamp, wrap } = Sky;
  function freshFlight() {
    return { x: 0, y: course.launch.level + P.gear, z: course.zStart, heading: 0, pitch: 0, bank: 0,
      vSpeed: 0, speed: 0, throttle: 0, grounded: true, departed: false, view: 'chase', status: 'flying',
      elapsed: 0, remaining: P.time, ring: 0, score: 0, precision: 0, flash: 0, event: '', reason: '' };
  }
  function target(plane, terrain) {
    return terrain.rings[plane.ring] ?? terrain.finish;
  }
  function ringCrossing(ring, prev, plane) {
    const sin = Math.sin(ring.heading), cos = Math.cos(ring.heading);
    const distance = v => (v.x - ring.x) * sin + (v.z - ring.z) * cos;
    const a = distance(prev), b = distance(plane);
    if (a > 0 || b <= 0) return null;
    const t = -a / (b - a);
    return Math.hypot((mix(prev.x, plane.x, t) - ring.x) * cos - (mix(prev.z, plane.z, t) - ring.z) * sin,
      mix(prev.y, plane.y, t) - ring.y);
  }
  function endFlight(p, status, reason) {
    p.status = status;
    p.reason = reason;
    p.event = status;
    if (status === 'complete') {
      p.score += 1000 + Math.round(p.remaining * 16);
      const accuracy = p.precision / p.ring;
      p.grade = accuracy >= .82 ? 'S' : accuracy >= .62 ? 'A' : accuracy >= .35 ? 'B' : 'C';
    }
  }
  function stepFlight(p, control, world, dt = P.step) {
    if (p.status !== 'flying') return;
    const prev = { x: p.x, y: p.y, z: p.z };
    p.event = '';
    p.elapsed += dt;
    p.remaining -= dt;
    p.flash = Math.max(0, p.flash - dt);
    p.throttle = clamp(p.throttle + control.throttle * dt * .55, 0, 1);
    const ease = rate => 1 - Math.exp(-rate * dt);
    p.pitch = mix(p.pitch, control.pitch * .37, ease(3.2));
    p.bank = mix(p.bank, control.bank * (p.grounded ? .12 : .78), ease(4.4));
    p.heading = wrap(p.heading + p.bank * dt * (p.grounded ? .40 : .56) * clamp(p.speed / 26, 0, 1));
    const equilibrium = Math.max(0, p.throttle * P.topSpeed - p.pitch * 9);
    p.speed = mix(p.speed, equilibrium, ease(p.grounded ? .63 : .36));
    const lift = p.speed * Math.sin(p.pitch) + clamp((p.speed - P.trim) * .059, -2.9, 2.0) - Math.abs(p.bank) * 2.3;
    p.vSpeed = mix(p.vSpeed, p.grounded ? 0 : lift, ease(2.7));
    if (p.grounded && p.speed >= P.rotation && p.pitch > .075) {
      p.grounded = false; p.departed = true; p.vSpeed = 2; p.event = 'lift';
    }
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.z += Math.cos(p.heading) * p.speed * dt;
    p.y += p.vSpeed * dt;
    const landing = p.ring === world.rings.length;
    const aligned = Math.abs(wrap(p.heading)) < .38 && Math.abs(p.bank) < .38;
    const lowSlow = p.speed >= P.approachMin && p.speed <= P.approachMax && p.vSpeed > -8 && aligned;
    if (landing && prev.z <= course.threshold && p.z > course.threshold && Math.abs(p.x) < 23 && p.y < 24 && lowSlow) {
      endFlight(p, 'complete', 'Recovery gate crossed cleanly'); return;
    }
    const runway = world.runwayAt(p.x, p.z);
    const ground = world.height(p.x, p.z) + P.gear;
    if (p.grounded || p.y <= ground) {
      if (p.grounded && runway === course.launch) p.y = ground;
      else if (landing && runway === course.recovery && lowSlow) {
        p.y = ground; endFlight(p, 'complete', 'Touchdown at Juniper Strip'); return;
      } else {
        p.y = Math.max(p.y, ground); p.grounded = true;
        endFlight(p, 'crash', runway ? 'Hard landing • slow down and level the wings' : 'Terrain strike • stay in the canyon corridor'); return;
      }
    }
    if (p.remaining <= 0) { endFlight(p, 'crash', 'Time expired • fly a tighter line'); return; }
    const ring = world.rings[p.ring];
    if (ring) {
      const offset = ringCrossing(ring, prev, p);
      if (!p.grounded && offset !== null && offset <= ring.radius) {
        const clean = 1 - offset / ring.radius;
        p.precision += clean; p.ring++; p.score += 400 + Math.round(300 * clean);
        p.remaining += P.bonus; p.flash = 2.6; p.event = 'ring';
      } else if (p.z > ring.z + 175) {
        endFlight(p, 'crash', 'Gate missed • fly through the lit hoop');
      }
    } else if (p.z > course.recovery.end + 100) {
      endFlight(p, 'crash', 'Recovery strip overrun • cross low and slow');
    }
  }
  Sky.flight = { freshFlight, target, stepFlight };
})();
