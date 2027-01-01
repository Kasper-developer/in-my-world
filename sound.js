// Музыка: mp3 из CONFIG.music.src, а без него тихая «музыкальная шкатулка», созданная на лету.
export function makeSound(cfg) {
  let ctx, out, audio, timer, step = 0, next = 0, on = false;
  const V = cfg.volume ?? .5;
  const chords = [[45, 57, 60, 64, 69, 72], [41, 53, 60, 65, 69, 76], [48, 55, 60, 64, 67, 76], [43, 55, 59, 62, 67, 74]];
  const order = [1, 3, 4, 5, 4, 3, 2, 4];
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function tone(f, t, len, vol, type) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (type === 'sine' ? .012 : .9)); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(out.in); o.start(t); o.stop(t + len + .05);
  }
  function tick() {
    while (next < ctx.currentTime + .6) {
      const c = chords[(step >> 3) % 4], k = step % 8;
      if (!k) { tone(hz(c[0]), next, 4.6, .11, 'triangle'); tone(hz(c[2]), next, 4.6, .03, 'triangle'); }
      if (!(k === 7 && step % 16 > 8)) { const f = hz(c[order[k]] + (step % 32 > 23 && k > 3 ? 12 : 0)), v = .1 + Math.random() * .03; tone(f, next, 2.4, v, 'sine'); tone(f * 2.001, next, 1.1, v * .22, 'sine'); }
      next += .46 + (k === 7 ? .05 : 0); step++;
    }
  }
  function synth() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const master = ctx.createGain(), wet = ctx.createGain(), conv = ctx.createConvolver(), inp = ctx.createGain();
    const n = ctx.sampleRate * 2.6, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
    conv.buffer = b; wet.gain.value = .55; master.gain.value = 0;
    inp.connect(master); inp.connect(conv).connect(wet).connect(master); master.connect(ctx.destination); out = { in: inp, master };
  }
  const api = {
    get on() { return on; },
    async set(v) {
      on = v;
      try {
        if (cfg.src) {
          if (!audio) { audio = new Audio(cfg.src); audio.loop = true; audio.volume = V; }
          v ? await audio.play() : audio.pause();
        } else {
          if (!ctx) { if (!v) return; synth(); }
          if (v) { ctx.resume(); next = ctx.currentTime + .1; clearInterval(timer); timer = setInterval(tick, 150); } else clearInterval(timer);
          out.master.gain.cancelScheduledValues(0); out.master.gain.setTargetAtTime(v ? V : 0, ctx.currentTime, v ? 1.2 : .25);
        }
      } catch (e) { on = false; }
      return on;
    }
  };
  let was; document.addEventListener('visibilitychange', () => { if (document.hidden) { was = on; if (on) api.set(false); } else if (was) api.set(true); });
  return api;
}
