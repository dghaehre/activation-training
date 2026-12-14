function startTone(context, source, gain, start, end) {
  gain.connect(context.destination);
  source.addEventListener("ended", () => {
    source.disconnect();
    gain.disconnect();
  }, { once: true });
  source.start(start);
  source.stop(end);
  return () => {
    const now = context.currentTime;
    if (now >= end) return;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.012);
    source.stop(Math.min(end, now + 0.05));
  };
}

export function playScream(context, level) {
  const source = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime;
  const duration = 0.4 + level * 0.13;
  const end = start + duration;

  source.type = "sawtooth";
  source.frequency.setValueAtTime(290, start);
  source.frequency.linearRampToValueAtTime(520 + level * 70, start + duration * 0.24);
  source.frequency.linearRampToValueAtTime(430, start + duration * 0.54);
  source.frequency.linearRampToValueAtTime(450 + level * 45, start + duration * 0.71);
  source.frequency.linearRampToValueAtTime(360, end);

  // Two vowel-like resonances make the rising synth sound like a short yell.
  for (const frequency of [850, 1350]) {
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 3;
    source.connect(filter);
    filter.connect(gain);
  }

  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.08, start + 0.045);
  gain.gain.linearRampToValueAtTime(0, end);
  return startTone(context, source, gain, start, end);
}

const chimes = {
  word: [660, 880],
  finish: [523, 659, 784, 1047],
  timeout: [392, 294, 196],
};

export function playChime(context, cue) {
  const notes = chimes[cue];
  const source = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime;
  const interval = cue === "word" ? 0.055 : 0.12;
  const end = start + notes.length * interval;

  source.type = "sine";
  source.connect(gain);
  notes.forEach((frequency, index) => {
    const note = start + index * interval;
    source.frequency.setValueAtTime(frequency, note);
    gain.gain.setValueAtTime(0, note);
    gain.gain.linearRampToValueAtTime(0.055, note + 0.008);
    gain.gain.linearRampToValueAtTime(0, note + interval);
  });

  return startTone(context, source, gain, start, end);
}
