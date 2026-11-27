(() => {
  const T = THREE;

  function create() {
    const { color } = Sky.scenery3d;
    const rig = new T.Group();
    const material = (hex, roughness = .57) => new T.MeshStandardMaterial({ color: color(hex), roughness,
      flatShading: true, side: T.DoubleSide });
    const enamel = material('#ba3527'), cream = material('#ffe5b4'), white = material('#fff5df');
    const trim = material('#2b393c'), rubber = material('#272c2c'), glass = material('#266e79', .26);
    const glassLight = material('#80b8b4', .32), metal = material('#ae9c84', .39);

    function part(geometry, finish, x = 0, y = 0, z = 0, parent = rig) {
      const mesh = new T.Mesh(geometry, finish);
      mesh.position.set(x, y, -z);
      parent.add(mesh);
      return mesh;
    }

    // Loft faceted cross-sections; z is forward in aircraft coordinates, as in the flight model.
    function shell(rows, finishes, choose = () => 0) {
      const batches = finishes.map(() => []), geometry = new T.BufferGeometry();
      const count = rows[0].length;
      function triangle(a, b, c, index) {
        for (const [x, y, z] of [a, b, c]) batches[index].push(x, y, -z);
      }
      rows.forEach((row, r) => {
        if (r) for (let i = 0; i < count; i++) {
          const j = (i + 1) % count, prev = rows[r - 1], index = choose(r, i);
          triangle(prev[i], prev[j], row[i], index);
          triangle(prev[j], row[j], row[i], index);
        }
        if (r === 0 || r === rows.length - 1) {
          for (let i = 1; i < count - 1; i++) triangle(row[0], row[i], row[i + 1], 0);
        }
      });
      // Coalesce triangles of the same finish so each shell needs only a few draw calls.
      let start = 0;
      batches.forEach((points, index) => {
        if (points.length) geometry.addGroup(start, points.length / 3, index);
        start += points.length / 3;
      });
      geometry.setAttribute('position', new T.Float32BufferAttribute(batches.flat(), 3));
      geometry.computeVertexNormals();
      return part(geometry, finishes);
    }

    function body(profile, finishes, choose, sides = 8) {
      const rows = profile.map(([z, rx, ry, cy]) => Array.from({ length: sides }, (_, i) => {
        const a = (i + .5) * Math.PI * 2 / sides;
        return [Math.cos(a) * rx, cy + Math.sin(a) * ry, z];
      }));
      return shell(rows, finishes, choose);
    }
    body([[-4.2,.13,.16,.12], [-3.35,.3,.28,.06], [-1.55,.63,.56,.04], [-.43,.79,.72,.02],
      [1.65,.78,.68,0], [2.33,.64,.61,0], [2.68,.49,.47,0]], [enamel, cream, trim], (r, i) => i === 1 || i === 5 ? 1 : i > 4 && i < 7 && r > 3 ? 2 : 0);
    body([[-1.65,.47,.16,.42], [-1.1,.61,.45,.56], [-.62,.62,.5,.59], [.44,.59,.48,.58], [.96,.44,.29,.48]],
      [glass, glassLight], (r, i) => i === 1 || i === 2 ? 1 : 0, 6);
    body([[-.69,.626,.51,.59], [-.61,.627,.51,.59]], [cream], () => 0, 6);
    body([[2.68,.49,.47,0], [2.85,.35,.35,0], [3.08,.11,.11,0]], [metal]);

    function wing(side, spec, finishes, tail = false) {
      const rows = spec.map(([x, y, leading, trailing, thick]) => [
        [side * x, y, leading], [side * x, y + thick, leading * .72 + trailing * .28],
        [side * x, y + .14 * thick, trailing], [side * x, y - .55 * thick, leading * .64 + trailing * .36],
      ]);
      shell(rows, finishes, (r, i) => tail ? (i < 2 && r < rows.length - 1 ? 1 : 0) : r === rows.length - 2 ? 1 : r === rows.length - 1 ? 2 : i < 2 ? 0 : 3);
    }
    for (const side of [-1, 1]) {
      wing(side, [[.38,.03,1.13,-1.42,.26], [3.63,.18,.87,-1.12,.21], [4.36,.23,.77,-1.05,.18],
        [5.64,.27,.52,-.91,.12], [5.98,.28,.14,-.61,.08]], [cream, white, enamel, enamel]);
      wing(side, [[.04,.19,-2.72,-4.04,.13], [1.66,.27,-3.1,-4.01,.12], [2.07,.29,-3.43,-3.96,.07]], [enamel, cream], true);
      const leg = part(new T.CylinderGeometry(.055, .07, 1.7, 6), metal, side * .92, -.97, -.12);
      leg.rotation.z = side * .26;
      const wheel = part(new T.CylinderGeometry(.34, .34, .22, 12), rubber, side * 1.14, -1.74, -.12);
      wheel.rotation.z = Math.PI / 2;
      part(new T.SphereGeometry(.084, 8, 5), new T.MeshBasicMaterial({ color: color(side < 0 ? '#ff634d' : '#85ffe1') }), side * 5.94, .28, -.09);
    }
    shell([[[.15,.21,-2.67],[0,.21,-2.44],[-.15,.21,-2.67],[0,.21,-4.17]],
      [[.065,1.57,-3.49],[0,1.57,-3.31],[-.065,1.57,-3.49],[0,1.54,-4.15]],
      [[.034,1.86,-3.82],[0,1.86,-3.67],[-.034,1.86,-3.82],[0,1.78,-4.12]]], [enamel, cream], r => r === 2 ? 1 : 0);
    part(new T.CylinderGeometry(.044, .05, .65, 6), metal, 0, -.4, -3.49).rotation.x = -.35;
    part(new T.CylinderGeometry(.16, .16, .11, 8), rubber, 0, -.71, -3.61).rotation.z = Math.PI / 2;

    const prop = new T.Group(); prop.position.z = -2.88; rig.add(prop);
    for (let i = 0; i < 3; i++) {
      const pivot = new T.Group(); pivot.rotation.z = i * Math.PI * 2 / 3; prop.add(pivot);
      const blade = part(new T.BoxGeometry(.16, 1.33, .065), trim, 0, .89, 0, pivot);
      blade.rotation.z = .16;
      part(new T.BoxGeometry(.13, .19, .069), cream, -.12, 1.46, 0, pivot);
    }
    const blur = part(new T.RingGeometry(1.34, 1.55, 48), new T.MeshBasicMaterial({ color: color('#fff2cc'),
      opacity: .19, transparent: true, depthWrite: false, side: T.DoubleSide }), 0, 0, 2.87);
    return { rig, update(p) {
      rig.visible = p.view !== 'cockpit';
      rig.position.set(p.x, p.y, -p.z);
      rig.rotation.set(p.pitch, -p.heading, -p.bank, 'YXZ');
      prop.rotation.z = p.elapsed * 42;
      blur.visible = p.throttle > .12;
    } };
  }

  Sky.aircraft3d = { create };
})();
