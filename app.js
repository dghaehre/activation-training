import { WORD, REPS, startRound, updateEntry, hasMistake, accuracy, scoreText } from "./training.js";

const practice = document.querySelector("#practice");
const entry = document.querySelector("#entry");
const typingArea = document.querySelector("#typing-area");
const word = document.querySelector("#word");
const repLabel = document.querySelector("#rep-label");
const track = document.querySelector("#rep-track");
const feedback = document.querySelector("#feedback");
const typingHint = document.querySelector("#typing-hint");
const controls = document.querySelector("#controls");
const result = document.querySelector("#result");
const resultTitle = document.querySelector("#result-title");
const completedScore = document.querySelector("#completed-score");
const accuracyScore = document.querySelector("#accuracy-score");
const copyButton = document.querySelector("#copy-score");
const copyStatus = document.querySelector("#copy-status");
const manualCopy = document.querySelector("#manual-copy");
const canAutofocus = window.matchMedia("(pointer: fine)");

const letters = [...WORD].map((character) => {
  const letter = document.createElement("span");
  letter.textContent = character;
  word.append(letter);
  return letter;
});

const segments = Array.from({ length: REPS }, () => {
  const segment = document.createElement("span");
  track.append(segment);
  return segment;
});

const milestones = [
  "One down, Anna! Keep going.",
  "Nice! You’re finding your rhythm.",
  "Three down. Look at you go!",
  "One more, Anna. You’ve got this!",
];

let round = startRound();
let composing = false;
let selection;

function announce(message, tone) {
  if (feedback.textContent !== message) feedback.textContent = message;
  feedback.parentElement.dataset.tone = tone;
}

function renderWord() {
  const caret = entry.selectionStart ?? round.entry.length;
  letters.forEach((letter, index) => {
    const typed = round.entry[index];
    letter.className = typed === undefined ? "" : typed === WORD[index] ? "correct" : "incorrect";
    letter.classList.toggle("caret", caret === index);
    letter.classList.toggle("end-caret", caret === WORD.length && index === WORD.length - 1);
  });
}

function renderProgress() {
  repLabel.textContent = `Rep ${round.completed + 1} of ${REPS}`;
  segments.forEach((segment, index) => {
    segment.classList.toggle("done", index < round.completed);
    segment.classList.toggle("current", index === round.completed);
  });
}

function updateHint() {
  const hint = document.activeElement === entry
    ? round.typed ? "Keep typing" : "Start typing to begin"
    : canAutofocus.matches ? "Click the word to type" : "Tap the word to type";
  if (typingHint.textContent !== hint) typingHint.textContent = hint;
}

function showResult() {
  completedScore.textContent = `${round.completed}/${REPS}`;
  accuracyScore.textContent = `${accuracy(round)}%`;
  practice.hidden = true;
  controls.hidden = true;
  result.hidden = false;
  resultTitle.focus();
}

function processEntry(edit) {
  const previous = round;
  round = updateEntry(round, entry.value, edit);

  if (round.completed === REPS) {
    showResult();
    return;
  }

  if (round.completed > previous.completed) {
    entry.value = "";
    renderProgress();
    announce(milestones[round.completed - 1], "success");
  } else if (hasMistake(round.entry)) {
    announce("Almost, Anna! Use Backspace and try that letter again.", "mistake");
  } else if (hasMistake(previous.entry)) {
    announce("Back on track. You’ve got this!", "success");
  } else if (round.entry.length >= 6) {
    announce("Nearly there, Anna. Keep going!", "ready");
  } else if (round.entry.length > 0) {
    announce("Looking good, Anna!", "ready");
  }

  renderWord();
  updateHint();
}

function restart(focusEntry) {
  round = startRound();
  composing = false;
  selection = undefined;
  entry.value = "";
  manualCopy.hidden = true;
  copyStatus.textContent = "";
  result.hidden = true;
  practice.hidden = false;
  controls.hidden = false;
  announce("You can do it, Anna!", "ready");
  renderProgress();
  if (focusEntry) entry.focus();
  renderWord();
  updateHint();
}

entry.maxLength = WORD.length;
entry.addEventListener("beforeinput", (event) => {
  selection = event.inputType === "insertText" && !composing
    ? { start: entry.selectionStart, end: entry.selectionEnd }
    : undefined;
});
entry.addEventListener("compositionstart", () => { composing = true; });
entry.addEventListener("compositionend", () => {
  composing = false;
  processEntry();
});
entry.addEventListener("input", (event) => {
  const edit = selection;
  selection = undefined;
  if (!composing && !event.isComposing) processEntry(edit);
});
typingArea.addEventListener("click", () => entry.focus());
entry.addEventListener("focus", updateHint);
entry.addEventListener("blur", updateHint);
document.addEventListener("selectionchange", () => {
  if (document.activeElement === entry && !composing) renderWord();
});

function handlePastedText(event) {
  event.preventDefault();
  announce("Give it a go by typing each letter, Anna.", "ready");
}

entry.addEventListener("paste", handlePastedText);
entry.addEventListener("drop", handlePastedText);
document.querySelector("#restart").addEventListener("click", () => restart(true));
document.querySelector("#play-again").addEventListener("click", () => restart(true));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !practice.hidden && !composing && !event.isComposing) {
    event.preventDefault();
    restart(true);
  }
});

copyButton.addEventListener("click", async () => {
  const text = scoreText(round);
  const copiedRound = round;
  try {
    await navigator.clipboard.writeText(text);
    if (round !== copiedRound) return;
    manualCopy.hidden = true;
    copyStatus.textContent = "Score copied. Nice work!";
  } catch {
    if (round !== copiedRound) return;
    copyStatus.textContent = "Score selected. Use your device’s copy command.";
    manualCopy.value = text;
    manualCopy.hidden = false;
    manualCopy.focus();
    manualCopy.select();
  }
});

restart(canAutofocus.matches);
