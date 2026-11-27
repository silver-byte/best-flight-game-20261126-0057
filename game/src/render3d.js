(() => {
  const T = THREE;
  const { clamp } = Sky;

  function makeGate(ring, recovery = false) {
    const { color } = Sky.scenery3d;
    const group = new T.Group();
    const arc = recovery ? Math.PI : Math.PI * 2;
    const hoop = new T.Mesh(new T.TorusGeometry(ring.radius, .84, 10, 80, arc), new T.MeshStandardMaterial({
      color: color('#fff1c8'), emissive: color('#ffab59'), emissiveIntensity: .65, roughness: .31,
    }));
    const halo = new T.Mesh(new T.TorusGeometry(ring.radius, 2.65, 10, 80, arc), new T.MeshBasicMaterial({
      color: color('#44ffda'), transparent: true, opacity: .21, blending: T.AdditiveBlending, depthWrite: false,
    }));
    const markers = new T.Group();
    const markerMaterial = new T.MeshBasicMaterial({ color: color('#caffef') });
    for (let i = 0; i < (recovery ? 4 : 8); i++) {
      const tick = new T.Mesh(new T.TorusGeometry(ring.radius + 2.75, .31, 5, 8, .38), markerMaterial);
      tick.rotation.z = i * Math.PI / 4 + .19;
      markers.add(tick);
    }
    group.position.set(ring.x, ring.y, -ring.z);
    group.rotation.y = -ring.heading;
    group.add(hoop, halo, markers);
    const mint = color('#bcfff1'), turquoise = color('#54ffdc');
    const amber = color('#ffc97b'), ember = color('#d47d33');
    return { group, update(visible, active, time) {
      group.visible = visible;
      if (!visible) return;
      markers.visible = halo.visible = active;
      hoop.material.color.copy(active ? mint : amber);
      hoop.material.emissive.copy(active ? turquoise : ember);
      hoop.material.emissiveIntensity = active ? .95 : .48;
      halo.material.opacity = .20 + Math.sin(time * 4.5) * .048;
    } };
  }

  function makeShadow(world) {
    const geometry = new T.PlaneGeometry(2, 2, 8, 8);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.getAttribute('position');
    const material = new T.ShaderMaterial({ transparent: true, depthWrite: false,
      uniforms: { strength: { value: .5 } },
      vertexShader: `varying vec2 mask; void main() {
        mask = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `varying vec2 mask; uniform float strength; void main() {
        gl_FragColor = vec4(.083,.074,.071, (1.-smoothstep(.09,1.,length(mask)))*strength);
      }`,
    });
    const mesh = new T.Mesh(geometry, material);
    const base = positions.array.slice();
    mesh.frustumCulled = false;
    return { mesh, update(p) {
      const height = Math.max(0, p.y - world.height(p.x, p.z));
      const x = p.x + 3 + height * .24, z = p.z + 8 - height * .08;
      const rx = 6.2 + height * .055, rz = 4 + height * .044;
      for (let i = 0; i < positions.count; i++) {
        const sx = x + base[i * 3] * rx, sz = z - base[i * 3 + 2] * rz;
        positions.setXYZ(i, sx, Math.max(1.53, world.height(sx, sz)) + .75, -sz);
      }
      positions.needsUpdate = true;
      material.uniforms.strength.value = clamp(.65 - height * .0038, .20, .65);
      mesh.visible = p.view !== 'cockpit';
    } };
  }

  function create(world) {
    const canvas = document.createElement('canvas');
    canvas.className = 'flight-world-3d';
    canvas.setAttribute('aria-hidden', 'true');
    // Probe first so unsupported browsers can use the original Canvas renderer without Three logging an error.
    const options = { antialias: true, alpha: false, powerPreference: 'high-performance' };
    const context = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
    if (!context) throw new Error('No WebGL context');
    const renderer = new T.WebGLRenderer({ canvas, context, ...options });
    renderer.outputEncoding = T.sRGBEncoding;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(44, 1, .27, 3600);
    const scenery = Sky.scenery3d.create(scene, world);
    const plane = Sky.aircraft3d.create(), shadow = makeShadow(world);
    const gates = world.rings.map(r => makeGate(r)), finish = makeGate(world.finish, true);
    const { color } = Sky.scenery3d;
    const sun = new T.DirectionalLight(color('#fff2df'), 1.26);
    sun.position.set(-540, 740, -355);
    const fill = new T.HemisphereLight(color('#d6ebf3'), color('#ba7759'), .96);
    scene.add(plane.rig, shadow.mesh, sun, fill, ...gates.map(gate => gate.group), finish.group);

    let w, h, focal;
    const point = new T.Vector3();
    function project([x, y, z]) {
      point.set(x, y, -z).applyMatrix4(camera.matrixWorldInverse);
      const depth = -point.z;
      if (depth < 2) return null;
      point.applyMatrix4(camera.projectionMatrix);
      return [(1 + point.x) * w / 2, (1 - point.y) * h / 2, depth];
    }
    return { canvas, resize(width, height, ratio) {
      w = width; h = height; focal = Math.max(h * 1.25, w * .45);
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = T.MathUtils.radToDeg(2 * Math.atan(h / (2 * focal)));
    }, paintWorld(p) {
      const cockpit = p.view === 'cockpit';
      const back = cockpit ? 0 : 24;
      const up = cockpit ? 1.3 : 6.2;
      const side = cockpit ? 0 : -2.1;
      const sin = Math.sin(p.heading), cos = Math.cos(p.heading);
      camera.position.set(p.x - sin * back + cos * side, p.y + up, -p.z + cos * back + sin * side);
      camera.rotation.set(cockpit ? p.pitch * .83 : -.065 + p.pitch * .3, -p.heading - (cockpit ? 0 : .059), p.bank * (cockpit ? .72 : .23), 'YXZ');
      camera.updateProjectionMatrix();
      // Match the original vertical framing, with the plane just below the center of the HUD.
      camera.projectionMatrix.elements[9] = 2 * (cockpit ? .39 : .434) - 1;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      scenery.update(camera, p);
      plane.update(p);
      shadow.update(p);
      gates.forEach((gate, i) => gate.update(i >= p.ring, i === p.ring, p.elapsed));
      finish.update(p.status === 'flying' && p.ring === gates.length, true, p.elapsed);
      renderer.render(scene, camera);
      return { focal, project };
    } };
  }

  Sky.render3d = { create };
})();
