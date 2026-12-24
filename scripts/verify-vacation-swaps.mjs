import assert from "node:assert/strict";
import { buildXPEvents } from "../dist/src/lib/gamification.js";
import {
  createWorkoutLog, exerciseComparisonMatches, exerciseSlotEntries, exerciseSwapTarget,
  findExercise, loadLabelForExercise, loadIsAssistance, previousExercisePerformance,
  setCompletionForLog, swapWorkoutExercise,
} from "../dist/src/lib/progress.js";

const settings = { startDate: "2026-05-25" };
const data = (log) => ({ settings, workoutLogs: [log], bodyWeights: [] });
const cases = [
  ["tuesday", "cn4-tue-fly", "Standing Cable Chest Fly", 2, "10-15", "Weight (lb per side)"],
  ["wednesday", "cn4-wed-pulldown", "Machine Lat Pulldown", 3, "8-12", "Weight (lb on the stack)"],
  ["saturday", "cn4-sat-pullup", "Machine Lat Pulldown", 3, "6-10", "Weight (lb on the stack)"],
  ["wednesday", "cn4-wed-rear", "Chest-Supported Incline DB Reverse Fly", 3, "12-20", "Weight (lb per DB)"],
  ["friday", "cn4-fri-press", "Smith Machine Squat", 3, "8-12", "Weight (lb in plates, both sides total)"],
  ["friday", "cn4-fri-calf", "Standing DB Calf Raise", 3, "10-15", "Weight (lb per DB)"],
];

const finish = (log) => ({
  ...log, status: "completed",
  exerciseLogs: log.exerciseLogs.map((entry) => ({
    ...entry, completed: true,
    sets: entry.sets.map((set) => ({ ...set, completed: true, weight: "25", reps: "10", rir: "2" })),
  })),
});
const credit = (log) => buildXPEvents(data(finish(log))).filter((event) => ["logging", "workout"].includes(event.kind)).map(({ key }) => key);

for (const [day, originalId, name, count, reps, label] of cases) {
  const draft = createWorkoutLog("2026-12-24", settings, day);
  const entry = draft.exerciseLogs.find(({ exerciseId }) => exerciseId === originalId);
  const alternative = exerciseSwapTarget(draft, entry);
  assert.equal(alternative.name, name);
  assert.equal(loadLabelForExercise(alternative), label);
  assert.equal(loadIsAssistance(alternative), false);
  assert.equal(exerciseComparisonMatches(alternative, findExercise(originalId)), false);
  entry.sets.forEach((set) => { set.weight = "90"; });
  const before = JSON.stringify(draft);
  const swapped = swapWorkoutExercise(draft, entry.id);
  const [active] = exerciseSlotEntries(swapped, originalId);
  assert.equal(active.exerciseId, alternative.id);
  assert.equal(active.sets.length, count);
  assert.ok(active.sets.every((set) => set.target === reps && !set.weight), "Do not copy prefilled load");
  assert.equal(JSON.stringify(draft), before);
  assert.equal(previousExercisePerformance([finish(draft)], "2026-12-25", alternative), undefined, "No original-equipment reference");
  assert.equal(exerciseSlotEntries(JSON.parse(JSON.stringify(swapped)), originalId)[0].exerciseId, alternative.id);
  assert.equal(exerciseSwapTarget(swapped, active).id, originalId);
  assert.equal(credit(draft).length, 3);
  assert.deepEqual(credit(swapped), credit(draft));

  Object.assign(entry.sets[0], { reps: "10", rir: "2", completed: true });
  const split = swapWorkoutExercise(draft, entry.id);
  const [saved, remaining] = exerciseSlotEntries(split, originalId);
  assert.equal(saved.sets[0], entry.sets[0], "Logged performance is not retagged");
  assert.equal(remaining.sets.length, count - 1);
  assert.ok(remaining.sets.every((set) => !set.weight));
  assert.deepEqual(setCompletionForLog(split), setCompletionForLog(draft));
  assert.deepEqual(credit(split), credit(draft));
  const undo = swapWorkoutExercise(split, remaining.id);
  assert.deepEqual(exerciseSlotEntries(undo, originalId)[0].sets.map((s) => s.setNumber), entry.sets.map((s) => s.setNumber));
}

assert.equal(exerciseComparisonMatches(findExercise("cn4-wed-alt-lat-pulldown"), findExercise("cn4-sat-alt-lat-pulldown")), true);
console.log("Vacation swap checks passed: five alternatives, weekday targets, separate history and load, partial sets, and logging credit.");
