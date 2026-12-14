const bassLine = [45, 45, 48, 43, 45, 50, 48, 44];
const arrangements = [
  { beat: 0.49, intervals: [12, 7, 12, 5], detune: 0, cutoff: 850, leadVolume: 0.010 },
  { beat: 0.41, intervals: [12, 6, 7, 13], detune: 8, cutoff: 1100, leadVolume: 0.013 },
  { beat: 0.33, intervals: [6, 13, 1, 7], detune: 16, cutoff: 1450, leadVolume: 0.017 },
  { beat: 0.25, intervals: [13, 6, 1, 18], detune: 27, cutoff: 1900, leadVolume: 0.021 },
  { beat: 0.17, intervals: [1, 18, 13, 6], detune: 44, cutoff: 2500, leadVolume: 0.026 },
];

function note(oscillator, gain, pitch, start, end, volume) {
  oscillator.frequency.setValueAtTime(440 * 2 ** ((pitch - 69) / 12), start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, Math.min(end, start + 0.012));
  gain.gain.linearRampToValueAtTime(0, end);
}

export function startMusic(context, level, remainingSeconds) {
  const bass = context.createOscillator();
  const lead = context.createOscillator();
  const bassGain = context.createGain();
  const leadGain = context.createGain();
  const filter = context.createBiquadFilter();
  const output = context.createGain();
  const deadline = context.currentTime + remainingSeconds;

  bass.type = "triangle";
  lead.type = "square";
  bassGain.gain.value = 0;
  leadGain.gain.value = 0;
  filter.type = "lowpass";
  output.gain.value = 0.8;
  bass.connect(bassGain).connect(output);
  lead.connect(leadGain).connect(filter).connect(output);
  output.connect(context.destination);

  let arrangement = arrangements[level - 1];
  let step = 0;
  let nextBeat = context.currentTime;

  function schedule() {
    const now = context.currentTime;
    if (now >= deadline) {
      clearInterval(scheduler);
      return;
    }

    // Skip missed time after browser throttling instead of playing a burst of notes.
    nextBeat = Math.max(now, nextBeat);
    const { beat, intervals, detune, cutoff, leadVolume } = arrangement;
    while (nextBeat < Math.min(deadline, now + 0.12)) {
      const pitch = bassLine[step % bassLine.length];
      const interval = intervals[step % intervals.length];
      const bassEnd = Math.min(deadline, nextBeat + beat * 0.86);
      const leadEnd = Math.min(deadline, nextBeat + beat * 0.57);
      filter.frequency.setValueAtTime(cutoff, nextBeat);
      lead.detune.setValueAtTime(step % 2 ? -detune : detune, nextBeat);
      note(bass, bassGain, pitch, nextBeat, bassEnd, 0.035);
      note(lead, leadGain, pitch + interval, nextBeat, leadEnd, leadVolume);
      nextBeat += beat;
      step++;
    }
  }

  const scheduler = setInterval(schedule, 40);
  for (const voice of [bass, lead]) {
    voice.start();
    voice.stop(deadline);
  }
  lead.addEventListener("ended", () => {
    clearInterval(scheduler);
    output.disconnect();
  }, { once: true });
  schedule();

  return {
    setLevel(nextLevel) {
      arrangement = arrangements[nextLevel - 1];
    },
    stop() {
      clearInterval(scheduler);
      const now = context.currentTime;
      if (now >= deadline) return;
      const end = Math.min(deadline, now + 0.04);
      output.gain.linearRampToValueAtTime(0, end);
      bass.stop(end);
      lead.stop(end);
    },
  };
}
