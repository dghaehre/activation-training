export const WORD = "activation";
export const REPS = 5;

export function startRound() {
  return { completed: 0, entry: "", correct: 0, typed: 0 };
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

export function updateEntry(round, entry, selection) {
  if (round.completed === REPS || (!selection && round.entry === entry)) return round;

  // Prefer the browser's insertion range. For other edits, match the common
  // prefix and suffix so deleting a letter adds nothing to the score.
  const [start, end] = selection
    ? [selection.start, entry.length - (round.entry.length - selection.end)]
    : inferEdit(round.entry, entry);
  let correct = round.correct;
  for (let index = start; index < end; index++) {
    if (entry[index] === WORD[index]) correct++;
  }

  const matched = entry === WORD;
  return {
    completed: round.completed + Number(matched),
    entry: matched ? "" : entry,
    correct,
    typed: round.typed + end - start,
  };
}

export function hasMistake(entry) {
  return !WORD.startsWith(entry);
}

export function accuracy(round) {
  return round.typed ? Math.round(100 * round.correct / round.typed) : 0;
}

export function scoreText(round) {
  return `Activation Club · ${round.completed}/${REPS} words · ${accuracy(round)}% accuracy`;
}
