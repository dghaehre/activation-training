import assert from "node:assert/strict";
import test from "node:test";
import { WORD, REPS, startRound, updateEntry, hasMistake, accuracy, scoreText } from "../training.js";

function type(round, text) {
  for (let length = 1; length <= text.length; length++) {
    round = updateEntry(round, text.slice(0, length));
  }
  return round;
}

test("five correctly spelled words complete one round and produce a shareable score", () => {
  let round = startRound();
  for (let rep = 1; rep <= REPS; rep++) {
    round = type(round, WORD);
    assert.equal(round.completed, rep);
    assert.equal(round.entry, "");
  }

  assert.equal(round.typed, REPS * WORD.length);
  assert.equal(accuracy(round), 100);
  assert.equal(scoreText(round), "Activation Club · 5/5 words · 100% accuracy");
  assert.equal(updateEntry(round, "a"), round);
});

test("fixing a wrong letter advances the rep and preserves the mistake in the score", () => {
  let round = type(startRound(), "actib");
  assert.equal(hasMistake(round.entry), true);
  assert.equal(round.completed, 0);

  round = updateEntry(round, "acti");
  assert.equal(hasMistake(round.entry), false);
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
  assert.equal(hasMistake("Activation"), true);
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
