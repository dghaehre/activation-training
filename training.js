export const WORD = "activation";
const twists = {
  stretch: { effect: "stretch", name: "Stretch", hint: "Ignore the gaps." },
  drift: { effect: "drift", name: "Drift", hint: "Keep your rhythm as the word floats." },
  reverse: { effect: "reverse", name: "Right to left", hint: "Start at the last letter and work left." },
  next: { effect: "next", name: "Next letter", hint: "Only the next correct letter is shown." },
  alarm: { effect: "alarm", name: "Alarm", hint: "AAAH! Keep typing, Anna!" },
  blackout: { effect: "blackout", name: "Blackout", hint: "The letters disappear as soon as you type." },
};

export const CHALLENGES = [
  twists.stretch, "invitation", twists.drift, twists.reverse, "animation",
  twists.next, twists.alarm, "adaptation", twists.blackout, twists.stretch,
  { ...twists.reverse, target: "invitation" }, twists.drift, twists.reverse, "renovation", twists.next,
  twists.alarm, "navigation", twists.drift, twists.stretch,
  twists.alarm,
].map((challenge) => {
  const prompt = typeof challenge === "string"
    ? { target: challenge, effect: "plain", name: "Look-alike", hint: `Type ${challenge} as shown.` }
    : { target: WORD, ...challenge };
  return {
    ...prompt,
    answer: prompt.effect === "reverse" ? [...prompt.target].reverse().join("") : prompt.target,
  };
});
export const REPS = CHALLENGES.length;
export const TIME_LIMIT_SECONDS = 50;
const TIME_LIMIT_MS = TIME_LIMIT_SECONDS * 1000;

export function alarmLevel(centiseconds) {
  if (centiseconds >= TIME_LIMIT_SECONDS * 100) return 0;
  return Math.floor(centiseconds / 1000) + 1;
}

export function startRound() {
  return { completed: 0, entry: "", correct: 0, typed: 0, startedAt: null, finishedAt: null };
}

export function expireRound(round, now = performance.now()) {
  if (round.startedAt === null || round.finishedAt !== null) return round;
  const deadline = round.startedAt + TIME_LIMIT_MS;
  return now < deadline ? round : { ...round, finishedAt: deadline };
}

export function displayWord(challenge, entry) {
  if (challenge.effect === "blackout" && entry) return "•".repeat(challenge.target.length);
  if (challenge.effect === "next") {
    const next = [...challenge.target].findIndex((letter, index) => letter !== entry[index]);
    return [...challenge.target].map((letter, index) => index === next ? letter : "•").join("");
  }
  return challenge.target;
}

function inferEdit(previous, entry) {
  let start = 0;
  while (start < entry.length && start < previous.length &&
    entry[start] === previous[start]) {
    start++;
  }

  let end = entry.length;
  let previousEnd = previous.length;
  while (end > start && previousEnd > start &&
    entry[end - 1] === previous[previousEnd - 1]) {
    end--;
    previousEnd--;
  }
  return [start, end];
}

export function updateEntry(round, entry, selection, now = performance.now()) {
  round = expireRound(round, now);
  if (round.finishedAt !== null || (!selection && round.entry === entry)) return round;
  const challenge = CHALLENGES[round.completed];
  const { answer } = challenge;

  // Prefer the browser's insertion range. For other edits, match the common
  // prefix and suffix so deleting a letter adds nothing to the score.
  const [start, end] = selection
    ? [selection.start, entry.length - (round.entry.length - selection.end)]
    : inferEdit(round.entry, entry);
  let correct = round.correct;
  for (let index = start; index < end; index++) {
    if (entry[index] === answer[index]) correct++;
  }

  const matched = entry === answer;
  const completed = round.completed + Number(matched);
  return {
    completed,
    entry: matched ? "" : entry,
    correct,
    typed: round.typed + end - start,
    startedAt: round.startedAt ?? (end > start ? now : null),
    finishedAt: completed === REPS ? now : null,
  };
}

export function hasMistake(round) {
  return CHALLENGES[round.completed]?.answer.startsWith(round.entry) === false;
}

export function accuracy(round) {
  return round.typed ? Math.round(100 * round.correct / round.typed) : 0;
}

export function elapsedCentiseconds(round, now = performance.now()) {
  if (round.startedAt === null) return 0;
  return Math.max(0, Math.floor(((round.finishedAt ?? now) - round.startedAt) / 10));
}

export function formatTime(centiseconds) {
  const minutes = Math.floor(centiseconds / 6000);
  const seconds = String(Math.floor(centiseconds / 100) % 60).padStart(2, "0");
  const fraction = String(centiseconds % 100).padStart(2, "0");
  return `${minutes}:${seconds}.${fraction}`;
}

export function scoreText(round) {
  const timedOut = round.finishedAt !== null && round.completed < REPS;
  const time = formatTime(elapsedCentiseconds(round));
  return `Activation Club · ${timedOut ? "Time’s up at " : ""}${time} · ${round.completed}/${REPS} words · ${accuracy(round)}% accuracy`;
}
