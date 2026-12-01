import assert from "node:assert/strict";
import { cornellDays, CORNELL_ID, workoutForLog } from "../dist/src/data/cornell.js";
import { homeDays, homeExercises } from "../dist/src/data/home.js";
import { workoutDays as originalDays } from "../dist/src/data/routine.js";
import { drillsForLog, preExerciseWarmupsForExercise } from "../dist/src/data/warmups.js";
import { calculateMuscleVolume, plannedMuscleVolume } from "../dist/src/lib/muscles.js";
import { buildWeeklyChallenge, buildXPEvents } from "../dist/src/lib/gamification.js";
import { buildNextWorkoutBriefing } from "../dist/src/lib/readiness.js";
import {
  createWorkoutLog, exerciseComparisonMatches, findExercise, getOrCreateLog,
  isCreditedWorkout, previousExercisePerformance, setCompletionForLog, targetRIRForExercise,
} from "../dist/src/lib/progress.js";

const settings = { startDate: "2026-05-25" };
const friday = "2026-11-27";
const dataFor = (...workoutLogs) => ({ settings, workoutLogs, bodyWeights: [] });
const normalSets = { tuesday: 10, wednesday: 12, friday: 13, saturday: 15 };
assert.equal(new Set(homeExercises.map(({ id }) => id)).size, homeExercises.length);
for (const [key, day] of Object.entries(homeDays)) {
  assert.equal(day.exercises.reduce((sum, e) => sum + e.sets, 0), normalSets[key] ?? 0, key);
  assert.ok(day.exercises.every((e) => e.muscleGroups?.length && findExercise(e.id) && !/cable|helen newman/i.test(e.name)));
}
assert.equal(homeDays.sunday.cardio[0].id, "home1-sun-walk");
assert.equal(homeDays.monday.cardio, undefined);
assert.equal(homeDays.thursday.cardio, undefined);

const campus = createWorkoutLog(friday, settings);
const home = createWorkoutLog(friday, settings, "friday", "home");
const olderHome = createWorkoutLog("2026-08-07", settings);
assert.equal(workoutForLog(olderHome), originalDays.friday);
assert.equal(workoutForLog(campus), cornellDays.friday);
assert.equal(workoutForLog(home), homeDays.friday);
assert.equal(workoutForLog(JSON.parse(JSON.stringify(home))), homeDays.friday, "Optional location survives the existing JSON round trip");
assert.equal(home.programId, CORNELL_ID, "Home substitutions belong to the same program week");
assert.equal(home.isScheduleOverride, true, "Same weekday still counts as a location override");
assert.equal(home.scheduledDayKey, "friday");
assert.equal(setCompletionForLog(home).planned, 13);
assert.equal(getOrCreateLog(friday, [home], settings), home, "Reopen the existing chosen home workout");
assert.equal(getOrCreateLog(friday, [home], settings, "saturday", "cornell"), home, "A stale picker event cannot replace or duplicate today's log");
assert.equal(getOrCreateLog(friday, [campus], settings, "friday", "home"), campus, "Do not overwrite already-started campus work");
const outOfOrder = createWorkoutLog(friday, settings, "saturday", "home");
assert.equal(outOfOrder.scheduledDayKey, "friday");
assert.equal(outOfOrder.performedDayKey, "saturday");
assert.equal(workoutForLog(outOfOrder), homeDays.saturday);
assert.equal(workoutForLog(createWorkoutLog("2026-11-28", settings)), cornellDays.saturday, "Next day remains Cornell by default");

const deload = createWorkoutLog("2026-12-04", settings, "friday", "home");
assert.equal(deload.exerciseLogs[0].sets.length, 2);
assert.equal(targetRIRForExercise(findExercise(deload.exerciseLogs[0].exerciseId), 8), "3-4");
assert.equal(drillsForLog(home).filter((drill) => drill.type === "general").length, 2);
assert.ok(preExerciseWarmupsForExercise("friday", "home1-fri-rdl", home.programId, home.planVersion, home.homePlan).length);
assert.ok(drillsForLog(home).filter((drill) => drill.exerciseId).every((drill) => home.exerciseLogs.some((row) => row.exerciseId === drill.exerciseId)));
assert.ok(buildNextWorkoutBriefing(dataFor(home), friday, "friday", home).shortOnTime.every((cut) => cut.exerciseId.startsWith("home1-fri-")));

for (const [homeId, cornellId, matches] of [
  ["home1-tue-incline", "cn4-sat-incline", true],
  ["home1-wed-lateral", "cn4-tue-lateral", true],
  ["home1-wed-pullup", "cn4-sat-pullup", false],
  ["home1-fri-split", "cn4-fri-press", false],
]) assert.equal(exerciseComparisonMatches(findExercise(homeId), findExercise(cornellId)), matches, homeId);
assert.equal(exerciseComparisonMatches(findExercise("home1-wed-pullup"), findExercise("monday-assisted-pull-up")), true);

const lastCampus = createWorkoutLog("2026-11-24", settings);
Object.assign(lastCampus.exerciseLogs[0].sets[0], { weight: "30", reps: "8", rir: "2" });
assert.equal(previousExercisePerformance([lastCampus], friday, findExercise("home1-sat-incline")).workout.id, lastCampus.id);

const before = JSON.stringify(home);
const finish = (log) => ({ ...log, status: "completed", exerciseLogs: log.exerciseLogs.map((e) => ({
  ...e, completed: true,
  sets: e.sets.map((set) => ({ ...set, completed: true, weight: "20", rir: "2", reps: "10", leftReps: "10", rightReps: "10" })),
})) });
const completed = finish(home);
assert.equal(isCreditedWorkout(completed), true);
assert.equal(calculateMuscleVolume(dataFor(completed), friday, friday).get("quads").directSets, 5);
const mixedWeek = dataFor(
  finish(createWorkoutLog("2026-11-24", settings)),
  finish(createWorkoutLog("2026-11-25", settings)),
  completed,
  finish(createWorkoutLog("2026-11-28", settings)),
);
assert.equal(buildWeeklyChallenge(mixedWeek, "2026-11-28").completed, true, "Home Friday fulfills the Friday slot, with no fifth essential");
assert.equal(buildXPEvents(mixedWeek).filter((event) => event.kind === "workout").length, 4, "Same completion rules and no extra location XP");
const plan = plannedMuscleVolume("2026-11-27", "2026-12-03", homeDays);
assert.equal(plan.get("side-delts"), 8);
assert.equal(plan.get("upper-chest"), 6);
assert.equal(plan.get("quads"), 5);
assert.equal(JSON.stringify(home), before, "Derived displays and activation do not mutate the draft");
console.log("Home plan checks passed: schedule overrides, muscle coverage, history isolation, continuation, deload, and working-set credit.");
