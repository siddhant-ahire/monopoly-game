// Short, rising or falling cues. Amounts are cash changes, not asset values.
const cues = {
  start: [523, 659, 784, 1047],
  sell: [659, 988, 1319],
  mortgage: [330, 494, 659],
  repay: [659, 494, 330],
  buy: [880, 659, 440],
  upgrade: [784, 587, 392],
};

export function cashNotes(kind, rows, seat) {
  const row = seat == null ? rows[0] : rows.find((r) => r.i === seat);
  if (!row || row.to === row.from) return [];
  return cues[kind] ?? (row.to > row.from ? [784, 1175] : [440, 294]);
}

export function gameSounds() {
  let context, output, enabled = true;
  function unlock() {
    if (!enabled || !window.AudioContext) return;
    try {
      context ??= new AudioContext();
      if (!output) {
        output = context.createGain();
        output.connect(context.destination);
      }
      if (context.state !== "running") context.resume().catch(() => {});
    } catch {
      // Audio may be unavailable on this device. Keep the game playable.
      output = null;
    }
  }
  // Room events can arrive long after the user's last gesture.
  for (const event of ["click", "keydown"])
    document.addEventListener(event, () => {
      if (context?.state !== "running") unlock();
    }, true);

  function note(hz, time, duration, volume, type) {
    const osc = context.createOscillator(), level = context.createGain();
    osc.type = type;
    osc.frequency.value = hz;
    const gain = level.gain;
    gain.setValueAtTime(0, time);
    gain.linearRampToValueAtTime(volume, time + 0.005);
    gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(level);
    level.connect(output);
    osc.start(time);
    osc.stop(time + duration);
  }
  return {
    get enabled() { return enabled; },
    toggle() {
      enabled = !enabled;
      if (enabled) unlock();
      else {
        output?.disconnect();
        output = null;
      }
    },
    tone(hz, duration = 0.12) {
      if (output && context.state === "running")
        note(hz, context.currentTime, duration, 0.09, "sine");
    },
    transaction(kind, rows, seat) {
      if (!output || context.state !== "running") return;
      const notes = cashNotes(kind, rows, seat);
      const rising = notes[0] < notes[1];
      const start = context.currentTime + 0.055;
      notes.forEach((hz, index) => {
        const time = start + index * 0.092;
        const duration = index === notes.length - 1 ? 0.34 : 0.19;
        note(hz, time, duration, 0.085, rising ? "sine" : "triangle");
        if (rising) note(hz * 2.01, time, 0.105, 0.018, "sine");
      });
    },
  };
}
