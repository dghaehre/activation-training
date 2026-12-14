import {
  CHALLENGES, REPS, TIME_LIMIT_SECONDS, startRound, displayWord, updateEntry,
  hasMistake, accuracy, alarmLevel, elapsedCentiseconds, expireRound, formatTime, scoreText,
} from "./training.js";
import { playChime, playScream } from "./alarm.js";
import { startMusic } from "./music.js";

const shell = document.querySelector(".shell");
const practice = document.querySelector("#practice");
const entry = document.querySelector("#entry");
const entryLabel = document.querySelector("#entry-label");
const typingArea = document.querySelector("#typing-area");
const word = document.querySelector("#word");
const repLabel = document.querySelector("#rep-label");
const track = document.querySelector("#rep-track");
const timer = document.querySelector("#timer");
const timeLimit = document.querySelector("#time-limit");
const challengeName = document.querySelector("#challenge-name");
const challengeHint = document.querySelector("#challenge-hint");
const nextLetter = document.querySelector("#next-letter");
const soundToggle = document.querySelector("#sound-toggle");
const soundState = document.querySelector("#sound-state");
const feedback = document.querySelector("#feedback");
const typingHint = document.querySelector("#typing-hint");
const controls = document.querySelector("#controls");
const result = document.querySelector("#result");
const resultTitle = document.querySelector("#result-title");
const resultHeadline = document.querySelector("#result-headline");
const resultStatus = document.querySelector("#result-status");
const resultMark = document.querySelector("#result-mark");
const timeLabel = document.querySelector("#time-label");
const finishTime = document.querySelector("#finish-time");
const bestTime = document.querySelector("#best-time");
const completedScore = document.querySelector("#completed-score");
const accuracyScore = document.querySelector("#accuracy-score");
const copyButton = document.querySelector("#copy-score");
const copyStatus = document.querySelector("#copy-status");
const manualCopy = document.querySelector("#manual-copy");
const canAutofocus = window.matchMedia("(pointer: fine)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const BEST_TIME_KEY = "activation-club.countdown.best-centiseconds";
const AudioContext = window.AudioContext ?? window.webkitAudioContext;

const segments = Array.from({ length: REPS }, () => {
  const segment = document.createElement("span");
  track.append(segment);
  return segment;
});

const milestones = new Map([
  [1, "One down, Anna! Keep going."],
  [5, "Nice! You’re finding your rhythm."],
  [10, "Halfway there, Anna!"],
  [15, "Five to go. You’ve got this!"],
  [19, "One more, Anna!"],
]);

let round = startRound();
let letters = [];
let composing = false;
let selection;
let timerFrame;
let visitBest = Infinity;
let audioContext;
let audioReady;
let soundEnabled = Boolean(AudioContext);
let stopScream;
let stopChime;
let mistakeShake;
let music;

function announce(message, tone) {
  if (feedback.textContent !== message) feedback.textContent = message;
  feedback.parentElement.dataset.tone = tone;
}

function renderWord() {
  const challenge = CHALLENGES[round.completed];
  const prompt = displayWord(challenge, round.entry);
  const reverse = challenge.effect === "reverse";
  const singleLetter = challenge.effect === "next";
  const hideTyped = singleLetter || challenge.effect === "blackout";
  const start = entry.selectionStart ?? round.entry.length;
  const end = entry.selectionEnd ?? start;
  letters.forEach((letter, index) => {
    const position = reverse ? letters.length - 1 - index : index;
    const typed = round.entry[position];
    letter.textContent = hideTyped ? prompt[index] : typed === " " ? "␣" : typed ?? prompt[index];
    letter.className = typed === undefined ? "" : typed === challenge.answer[position] ? "correct" : "incorrect";
    letter.classList.toggle("selected", position >= start && position < end);
    letter.classList.toggle("caret", start === end && start === position);
    letter.classList.toggle("end-caret", start === end && start === letters.length && position === letters.length - 1);
  });
  const visibleLetter = singleLetter ? prompt.replaceAll("•", "") : "";
  const message = visibleLetter ? `Next letter: ${visibleLetter}` : "";
  if (nextLetter.textContent !== message) nextLetter.textContent = message;
}

function stopSounds() {
  stopScream?.();
  stopChime?.();
  music?.stop();
  stopScream = undefined;
  stopChime = undefined;
  music = undefined;
}

function renderSoundToggle() {
  soundToggle.setAttribute("aria-pressed", String(soundEnabled));
  soundState.textContent = soundEnabled ? "On" : "Off";
}

function unlockAudio() {
  if (!soundEnabled || audioReady || audioContext?.state === "running") return;
  try {
    audioContext ??= new AudioContext();
    audioReady = audioContext.resume().catch(() => {}).finally(() => { audioReady = undefined; });
  } catch {
    soundEnabled = false;
    renderSoundToggle();
  }
}

function playWhenReady(callback) {
  if (!soundEnabled) return;
  const { startedAt, finishedAt } = round;
  const play = () => {
    if (soundEnabled && audioContext?.state === "running" &&
      round.startedAt === startedAt && round.finishedAt === finishedAt) {
      callback(audioContext);
    }
  };
  if (audioReady) void audioReady.then(play);
  else play();
}

function startAlarmSound(level) {
  playWhenReady((context) => {
    stopScream?.();
    stopScream = playScream(context, level);
  });
}

function startChime(cue) {
  playWhenReady((context) => {
    stopChime?.();
    stopChime = playChime(context, cue);
  });
}

function syncMusic() {
  if (round.startedAt === null || round.finishedAt !== null) return;
  playWhenReady((context) => {
    const elapsed = elapsedCentiseconds(round);
    const level = alarmLevel(elapsed);
    if (level === 0) return;

    if (music) {
      music.setLevel(level);
    } else {
      music = startMusic(context, level, TIME_LIMIT_SECONDS - elapsed / 100);
    }
  });
}

function reactToMistake() {
  startAlarmSound(Math.max(3, alarmLevel(elapsedCentiseconds(round))));
  if (reducedMotion.matches) return;

  mistakeShake?.cancel();
  const distance = Math.min(window.innerWidth * 0.07, 33);
  mistakeShake = shell.animate([
    { transform: "none" },
    { transform: `translate(${distance}px, -8px) rotate(1.8deg)`, offset: 0.12 },
    { transform: `translate(${-distance}px, 7px) rotate(-1.8deg)`, offset: 0.29 },
    { transform: `translate(${distance * 0.57}px, -5px) rotate(.9deg)`, offset: 0.48 },
    { transform: `translate(${-distance * 0.3}px, 3px) rotate(-.45deg)`, offset: 0.68 },
    { transform: "none" },
  ], { duration: 460, easing: "ease-out" });
}

function updateAlarm(level) {
  if (level === 0) {
    delete document.body.dataset.alarmLevel;
    stopSounds();
    return;
  }

  const previousLevel = Number(document.body.dataset.alarmLevel ?? 0);
  if (level === previousLevel) return;
  document.body.dataset.alarmLevel = String(level);
  syncMusic();
  if (level > previousLevel && level > 1) startAlarmSound(level);
}

function renderProgress() {
  const challenge = CHALLENGES[round.completed];
  repLabel.textContent = `Word ${round.completed + 1} of ${REPS}`;
  entryLabel.textContent = challenge.effect === "next" ? "Type the next letter"
    : challenge.effect === "reverse" ? `Type ${challenge.target} from right to left`
    : `Type ${challenge.target}`;
  entry.maxLength = challenge.target.length;
  letters = Array.from(challenge.target, () => document.createElement("span"));
  word.replaceChildren(...letters);
  challengeName.textContent = challenge.name;
  challengeHint.textContent = challenge.effect === "drift" && reducedMotion.matches
    ? "Type the word in its shifted position."
    : challenge.hint;
  word.dataset.effect = challenge.effect;
  segments.forEach((segment, index) => {
    segment.classList.toggle("done", index < round.completed);
    segment.classList.toggle("current", index === round.completed);
  });
}

function updateHint() {
  const hint = document.activeElement === entry
    ? round.startedAt === null ? "Timer starts when you type" : "Words advance as you finish"
    : canAutofocus.matches ? "Click the word to type" : "Tap the word to type";
  if (typingHint.textContent !== hint) typingHint.textContent = hint;
}

function tickTimer() {
  const now = performance.now();
  round = expireRound(round, now);
  if (round.finishedAt !== null) {
    showResult();
    return;
  }

  const elapsed = elapsedCentiseconds(round, now);
  timer.textContent = formatTime(elapsed);
  updateAlarm(alarmLevel(elapsed));
  timerFrame = requestAnimationFrame(tickTimer);
}

function recordBest(time) {
  let best = visitBest;
  let scope = "on this device";
  try {
    const saved = localStorage.getItem(BEST_TIME_KEY);
    const value = Number(saved);
    if (saved && Number.isSafeInteger(value) && value >= 0) best = Math.min(best, value);
    if (time < best) localStorage.setItem(BEST_TIME_KEY, String(time));
  } catch {
    scope = "this visit";
  }

  visitBest = Math.min(best, time);
  bestTime.textContent = time < best
    ? `New best ${scope}!`
    : `Best ${scope} · ${formatTime(best)}`;
  bestTime.classList.toggle("new-best", time < best);
}

function showResult() {
  cancelAnimationFrame(timerFrame);
  mistakeShake?.cancel();
  updateAlarm(0);
  const time = elapsedCentiseconds(round);
  const timedOut = round.completed < REPS;
  startChime(timedOut ? "timeout" : "finish");
  result.dataset.outcome = timedOut ? "timeout" : "complete";
  resultHeadline.textContent = timedOut ? "Time’s up, Anna" : "You did it, Anna";
  resultStatus.textContent = timedOut ? "Round ended" : "Round complete";
  resultMark.textContent = timedOut ? "×" : "✓";
  timeLabel.textContent = timedOut ? "Time limit" : "Finish time";
  finishTime.textContent = formatTime(time);
  if (timedOut) {
    bestTime.textContent = "Give it another go!";
    bestTime.classList.remove("new-best");
  } else {
    recordBest(time);
  }
  completedScore.textContent = `${round.completed}/${REPS}`;
  accuracyScore.textContent = `${accuracy(round)}%`;
  practice.hidden = true;
  controls.hidden = true;
  result.hidden = false;
  resultTitle.focus();
}

function processEntry(edit) {
  if (round.finishedAt !== null) return;
  const previous = round;
  round = updateEntry(round, entry.value, edit);

  if (round.finishedAt !== null) {
    showResult();
    return;
  }

  if (previous.startedAt === null && round.startedAt !== null) {
    tickTimer();
    syncMusic();
  }

  // Trigger on a newly mistyped character, even if another typo is still present.
  if (round.typed - previous.typed > round.correct - previous.correct) reactToMistake();

  if (round.completed > previous.completed) {
    entry.value = "";
    renderProgress();
    announce(milestones.get(round.completed) ?? "Nice work, Anna!", "success");
    startChime("word");
  } else if (hasMistake(round)) {
    announce("Almost, Anna! Use Backspace and try that letter again.", "mistake");
  } else if (hasMistake(previous)) {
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
  cancelAnimationFrame(timerFrame);
  mistakeShake?.cancel();
  updateAlarm(0);
  round = startRound();
  timer.textContent = formatTime(0);
  updateAlarm(1);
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
  if (!practice.hidden && document.activeElement === entry && !composing) renderWord();
});

function handlePastedText(event) {
  event.preventDefault();
  announce("Give it a go by typing each letter, Anna.", "ready");
}

entry.addEventListener("paste", handlePastedText);
entry.addEventListener("drop", handlePastedText);
soundToggle.hidden = !AudioContext;
renderSoundToggle();
document.addEventListener("keydown", unlockAudio);
document.addEventListener("pointerup", unlockAudio);
soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  if (soundEnabled) {
    unlockAudio();
    syncMusic();
    startChime("word");
  } else {
    stopSounds();
  }
  renderSoundToggle();
});
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) mistakeShake?.cancel();
});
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

timeLimit.textContent = `/ ${TIME_LIMIT_SECONDS}s`;
restart(canAutofocus.matches);
