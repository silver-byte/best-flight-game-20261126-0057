(() => {
  const { clamp, mix, smooth, course } = Sky;
  const T = THREE;
  const color = hex => new T.Color(hex).convertSRGBToLinear();
  const day = {
    sky: ['#12487d', '#499db5', '#c59472', '#ffe1a1', '#d5ebed'],
    sun: [-.22, .36, .91], light: ['#fff1d5', 1.53, '#b1dcff', '#77463d', .95],
    fog: ['#8d8fa2', .00079], water: ['#06566a', '#198989', '#75c4d7'],
    strata: ['#894838', '#b55b38', '#da8750', '#ac4a38', '#eb9c61', '#9b4538', '#763c40', '#ca6f49', '#de9766'],
    banks: ['#95724a', '#b29a63', '#84976e', '#507567'], rocks: ['#8a4f3b', '#c78755'],
  };
  const dusk = {
    sky: ['#251f5d', '#83507f', '#db6c58', '#ffb35e', '#f5a293'],
    sun: [-.59, .21, -.82], light: ['#ffb67b', 2.1, '#a9b5ff', '#835368', 1.12],
    fog: ['#84677f', .00083], water: ['#194967', '#357781', '#c983a2'],
    strata: ['#824050', '#c46043', '#e1955b', '#a1434c', '#e89159', '#9f4c55', '#723951', '#cf6c55', '#bb755f'],
    banks: ['#876454', '#a08361', '#748375', '#446773'], rocks: ['#744858', '#bc775b'],
  };

  function surface(points, indices, material, colors) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    if (colors) geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return new T.Mesh(geometry, material);
  }

  function sky(palette) {
    const [top, mid, base, glow, cloud] = palette.sky.map(color);
    const material = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
      uniforms: {
        zenith: { value: top }, midSky: { value: mid }, horizon: { value: base },
        sunTint: { value: glow }, cloudTint: { value: cloud }, sun: { value: new T.Vector3(...palette.sun).normalize() },
      },
      vertexShader: `varying vec3 ray;
        void main() { ray = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec3 ray;
        uniform vec3 zenith, midSky, horizon, sunTint, cloudTint, sun;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.33, 289.17))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
        }
        void main() {
          vec3 d = normalize(ray);
          float up = max(0., d.y), light = max(0., dot(d, sun));
          vec3 rgb = mix(horizon, midSky, smoothstep(-.065,.16,d.y));
          rgb = mix(rgb, zenith, smoothstep(.06,.52,up));
          rgb = mix(rgb, sunTint, pow(light, 23.)*.4 + pow(light, 100.)*.28);
          float angle = atan(d.x,-d.z);
          vec2 uv = vec2(angle*8., up*34. + angle*.6);
          float cloud = noise(uv)*.7 + noise(uv*2.03+4.)*.3;
          cloud = smoothstep(.54,.86,cloud)*smoothstep(.025,.08,up)*(1.-smoothstep(.18,.54,up));
          rgb = mix(rgb, cloudTint, cloud*.57);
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
  function terrain(world, palette) {
    const strata = palette.strata.map(color), banks = palette.banks.map(color);
    const ledges = [6, 13, 19, 27, 34, 40, 49, 56, 65, 72, 80, 86, 92, 99, 107, 116, 129, 151, 177, 205, 225, 270, 330, 390, 480, 590, 720, 960, 1360, 1850];
    const group = new T.Group();
    const material = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
    let points = [], colors = [], indices = [];
    const tint = new T.Color();
    for (let row = 0, local = 0; row <= 640; row++, local++) {
      const z = -480 + row * 9;
      const s = world.section(z), inner = [s.left, s.right];
      const riverLeft = clamp(s.r - s.width - 16, s.left, s.right);
      const riverRight = clamp(s.r + s.width + 16, s.left, s.right);
      const span = [...ledges.slice().reverse().map(d => s.left - d)];
      for (let i = 0; i < 9; i++) span.push(mix(s.left, riverLeft, i / 9));
      for (let i = 0; i < 12; i++) span.push(mix(riverLeft, riverRight, i / 12));
      for (let i = 0; i < 9; i++) span.push(mix(riverRight, s.right, i / 9));
      span.push(s.right, ...ledges.map(d => s.right + d));
      const cols = span.length;
      for (let i = 0; i < cols; i++) {
        const x = span[i], d = Math.max(inner[0] - x, x - inner[1], 0);
        const noise = world.noise(row * cols + i, 5);
        const dz = d < 1 || i === 0 || i === cols - 1 ? 0 : (noise - .5) * 5;
        const y = world.height(x, z + dz);
        const detail = smooth(0, 65, d) * (3.5 * Math.sin(z * .054 + x * .22) + 3.7 * (noise - .5));
        points.push(x, y + detail, -z - dz);
        if (d > 0) {
          const fold = Math.sin(z * .011 + x * .009) * 3 + Math.sin(z * .037 + x * .018) * 1.2;
          const layer = Math.max(0, (y + fold) * .105);
          const band = Math.floor(layer);
          tint.copy(strata[band % strata.length]).lerp(strata[(band + 1) % strata.length], smooth(.38, .86, layer - band));
          tint.lerp(banks[0], 1 - smooth(0, 14, d));
          tint.multiplyScalar(.86 + .17 * Math.sin(z * .047 + x * .038) ** 2);
        } else {
          const wet = 1 - smooth(s.width * .64, s.width + 27, Math.abs(x - s.r));
          tint.copy(banks[0]).lerp(banks[1], .5 + .5 * Math.sin(z * .017 + x * .035));
          tint.lerp(banks[2], wet * .62).lerp(banks[3], wet * .83);
        }
        tint.multiplyScalar(.87 + noise * .25);
        colors.push(tint.r, tint.g, tint.b);
        if (local && i) {
          const a = (local - 1) * cols + i - 1, b = a + 1, c = a + cols, e = c + 1;
          if ((row + i) % 2) indices.push(a, b, c, b, e, c);
          else indices.push(a, b, e, a, e, c);
        }
      }
      if (local === 40) {
        group.add(surface(points, indices, material, colors));
        // Keep a common edge, so chunks can cull independently without visible seams.
        points = points.slice(-cols * 3); colors = colors.slice(-cols * 3); indices = []; local = 0;
      }
    }
    return group;
  }

  function river(world, palette) {
    const points = [], indices = [], uv = [];
    for (let j = 0, z = -480; z <= 3730; j++, z += 6) {
      const s = world.section(z), width = s.width * 1.07;
      points.push(s.r - width, 1.64, -z, s.r + width, 1.64, -z);
      uv.push(0, z, 1, z);
      const a = j * 2;
      if (j) indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
    }
    const [deep, shore, glimmer] = palette.water.map(color);
    const material = new T.ShaderMaterial({ fog: true,
      uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), time: { value: 0 },
        deep: { value: deep }, shore: { value: shore }, glimmer: { value: glimmer },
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
        uniform float time; uniform vec3 deep, shore, glimmer;
        #include <fog_pars_fragment>
        void main() {
          vec3 viewDir = normalize(cameraPosition - point);
          float wave = sin(water.y*2.4 + sin(point.x*.61 + water.y*.096)*1.1 + time*1.8);
          float crossWave = sin(water.y*1.28 - point.x*.26 - time*1.1);
          float edge = smoothstep(.58,1.,abs(2.*water.x-1.));
          float glint = smoothstep(.48,1.,wave*.63 + crossWave*.37);
          float grazing = pow(1.-clamp(viewDir.y,0.,1.), 4.);
          vec3 rgb = mix(deep, shore, edge*.58 + glint*.32);
          rgb = mix(rgb, glimmer, grazing*(.17 + glint*.47) + glint*.08);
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
    const asphalt = new T.MeshStandardMaterial({ color: color('#444953') });
    const paint = new T.MeshBasicMaterial({ color: color('#eee3c1') });
    const shoulder = new T.MeshStandardMaterial({ color: color('#927351') });
    const lamp = new T.MeshBasicMaterial({ color: color(runway === course.launch ? '#ffbf61' : '#96fce2') });
    const markings = new Map();
    function mark(x, z, width, len, dy, material) {
      if (!markings.has(material)) markings.set(material, { points: [], indices: [] });
      const { points, indices } = markings.get(material);
      const a = points.length / 3, left = runway.x + x - width / 2, right = left + width, y = runway.level + dy;
      points.push(left, y, -z, right, y, -z, left, y, -z - len, right, y, -z - len);
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const len = runway.end - runway.start;
    mark(0, runway.start, runway.width + 6, len, .48, shoulder);
    mark(0, runway.start, runway.width, len, .52, asphalt);
    for (const side of [-1, 1]) mark(side * (runway.width / 2 - 2), runway.start, .8, len, .57, paint);
    for (let z = runway.start + 10; z < runway.end - 18; z += 36) {
      if (z < threshold - 14 || z > threshold + 36) mark(0, z, 1, 16, .57, paint);
      for (const side of [-1, 1]) mark(side * (runway.width / 2 + 1.3), z + 5, 1.05, 1.5, .56, lamp);
    }
    for (let i = -4; i <= 4; i++) if (i) mark(i * 3.4, threshold, 1.65, 12, .57, paint);
    for (const [digit, cells] of ['111101101101111', '111101111001111'].entries()) {
      for (let i = 0; i < cells.length; i++) if (cells[i] === '1') {
        mark((digit - .5) * 5.6 + (i % 3 - 1) * 1.44, threshold + 26 - Math.floor(i / 3) * 1.75, 1.46, 1.77, .57, paint);
      }
    }
    for (const [material, { points, indices }] of markings) group.add(surface(points, indices, material));
    return group;
  }

  function hangars(world, runway, threshold) {
    const group = new T.Group();
    const mat = hex => new T.MeshStandardMaterial({ color: color(hex), flatShading: true });
    const wall = mat('#c59365'), roof = mat('#526d76'), door = mat('#354e56'), trim = mat('#e0bb7a'), footing = mat('#776857');
    function box(x, y, z, w, h, len, material) {
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, len), material);
      mesh.position.set(x, y, -z);
      group.add(mesh);
    }
    for (const [x, z, w, len, height] of [[52, threshold + 4, 24, 23, 8], [58, threshold + 49, 30, 27, 10], [37, threshold + 78, 9, 10, 4]]) {
      const y = world.height(x, z) - .65, overhang = w / 2 + .7, front = z - len / 2 - .55, rear = z + len / 2 + .55;
      box(x, y + height / 2, z, w, height, len, wall);
      box((x + runway.width / 2) / 2, y + .13, z - 8, x - runway.width / 2 + 11, .32, 29, footing);
      const top = y + height, rise = height * .31;
      group.add(surface([x - overhang, top, -front, x, top + rise, -front, x + overhang, top, -front,
        x - overhang, top, -rear, x, top + rise, -rear, x + overhang, top, -rear], [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4, 0, 2, 1, 3, 4, 5], roof));
      box(x, y + height * .41, z - len / 2 - .13, w * .77, height * .78, .25, door);
      box(x, y + height * .82, z - len / 2 - .34, w * .84, .32, .42, trim);
      for (const i of [-2, -1, 0, 1, 2]) box(x + i * w * .126, y + height * .41, z - len / 2 - .32, .16, height * .76, .1, trim);
    }
    return group;
  }

  function scree(world, palette) {
    const rocks = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0),
      new T.MeshStandardMaterial({ flatShading: true, roughness: 1 }), 880);
    const pose = new T.Object3D(), [tintA, tintB] = palette.rocks.map(color), tint = new T.Color();
    for (let i = 0; i < rocks.count; i++) {
      const z = 350 + (i + world.noise(i, 11)) / rocks.count * 2650, s = world.section(z);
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

  function create(scene, world, atDusk) {
    const palette = atDusk ? dusk : day;
    const dome = sky(palette), water = river(world, palette);
    const [sunTint, key, skyTint, groundTint, fill] = palette.light;
    const sunlight = new T.DirectionalLight(color(sunTint), key);
    sunlight.position.set(...palette.sun);
    scene.fog = new T.FogExp2(color(palette.fog[0]), palette.fog[1]);
    scene.add(sunlight, new T.HemisphereLight(color(skyTint), color(groundTint), fill), dome,
      terrain(world, palette), water, scree(world, palette),
      airstrip(course.launch, 109), hangars(world, course.launch, 109),
      airstrip(course.recovery, course.threshold), hangars(world, course.recovery, course.threshold));
    return { sun: sunlight.position, update(camera, p) { dome.position.copy(camera.position); water.material.uniforms.time.value = p.elapsed; } };
  }
  Sky.scenery3d = { create, color };
})();
