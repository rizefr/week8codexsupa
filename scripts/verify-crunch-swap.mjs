import assert from "node:assert/strict";
import { CORNELL_FLOOR_CRUNCH_ID as floor, CORNELL_REVERSE_CRUNCH_ID as reverse } from "../dist/src/data/cornell.js";
import { buildXPEvents } from "../dist/src/lib/gamification.js";
import { createWorkoutLog, exerciseSwapTarget as crunchSwapTarget, exerciseComparisonMatches, findExercise, previousExercisePerformance, setCompletionForLog, swapWorkoutExercise as swapWorkoutCrunch } from "../dist/src/lib/progress.js";
import { buildNextWorkoutBriefing } from "../dist/src/lib/readiness.js";

const settings = { startDate: "2026-05-25" };
const data = (...workoutLogs) => ({ settings, workoutLogs, bodyWeights: [] });
const drill = (log, exerciseId) => log.exerciseLogs.find((entry) => entry.exerciseId === exerciseId);
const workout = createWorkoutLog("2026-12-01", settings);
const abs = drill(workout, reverse);
const filledPress = workout.exerciseLogs[0].sets[0];
Object.assign(filledPress, { weight: "25", reps: "8", rir: "2", completed: true });
const before = JSON.stringify(workout);
const swapped = swapWorkoutCrunch(workout, abs.id);
assert.equal(JSON.stringify(workout), before);
assert.equal(swapped.exerciseLogs[0], workout.exerciseLogs[0], "Keep work already entered on another movement");
assert.equal(crunchSwapTarget(swapped, drill(swapped, floor))?.id, reverse);
assert.equal(drill(swapped, reverse), undefined);
assert.deepEqual(drill(swapped, floor).sets, abs.sets);
assert.equal(setCompletionForLog(workout).planned, setCompletionForLog(swapped).planned);
assert.deepEqual(swapWorkoutCrunch(swapped, abs.id), workout, "An empty swap is reversible");
assert.equal(swapWorkoutCrunch({ ...workout, status: "completed" }, abs.id).exerciseLogs, workout.exerciseLogs);
assert.equal(exerciseComparisonMatches(findExercise(floor), findExercise(reverse)), false);
assert.equal(exerciseComparisonMatches(findExercise(floor), findExercise("cn4-fri-abs")), false);

Object.assign(abs.sets[0], { reps: "12", completed: true });
const split = swapWorkoutCrunch(workout, abs.id);
assert.equal(drill(split, reverse).sets[0], abs.sets[0], "Logged set stays under the actual exercise");
assert.deepEqual(drill(split, floor).sets.map((set) => set.setNumber), [2]);
assert.equal(setCompletionForLog(split).planned, setCompletionForLog(workout).planned);
assert.equal(setCompletionForLog(split).completed, setCompletionForLog(workout).completed);
assert.equal(previousExercisePerformance([split], "2026-12-02", findExercise(floor)), undefined, "No false reverse-crunch comparison");
assert.ok(buildNextWorkoutBriefing(data(split), split.date, split.dayKey, split).shortOnTime.some((e) => e.exerciseId === floor));

function finish(log) {
  return { ...log, status: "completed", exerciseLogs: log.exerciseLogs.map((entry) => ({
    ...entry, completed: true, sets: entry.sets.map((set) => ({ ...set, weight: "25", rir: "2", reps: "10", completed: true })),
  })) };
}
const credit = (log) => buildXPEvents(data(finish(log))).filter((event) => event.kind === "logging" || event.kind === "workout").map((event) => event.key).sort();
assert.equal(credit(workout).length, 3, "Valid baseline earns all completion and logging credit");
assert.deepEqual(credit(swapped), credit(workout));
assert.deepEqual(credit(split), credit(workout));
const deload = createWorkoutLog("2026-12-08", settings);
assert.equal(drill(swapWorkoutCrunch(deload, drill(deload, reverse).id), floor).sets.length, 1);
console.log("Crunch swap checks passed: live draft, partial swap, reversal, separate history, deload and unchanged workout credit.");
