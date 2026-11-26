globalThis.Sky = (() => {
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, n) => { const t = clamp((n - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const course = {
    zStart: 22, launch: { x: 0, start: -115, end: 390, width: 42, level: 7, code: '09' },
    recovery: { x: 0, start: 2950, end: 3460, width: 48, level: 7, code: '09' },
    threshold: 3060,
    checkpoints: [
      [470, 44, 28, 'Salt Gate'], [755, 76, 29, 'Osprey Bend'], [1055, 97, 28, 'Copper Narrows'],
      [1360, 83, 27, 'Split Mesa'], [1675, 58, 26, 'River Drop'], [1975, 76, 28, 'Sun Shelf'],
      [2265, 71, 27, 'Needle Turn'], [2575, 48, 28, 'Juniper Exit'],
    ],
  };
  const physics = {
    step: 1 / 120, rotation: 36, trim: 47, topSpeed: 79, approachMin: 30, approachMax: 49,
    time: 86, bonus: 4, gear: 2.6,
  };
  const palette = { fog: [234, 178, 146], warm: '#ffca78', ice: '#8af7e6', paper: '#fff0d4', ink: '#10282c' };
  return { clamp, mix, smooth, wrap, course, physics, palette };
})();
