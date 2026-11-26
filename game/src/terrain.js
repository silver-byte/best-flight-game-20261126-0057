(() => {
  const { course, smooth, mix, clamp } = Sky;
  function createTerrain(seed) {
    const noise = (i, salt = 0) => {
      let h = Math.imul(i ^ (seed + salt * 8191), 0x45d9f3b);
      h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    function center(z) {
      const envelope = smooth(230, 620, z) * (1 - smooth(2430, 2890, z));
      return envelope * (145 * Math.sin((z - 390) / 286) + 28 * Math.sin(z / 151));
    }
    function river(z) {
      return center(z) + mix(-174, -21, smooth(355, 680, z)) - 156 * smooth(2590, 2970, z)
        + 16 * Math.sin(z / 111);
    }
    function section(z) {
      const inlet = smooth(310, 670, z) * (1 - smooth(2600, 2990, z));
      const coastal = 0.08 + 0.92 * smooth(-160, 360, z);
      const x = center(z);
      const left = x - mix(244, 105, inlet) + 19 * Math.sin(z / 111);
      const right = x + mix(154, 112, inlet) + 24 * Math.sin(z / 128);
      const ridge = (side) => {
        const scale = side === 0 ? coastal * mix(0.28, 1, inlet) : coastal * mix(0.68, 1, inlet);
        return scale * (157 + 42 * Math.sin(z / 169 + side * 1.7) + 25 * Math.cos(z / 73 + side * 2));
      };
      return { z, left, right, lh: ridge(0), rh: ridge(1), r: river(z), width: 15 + 5 * Math.sin(z / 85) };
    }
    function ridgeHeight(d, h, z) {
      if (d <= 0) return 0;
      const shelves = [[0, 0], [19, .13], [40, .33], [65, .43], [92, .8], [116, 1], [151, .97], [225, .68], [390, .72], [720, .48]];
      for (let i = 1; i < shelves.length; i++) {
        const [b, v] = shelves[i], [a, u] = shelves[i - 1];
        if (d < b) return h * mix(u, v, (d - a) / (b - a));
      }
      return h * (.48 + .06 * Math.sin(z / 313));
    }
    function floor(x, s) {
      const d = Math.abs(x - s.r);
      return 1.1 + smooth(s.width, s.width + 33, d) * (5.9 + 1.55 * Math.sin(s.z * .018 + x * .023));
    }
    function runwayAt(x, z, margin = 0) {
      return [course.launch, course.recovery].find(r => z >= r.start - margin && z <= r.end + margin && Math.abs(x - r.x) <= r.width / 2 + margin);
    }
    function height(x, z) {
      const runway = runwayAt(x, z, 9);
      if (runway) return runway.level;
      const s = section(z);
      if (x < s.left && z < 540) return floor(x, s) * smooth(s.left - 45, s.left, x) + ridgeHeight(s.left - x, s.lh, z) * smooth(375, 620, z);
      return floor(x, s) + ridgeHeight(s.left - x, s.lh, z) + ridgeHeight(x - s.right, s.rh, z);
    }
    const rings = course.checkpoints.map(([z, y, radius, name], i) => ({
      z, x: center(z), y, radius, name, index: i,
      heading: Math.atan2(center(z + 13) - center(z - 13), 26),
    }));
    const finish = { x: 0, y: 16, z: course.threshold, radius: 24, heading: 0, name: 'Recovery airstrip' };
    return { noise, center, section, floor, height, runwayAt, rings, finish };
  }
  Sky.createTerrain = createTerrain;
})();
