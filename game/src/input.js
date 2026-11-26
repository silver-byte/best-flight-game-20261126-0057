(() => {
  function bindFlightInput(canvas, act) {
    const keys = new Set();
    let pointer = null;
    const bindings = { Enter: 'start', KeyR: 'retry', KeyC: 'camera', KeyM: 'audio' };
    const flightKeys = new Set(['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight']);
    function updatePointer(e) {
      const r = canvas.getBoundingClientRect();
      pointer = { x: (e.clientX - r.left) / r.width - .5, y: .48 - (e.clientY - r.top) / r.height };
    }
    window.addEventListener('keydown', e => {
      if (flightKeys.has(e.code) || bindings[e.code]) e.preventDefault();
      if (bindings[e.code] && !e.repeat) act(bindings[e.code]);
      if (flightKeys.has(e.code)) keys.add(e.code);
    });
    window.addEventListener('keyup', e => keys.delete(e.code));
    window.addEventListener('blur', () => { keys.clear(); pointer = null; });
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      if (act('click')) return;
      canvas.setPointerCapture(e.pointerId);
      updatePointer(e);
    });
    canvas.addEventListener('pointermove', e => { if (pointer) updatePointer(e); });
    for (const event of ['lostpointercapture', 'pointerup', 'pointercancel']) canvas.addEventListener(event, () => { pointer = null; });
    const axis = (pos, neg) => Number(pos.some(k => keys.has(k))) - Number(neg.some(k => keys.has(k)));
    return {
      get mousePilot() { return pointer !== null; },
      read: () => ({
        throttle: axis(['KeyW'], ['KeyS']),
        pitch: axis(['ArrowUp'], ['ArrowDown']) || (pointer ? Sky.clamp(pointer.y * 4, -1, 1) : 0),
        bank: axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']) || (pointer ? Sky.clamp(pointer.x * 4, -1, 1) : 0),
      }),
    };
  }
  Sky.bindFlightInput = bindFlightInput;
})();
