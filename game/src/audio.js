(() => {
  function flightAudio() {
    let context, engine, volume, master;
    let muted = true;
    function toggle() {
      try {
        if (!context) {
          const Audio = globalThis.AudioContext;
          if (!Audio) return;
          context = new Audio();
          engine = context.createOscillator(); engine.type = 'triangle';
          volume = context.createGain(); volume.gain.value = 0;
          const filter = context.createBiquadFilter(); filter.frequency.value = 145; filter.type = 'lowpass';
          master = context.createGain(); master.gain.value = 0;
          engine.connect(volume).connect(filter).connect(master).connect(context.destination);
          engine.start();
        }
        muted = !muted;
        if (!muted) context.resume().catch(() => {});
        master.gain.setTargetAtTime(muted ? 0 : .25, context.currentTime, .045);
      } catch { muted = true; }
    }
    function update(p, active) {
      if (muted || !context) return;
      const t = context.currentTime;
      engine.frequency.setTargetAtTime(37 + p.throttle * 58 + p.speed * .07, t, .14);
      volume.gain.setTargetAtTime(active ? .09 + p.throttle * .18 : 0, t, .15);
    }
    function signal(event) {
      if (muted || !context || !['ring', 'complete', 'crash'].includes(event)) return;
      const notes = event === 'ring' ? [659, 988] : event === 'complete' ? [523, 659, 784, 1047] : [196, 130];
      for (const [i, hz] of notes.entries()) {
        const tone = context.createOscillator(), envelope = context.createGain();
        const t = context.currentTime + i * .084;
        tone.frequency.value = hz;
        envelope.gain.setValueAtTime(.001, t);
        envelope.gain.exponentialRampToValueAtTime(.28, t + .027);
        envelope.gain.exponentialRampToValueAtTime(.001, t + .35);
        tone.connect(envelope).connect(master);
        tone.start(t); tone.stop(t + .37);
        tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
      }
    }
    return { toggle, update, signal, get muted() { return muted; } };
  }
  Sky.flightAudio = flightAudio;
})();
