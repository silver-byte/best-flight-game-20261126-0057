(() => {
  const { clamp, mix, smooth, course } = Sky;
  const T = THREE;
  const color = hex => new T.Color(hex).convertSRGBToLinear();
  const haze = () => color('#eac0a4');

  function surface(points, indices, material, colors) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    if (colors) geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return new T.Mesh(geometry, material);
  }

  function sky() {
    const material = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
      uniforms: {
        zenith: { value: color('#3e7f9b') }, horizon: { value: haze() },
        sunTint: { value: color('#ffce94') }, sun: { value: new T.Vector3(-.45, .17, -.88).normalize() },
      },
      vertexShader: `varying vec3 ray;
        void main() { ray = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec3 ray;
        uniform vec3 zenith, horizon, sunTint, sun;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.33, 289.17))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
        }
        void main() {
          vec3 d = normalize(ray);
          float up = max(0., d.y), light = max(0., dot(d, sun));
          vec3 rgb = mix(horizon, zenith, 1.-exp(-up*5.3));
          rgb = mix(rgb, sunTint, pow(light, 13.)*.62 + pow(light, 72.)*.24);
          float angle = atan(d.x,-d.z);
          vec2 uv = vec2(angle*8., up*34. + angle*.6);
          float cloud = noise(uv)*.7 + noise(uv*2.03+4.)*.3;
          cloud = smoothstep(.54,.86,cloud)*smoothstep(.025,.08,up)*(1.-smoothstep(.18,.54,up));
          rgb = mix(rgb, vec3(1.,.82,.66), cloud*.63);
          gl_FragColor = vec4(mix(rgb, vec3(1.,.94,.69), smoothstep(.99958,.99976,light)), 1.);
          #include <encodings_fragment>
        }`,
    });
    const dome = new T.Mesh(new T.SphereGeometry(3300, 32, 16), material);
    dome.renderOrder = -1;
    return dome;
  }

  // Use surveyed rows of the same collision heightfield, with tighter samples on the riverbanks
  // and ledges than on the distant plateau. Small vertical detail is confined to the outer walls.
  function terrain(world) {
    const strata = ['#86554c', '#ad694e', '#d18a60', '#ad634b', '#e1a174', '#bb7454', '#98554b', '#d48b65', '#e1a67e'].map(color);
    const banks = ['#a68a61', '#bca373', '#a7a47b', '#6c8a78'].map(color);
    const ledges = [6, 13, 19, 27, 34, 40, 49, 56, 65, 72, 80, 86, 92, 99, 107, 116, 129, 151, 177, 205, 225, 270, 330, 390, 480, 590, 720, 960, 1360, 1850];
    const points = [], colors = [], indices = [];
    const tint = new T.Color();
    let cols = 0;
    for (let row = 0, z = -480; z <= 5280; z += 9, row++) {
      const s = world.section(z), inner = [s.left, s.right];
      const riverLeft = clamp(s.r - s.width - 16, s.left, s.right);
      const riverRight = clamp(s.r + s.width + 16, s.left, s.right);
      const span = [...ledges.slice().reverse().map(d => s.left - d)];
      for (let i = 0; i < 9; i++) span.push(mix(s.left, riverLeft, i / 9));
      for (let i = 0; i < 12; i++) span.push(mix(riverLeft, riverRight, i / 12));
      for (let i = 0; i < 9; i++) span.push(mix(riverRight, s.right, i / 9));
      span.push(s.right, ...ledges.map(d => s.right + d));
      cols = span.length;
      for (let i = 0; i < cols; i++) {
        const x = span[i], d = Math.max(inner[0] - x, x - inner[1], 0);
        const noise = world.noise(row * cols + i, 5);
        const dz = i === 0 || i === cols - 1 || !row ? 0 : (noise - .5) * 5;
        const y = world.height(x, z + dz);
        const detail = smooth(0, 65, d) * (3.5 * Math.sin(z * .054 + x * .22) + 3.7 * (noise - .5));
        points.push(x, y + detail, -z - dz);
        if (d > 0) {
          const fold = Math.sin(z * .011 + x * .009) * 3 + Math.sin(z * .037 + x * .018) * 1.2;
          const layer = Math.max(0, (y + fold) * .105);
          const band = Math.floor(layer);
          tint.copy(strata[band % strata.length]).lerp(strata[(band + 1) % strata.length], smooth(.38, .86, layer - band));
          tint.lerp(banks[0], 1 - smooth(0, 19, d));
        } else {
          const wet = 1 - smooth(s.width * .64, s.width + 27, Math.abs(x - s.r));
          tint.copy(banks[0]).lerp(banks[1], .5 + .5 * Math.sin(z * .017 + x * .035));
          tint.lerp(banks[2], wet * .62).lerp(banks[3], wet * .83);
        }
        tint.multiplyScalar(.87 + noise * .25);
        colors.push(tint.r, tint.g, tint.b);
        if (row && i) {
          const a = (row - 1) * cols + i - 1, b = a + 1, c = a + cols, e = c + 1;
          if ((row + i) % 2) indices.push(a, b, c, b, e, c);
          else indices.push(a, b, e, a, e, c);
        }
      }
    }
    return surface(points, indices, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }), colors);
  }

  function river(world) {
    const points = [], indices = [], uv = [];
    for (let j = 0, z = -480; z <= 3730; j++, z += 6) {
      const s = world.section(z), width = s.width * .98;
      points.push(s.r - width, 1.52, -z, s.r + width, 1.52, -z);
      uv.push(0, z, 1, z);
      const a = j * 2;
      if (j) indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
    }
    const material = new T.ShaderMaterial({ fog: true,
      uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), time: { value: 0 },
        deep: { value: color('#176e75') }, shore: { value: color('#529b94') }, horizon: { value: haze() },
      },
      vertexShader: `varying vec2 water; varying vec3 point;
        #include <fog_pars_vertex>
        void main() {
          water = uv; point = position;
          vec4 mvPosition = modelViewMatrix * vec4(position,1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `varying vec2 water; varying vec3 point;
        uniform float time; uniform vec3 deep, shore, horizon;
        #include <fog_pars_fragment>
        void main() {
          vec3 viewDir = normalize(cameraPosition - point);
          float wave = sin(water.y*2.4 + sin(point.x*.61 + water.y*.096)*1.1 + time*1.8);
          float crossWave = sin(water.y*1.28 - point.x*.26 - time*1.1);
          float edge = smoothstep(.58,1.,abs(2.*water.x-1.));
          float glint = smoothstep(.58,1.,wave*.63 + crossWave*.37);
          float grazing = pow(1.-clamp(viewDir.y,0.,1.), 4.);
          vec3 rgb = mix(deep, shore, edge*.82 + glint*.15);
          rgb = mix(rgb, horizon, grazing*(.23 + glint*.53) + glint*.10);
          gl_FragColor = vec4(rgb, 1.);
          #include <encodings_fragment>
          #include <fog_fragment>
        }`,
    });
    const mesh = surface(points, indices, material);
    mesh.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    return mesh;
  }

  function airstrip(runway, threshold) {
    const group = new T.Group();
    const asphalt = new T.MeshStandardMaterial({ color: color('#4e4c4d') });
    const paint = new T.MeshBasicMaterial({ color: color('#f0d8ab') });
    const shoulder = new T.MeshStandardMaterial({ color: color('#a68463') });
    function mark(x, z, width, len, dy, material) {
      const mesh = new T.Mesh(new T.PlaneGeometry(width, len), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(runway.x + x, runway.level + dy, -z - len / 2);
      group.add(mesh);
    }
    const len = runway.end - runway.start;
    mark(0, runway.start, runway.width + 6, len, .48, shoulder);
    mark(0, runway.start, runway.width, len, .52, asphalt);
    for (const side of [-1, 1]) mark(side * (runway.width / 2 - 2), runway.start, .8, len, .57, paint);
    for (let z = runway.start + 10; z < runway.end - 18; z += 36) mark(0, z, 1, 16, .57, paint);
    for (let i = -4; i <= 4; i++) if (i) mark(i * 3.4, threshold, 1.65, 12, .57, paint);
    return group;
  }

  function scree(world) {
    const rocks = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0),
      new T.MeshStandardMaterial({ flatShading: true, roughness: 1 }), 880);
    const pose = new T.Object3D(), tintA = color('#a26e52'), tintB = color('#e2a974'), tint = new T.Color();
    for (let i = 0; i < rocks.count; i++) {
      const z = 350 + world.noise(i, 11) * 2650, s = world.section(z);
      const x = i % 2 ? s.left + world.noise(i, 12) * 18 - 5 : s.right - world.noise(i, 12) * 18 + 5;
      const size = .7 + world.noise(i, 16) ** 3 * 6.1;
      pose.position.set(x, world.height(x, z) + size * .13, -z);
      pose.scale.set(size, size * (.48 + world.noise(i, 14) * .65), size * .78);
      pose.rotation.set(.2, world.noise(i, 13) * 6.28, -.26);
      pose.updateMatrix(); rocks.setMatrixAt(i, pose.matrix);
      rocks.setColorAt(i, tint.copy(tintA).lerp(tintB, world.noise(i, 15)));
    }
    return rocks;
  }

  function create(scene, world) {
    const dome = sky(), water = river(world);
    scene.fog = new T.FogExp2(haze(), .00127);
    scene.add(dome, terrain(world), water, scree(world), airstrip(course.launch, 109), airstrip(course.recovery, course.threshold));
    return { update(camera, p) { dome.position.copy(camera.position); water.material.uniforms.time.value = p.elapsed; } };
  }
  Sky.scenery3d = { create, color };
})();
