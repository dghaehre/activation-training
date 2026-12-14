import assert from "node:assert/strict";
import test from "node:test";
import {
  WORD, CHALLENGES, REPS, startRound, displayWord, updateEntry, hasMistake,
  accuracy, alarmLevel, elapsedCentiseconds, expireRound, formatTime, scoreText,
} from "../training.js";

function type(round, text, now) {
  for (let length = 1; length <= text.length; length++) {
    round = updateEntry(round, text.slice(0, length), undefined, now);
  }
  return round;
}

test("alarm intensity steps up every ten seconds and peaks at forty seconds", () => {
  assert.deepEqual([0, 999, 1000, 1999, 2000, 2999, 3000, 3999, 4000, 4999, 5000].map(alarmLevel),
    [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 0]);
});

test("twenty correctly spelled words complete the timed round and produce a shareable score", () => {
  let round = startRound();
  for (let rep = 1; rep <= REPS; rep++) {
    round = type(round, CHALLENGES[rep - 1].answer, rep === REPS ? 13340 : 1000);
    assert.equal(round.completed, rep);
    assert.equal(round.entry, "");
  }

  assert.equal(round.typed, CHALLENGES.reduce((sum, { target }) => sum + target.length, 0));
  assert.equal(accuracy(round), 100);
  assert.equal(scoreText(round), "Activation Club · 0:12.34 · 20/20 words · 100% accuracy");
  assert.equal(updateEntry(round, "a"), round);
});

test("the round mixes fourteen activation challenges with six look-alike words", () => {
  const activation = CHALLENGES.filter(({ target }) => target === WORD);
  const lookAlikes = CHALLENGES.filter(({ target }) => target !== WORD);
  assert.equal(activation.length, 14);
  assert.equal(lookAlikes.length, 6);
  assert.equal(new Set(activation.map(({ effect }) => effect)).size, 6);
  assert.ok(lookAlikes.some(({ target }) => target === "invitation"));
  assert.ok(lookAlikes.some(({ target }) => target.length < WORD.length));
});

test("right-to-left rounds show the normal word and require reversed keystrokes", () => {
  let round = startRound();
  for (const challenge of CHALLENGES) {
    if (challenge.effect === "reverse") {
      const incorrect = type(round, challenge.target);
      assert.equal(incorrect.completed, round.completed);
      assert.equal(displayWord(challenge, ""), challenge.target);
      assert.equal(challenge.answer, [...challenge.target].reverse().join(""));
    }
    round = type(round, challenge.answer);
  }
  assert.equal(round.completed, REPS);
  assert.ok(CHALLENGES.some(({ effect, target }) => effect === "reverse" && target === "invitation"));
});

test("Next Letter reveals the current letter and waits for a correction after a typo", () => {
  const challenge = CHALLENGES.find(({ effect }) => effect === "next");
  assert.equal(displayWord(challenge, ""), "a•••••••••");
  assert.equal(displayWord(challenge, "a"), "•c••••••••");
  assert.equal(displayWord(challenge, "ax"), "•c••••••••");
  assert.equal(displayWord(challenge, "ac"), "••t•••••••");
});

test("each visible word is the actual target and blackout hides its letters", () => {
  for (const challenge of CHALLENGES.filter(({ effect }) => effect !== "next")) {
    assert.equal(displayWord(challenge, ""), challenge.target);
  }
  const blackout = CHALLENGES.find(({ effect }) => effect === "blackout");
  assert.equal(displayWord(blackout, ""), WORD);
  assert.equal(displayWord(blackout, "a"), "•".repeat(WORD.length));
});

test("the timer starts with the first character and keeps running during corrections", () => {
  let round = startRound();
  assert.equal(elapsedCentiseconds(round, 2000), 0);
  round = type(round, "x", 5000);
  round = updateEntry(round, "", undefined, 6000);
  assert.equal(elapsedCentiseconds(round, 6345), 134);
  for (const challenge of CHALLENGES) round = type(round, challenge.answer, 45090);
  assert.equal(formatTime(elapsedCentiseconds(round, 120000)), "0:40.09");
});

test("the deadline ends idle rounds and rejects a word finished at or after fifty seconds", () => {
  const idle = startRound();
  assert.equal(expireRound(idle, 120000), idle);
  let round = idle;
  for (const challenge of CHALLENGES.slice(0, -1)) round = type(round, challenge.answer, 1000);
  const { answer } = CHALLENGES.at(-1);
  round = type(round, answer.slice(0, -1), 50000);

  assert.equal(expireRound(round, 50999), round);
  assert.equal(updateEntry(round, answer, undefined, 50999).completed, REPS);

  const timedOut = expireRound(round, 52000);
  assert.equal(timedOut.typed, round.typed);
  assert.equal(elapsedCentiseconds(timedOut, 120000), 5000);
  assert.equal(scoreText(timedOut), "Activation Club · Time’s up at 0:50.00 · 19/20 words · 100% accuracy");
  assert.deepEqual(updateEntry(round, answer, undefined, 51000), timedOut);
  assert.equal(updateEntry(timedOut, answer, undefined, 52000), timedOut);
});

test("fixing a wrong letter advances the rep and preserves the mistake in the score", () => {
  let round = type(startRound(), "actib");
  assert.equal(hasMistake(round), true);
  assert.equal(round.completed, 0);

  round = updateEntry(round, "acti");
  assert.equal(hasMistake(round), false);
  assert.equal(round.typed, 5);

  for (let length = 5; length <= WORD.length; length++) {
    round = updateEntry(round, WORD.slice(0, length));
  }

  assert.equal(round.typed, 11);
  assert.equal(round.completed, 1);
  assert.equal(accuracy(round), 91);
});

test("replacing a wrong character in the middle only counts the replacement", () => {
  const wrong = type(startRound(), "activatxon");
  const fixed = updateEntry(wrong, WORD);
  assert.equal(fixed.typed, 11);
  assert.equal(fixed.correct, 10);
  assert.equal(fixed.completed, 1);
  assert.equal(hasMistake({ ...wrong, entry: "Activation" }), true);
});

test("starting a fresh round resets progress and accuracy", () => {
  const initial = startRound();
  const firstRep = type(initial, WORD);
  assert.equal(accuracy(initial), 0);
  assert.equal(firstRep.completed, 1);
  assert.deepEqual(startRound(), initial);
});

test("typing over an identical selected character counts the new keystroke", () => {
  const round = type(startRound(), "aa");
  const replaced = updateEntry(round, "aa", { start: 1, end: 2 });
  assert.equal(replaced.typed, 3);
  assert.equal(replaced.correct, 1);
});
