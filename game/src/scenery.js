(() => {
  const { clamp, mix, smooth, course } = Sky;
  const { face, faceLocal } = Sky.camera;
  const { terrainTint, cloudShade, paintDustSheet } = Sky.atmosphere;
  const ledges = [0, 11, 19, 29, 40, 54, 65, 75, 85, 92, 104, 116, 151, 195, 225, 310, 390, 560, 720, 1200];
  const stone = [
    [132,102,81], [158,104,76], [179,109,74], [146,79,63], [208,136,87], [182,99,66],
    [145,76,62], [195,109,76], [222,149,98], [165,83,62], [201,125,85], [214,159,111],
    [161,107,87], [129,82,73], [153,99,81], [169,104,86], [121,76,75], [135,82,78], [114,77,75],
  ];
  const riverbanks = [[166,134,93], [127,120,71], [82,123,95], [83,143,122], [36,103,113],
    [46,130,130], [77,141,119], [99,127,95], [139,127,86], [167,129,86]];
  const marks = { '0': ['111','101','101','101','111'], '9': ['111','101','111','001','111'] };
  const rowMemo = new WeakMap();

  function landscapeRow(terrain, z) {
    let cache = rowMemo.get(terrain);
    if (!cache) { cache = new Map(); rowMemo.set(terrain, cache); }
    if (cache.has(z)) return cache.get(z);
    if (cache.size >= 460) cache.delete(cache.keys().next().value);
    const s = terrain.section(z), sea = 1 - smooth(330, 570, z);
    const leftBank = Math.max(s.left, s.r - s.width - 20);
    const rightBank = Math.min(s.right, s.r + s.width + 19);
    const low = [s.left, mix(s.left,leftBank,.52), leftBank, Math.max(leftBank,s.r - s.width - 5),
      Math.max(leftBank,s.r - s.width), s.r, Math.min(rightBank,s.r + s.width),
      Math.min(rightBank,s.r + s.width + 5), rightBank, mix(rightBank,s.right,.52), s.right];
    const strata = (side, edge) => ledges.slice(1).map((d, i) => {
      const phase = side * 1.6 + i * .397;
      const spine = smooth(8, 84, d) * (.62 * Math.sin(z / 38 + phase) + .24 * Math.sin(z / 17 + phase) + .14 * Math.sin(z / 8.7 - phase));
      const x = edge + side * (d + spine * (i < 12 ? 8 : 13));
      return [x, terrain.height(x, z), z];
    });
    const points = [...strata(-1,s.left).reverse(), ...low.map(x => [x, terrain.height(x,z), z]), ...strata(1,s.right)];
    const row = { points, section: s, sea };
    cache.set(z, row);
    return row;
  }

  function paintStrata(ctx, cam, terrain, a, b, row, far, near, distant, tone, fog, elapsed) {
    const A = row.points, B = far.points;
    const shelf = stone.length, riverEnd = shelf + riverbanks.length;
    const id = Math.floor(a / 14);
    for (let i = 0; i < A.length - 1; i++) {
      const quad = [near[i], near[i+1], distant[i+1], distant[i]];
      if (quad.every(v => v[2] < 2 || Math.abs(v[0]) > v[2] * 1.46)
        && (quad.every(v => v[0] > 0) || quad.every(v => v[0] < 0))) continue;
      const water = i < shelf && row.sea > .02 || i === shelf + 4 || i === shelf + 5;
      const cliff = i < shelf || i >= riverEnd;
      const material = cliff ? stone[i < shelf ? shelf - 1 - i : i - riverEnd] : riverbanks[i - shelf];
      const x = (A[i][0] + A[i+1][0] + B[i][0] + B[i+1][0]) * .25;
      const bankLight = i < shelf ? -18 : i >= riverEnd ? 12 : 0;
      const shade = cloudShade(x, (a + b) / 2, elapsed) * (water ? .39 : 1);
      const variation = (terrain.noise(id, i + 3) - .5) * (cliff ? 16 : 11) + Math.sin(a * .045 + i * .26) * 4;
      const color = water ? material.map((v, k) => mix(v, tone.water[k], i < shelf ? row.sea : .67)) : material;
      const light = shade + variation + bankLight * (1 - (i < shelf ? row.sea : 0));
      faceLocal(ctx, cam, quad, terrainTint(color, light, fog, tone), true);
      // Dark slip faces interrupt the long bands without burying their continuous horizontal grain.
      if (cliff && !water && fog < .58 && i % 3 !== 0 && (id + i) % 3 !== 0) {
        const [p, q, r, s] = quad;
        const slice = .24 + terrain.noise(id, 93 + i) * .52;
        const m = q.map((v,k) => mix(v, r[k], slice));
        faceLocal(ctx, cam, [p, m, r, s], terrainTint(color, light - (i < shelf ? 12 : 8), fog, tone));
      }
    }
  }

  function reflectionStreaks(ctx, cam, terrain, a, b, tone, fog, elapsed) {
    if (fog > .62 || b < cam.eye.z - 70) return;
    const s = terrain.section((a + b) * .5), id = Math.floor(a / 14);
    ctx.save();
    for (let i = 0; i < (a < 430 ? 6 : 4); i++) {
      const n = terrain.noise(id,i+37), z = mix(a+2,b-3,n);
      const sea = i >= 4, x = sea ? s.left - 52 - (i - 4 + n) * 120 : s.r + (n - .5) * s.width * 1.35;
      const w = sea ? 29 + n * 39 : 2.3 + n * 8.5;
      const y = terrain.height(x,z) + .46;
      ctx.globalAlpha = (1 - fog) * (.26 + .22 * Math.sin(z * .044 - elapsed * 1.3 + i)) * (i === 0 ? 1.28 : .82);
      face(ctx, cam, [[x-w,y,z],[x+w*.57,y,z-.32],[x+w,y,z+.76],[x-w*.64,y,z+1.26]], i % 3 === 0 ? tone.gleam : '#c0e7d2');
    }
    ctx.restore();
  }

  function groundQuad(ctx, cam, x, z, w, len, y, color) {
    face(ctx, cam, [[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y,z+len],[x-w/2,y,z+len]], color);
  }
  function runwaySegment(ctx, cam, runway, a, b, fog, tone, recovery) {
    const z = Math.max(a, runway.start), end = Math.min(b, runway.end), len = end-z;
    if (len <= 0) return;
    const { x, level: y, width } = runway;
    const color = (rgb, n = 0) => terrainTint(rgb, n, fog * .86, tone);
    groundQuad(ctx, cam, x,z,width+13,len,y+.055,color([136,101,73]));
    groundQuad(ctx, cam, x,z,width,len,y+.15,color([49,55,61],Math.sin(a)*1.5));
    const mark = (x0,start,w,h,rgb) => {
      const from = Math.max(z,start), till = Math.min(end,start+h);
      if (till > from) groundQuad(ctx,cam,x0,from,w,till-from,y+.24,color(rgb));
    };
    const ivory = [236,224,187], beacon = recovery ? [106,246,218] : [252,173,80];
    for (const side of [-1,1]) groundQuad(ctx,cam,x+side*(width/2-2.1),z,.95,len,y+.19,color([211,174,113]));
    for (let m = Math.floor(z/37)*37; m < end; m += 37) {
      mark(x,m,1.45,18,ivory);
      for (const side of [-1,1]) {
        mark(x+side*(width/2+1.4),m+6,2.05,3.6,beacon);
        mark(x+side*12,m+11,.8,4,[122,125,119]);
      }
    }
    const line = recovery ? course.threshold : 109;
    for (let i=-4; i<=4; i++) if (i) mark(x+i*3.7,line,2.0,14,ivory);
    for (const side of [-1,1]) mark(x+side*11,line+29,3.2,18,ivory);
    [...runway.code].forEach((digit,d) => marks[digit].forEach((row,r) => {
      for (let c=0; c<3; c++) if (row[c] === '1') mark(x+(d-.5)*5.5+(c-1)*1.48,line+18+(4-r)*1.87,1.51,1.94,ivory);
    }));
  }

  function paintHangar(ctx, cam, terrain, x, z, width, length, tone, fog) {
    const y = terrain.height(x,z)+.15, side = width/2, eave = y+7.5, ridge = y+11.7;
    const corners = zz => [[x-side,y,zz],[x+side,y,zz],[x+side,eave,zz],[x,ridge,zz],[x-side,eave,zz]];
    const front = corners(z), rear = corners(z+length);
    const patch = (v,rgb,n) => face(ctx, cam, v, terrainTint(rgb,n,fog,tone));
    patch([front[1],rear[1],rear[2],front[2]],[104,124,118],-9);
    patch([front[0],rear[0],rear[4],front[4]],[102,134,130],4);
    patch([front[4],front[3],rear[3],rear[4]],[95,155,151],10);
    patch([front[3],front[2],rear[2],rear[3]],[65,122,127],-9);
    patch(front,[147,146,121],-1);
    patch([[x-side*.68,y,z-.1],[x+side*.68,y,z-.1],[x+side*.68,y+6,z-.1],[x-side*.68,y+6,z-.1]],[47,76,80],0);
    patch([[x-side*.76,y+6,z-.15],[x+side*.76,y+6,z-.15],[x+side*.76,y+6.8,z-.15],[x-side*.76,y+6.8,z-.15]],[226,183,105],0);
  }

  function paintLandscape(ctx, cam, p, terrain, tone, paintGates, duskShot) {
    const start = Math.floor((cam.eye.z - 152) / 14) * 14, cuts = [start];
    while (cuts.at(-1) < p.z + 3150) {
      const z = cuts.at(-1), offset = z - p.z;
      cuts.push(z + (offset < 390 ? 14 : offset < 1080 ? 28 : 56));
    }
    let far = landscapeRow(terrain,cuts.at(-1)), distant = far.points.map(cam.local);
    const airfield = [[45,3225,24,29],[79,3266,32,32],[-75,3335,26,28]];
    for (let i=cuts.length-2; i>=0; i--) {
      const a = cuts[i], b = cuts[i+1], row = landscapeRow(terrain,a);
      const distance = Math.max(0,(a+b)*.5-p.z);
      const fog = clamp(1 - Math.exp(-distance * (duskShot ? .00117 : .00087)), 0, .94);
      const near = row.points.map(cam.local);
      paintStrata(ctx,cam,terrain,a,b,row,far,near,distant,tone,fog,p.elapsed);
      reflectionStreaks(ctx,cam,terrain,a,b,tone,fog,p.elapsed);
      runwaySegment(ctx,cam,course.launch,a,b,fog,tone,false);
      runwaySegment(ctx,cam,course.recovery,a,b,fog,tone,true);
      for (const [x,z,w,l] of airfield) if (z >= a && z < b) paintHangar(ctx,cam,terrain,x,z,w,l,tone,fog);
      const dustSpacing = duskShot ? 119 : 208;
      const dust = Math.floor((a - p.elapsed * 1.37) / dustSpacing + 1) * dustSpacing + p.elapsed * 1.37;
      if (dust < b && distance < 1700) paintDustSheet(ctx,cam,terrain,dust,tone,duskShot);
      paintGates(a,b);
      far = row; distant = near;
    }
  }
  Sky.scenery = { paintLandscape };
})();
