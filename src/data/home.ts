import { DayKey, Exercise, WorkoutDay } from "../types";
import { workoutDays as originalDays } from "./routine";

const originalExercises = Object.values(originalDays).flatMap((day) => day.exercises);

// New IDs preserve the original cycle and its history. Keep comparison identity
// only for unchanged setups; the home assistance stack is not Cornell's stack.
function original(id: string, sourceId: string, sets: number, reps: string, overrides: Partial<Exercise> = {}): Exercise {
  const source = originalExercises.find((exercise) => exercise.id === sourceId);
  if (!source) throw new Error(`Missing original home exercise: ${sourceId}`);
  return {
    ...source, id: `home1-${id}`, sets, reps, superset: undefined, supersetGroup: undefined, supersetLabel: undefined,
    rest: source.rest.includes("after") ? "90 sec" : source.rest, ...overrides,
  };
}

const steady = { setup: "2-3", growth: "2", push: "2" };
const homeRules = [
  "Returning after a break? For the first week, leave 3-4 reps in reserve and consider doing one fewer set per exercise. Resume full sets when recovery and performance are back to normal.",
  "Add clean reps within the range first. Use the smallest load increase after two comparable top-range sessions at the target effort.",
  "Week 8 follows the Cornell deload: half the usual sets, rounded up, with 3-4 reps in reserve. Do not make up missed sets on Sunday.",
];

function day(key: DayKey, label: string, focus: string, exercises: Exercise[], intent: string): WorkoutDay {
  return {
    ...originalDays[key], shortTitle: `Home ${label}`, title: `Home ${label} · ${focus}`,
    subtitle: "Essential · about 50-75 min", exercises, intent, cardio: undefined,
    restOptions: undefined, benchSetup: undefined, rules: homeRules,
  };
}

function rest(key: DayKey): WorkoutDay {
  return { ...originalDays.sunday, key, dayName: originalDays[key].dayName, shortTitle: "Home Rest", title: "Home Rest", subtitle: "Lifting-free", exercises: [], cardio: undefined, intent: "Keep your usual ROTC or recovery schedule. No lifting required." };
}

export const homeDays: Record<DayKey, WorkoutDay> = {
  monday: rest("monday"),
  tuesday: day("tuesday", "Upper A", "Upper Chest + Delts", [
    original("tue-incline", "monday-low-incline-db-press", 3, "6-10", { targetRIRByPhase: steady }),
    original("tue-lateral", "monday-db-lateral-raise", 3, "12-20"),
    original("tue-triceps", "wednesday-standing-db-overhead-triceps-extension", 2, "10-15", {
      name: "Seated Two-Hand DB Overhead Triceps Extension",
      comparisonExerciseId: "seated-two-hand-db-overhead-triceps", canonicalExerciseId: "seated-two-hand-db-overhead-triceps",
      aliases: [], comparisonAliases: [], loadLabel: "Weight (lb, one DB total)",
      notes: "Hold one dumbbell with both hands. Keep your ribs down and upper arms steady; use a comfortable range.",
      logHint: "Log the single dumbbell's total weight, not per-hand weight.",
    }),
    original("tue-abs", "tuesday-reverse-crunch", 2, "10-15"),
  ], "Train upper chest and side delts first. After hard Monday push-ups, leave at least 2 reps in reserve on presses."),
  wednesday: day("wednesday", "Upper B", "Back + Rear Delts", [
    original("wed-pullup", "monday-assisted-pull-up", 3, "6-10", { targetRIRByPhase: steady }),
    original("wed-row", "monday-chest-supported-incline-db-row", 3, "8-12", { targetRIRByPhase: steady }),
    original("wed-rear", "wednesday-chest-supported-rear-delt-db-fly", 2, "12-20"),
    original("wed-lateral", "monday-db-lateral-raise", 2, "12-20", { targetRIRByPhase: steady }),
    original("wed-curl", "wednesday-incline-db-curl", 2, "10-15"),
  ], "No pressing before Thursday PT. Keep Wednesday raises controlled if Tuesday's delt work is still noticeable."),
  thursday: rest("thursday"),
  friday: day("friday", "Lower", "Legs + Abs", [
    original("fri-split", "tuesday-db-bulgarian-split-squat", 3, "8-12/leg", { targetRIRByPhase: steady }),
    original("fri-rdl", "tuesday-db-romanian-deadlift", 2, "8-12", { targetRIRByPhase: steady }),
    original("fri-squat", "tuesday-db-goblet-squat", 2, "10-15", { loadLabel: "Weight (lb, one DB total)" }),
    original("fri-walkout", "tuesday-hamstring-walkout", 2, "8-15"),
    original("fri-calf", "tuesday-standing-db-calf-raise", 2, "10-20"),
    original("fri-abs", "tuesday-reverse-crunch", 2, "10-20", {
      name: "DB-Loaded Floor Crunch", comparisonExerciseId: "db-loaded-floor-crunch", canonicalExerciseId: "db-loaded-floor-crunch",
      commonName: undefined, aliases: [], comparisonAliases: [], trackingType: "weighted-reps", bodyweightOnly: false,
      loadRequired: true, loadLabel: "Weight (lb, one DB total)", primaryProgression: "add-reps-first",
      notes: "Hold one light dumbbell against your chest. Curl ribs toward pelvis without sitting upright. Stop if control breaks.",
    }),
  ], "Keep the split squat, hinge and leg-curl pattern. If Thursday running left your legs heavy, hold the load and trim the secondary work first."),
  saturday: day("saturday", "Upper C", "Chest + Width", [
    original("sat-incline", "monday-low-incline-db-press", 3, "6-10", { targetRIRByPhase: steady }),
    original("sat-pullup", "friday-assisted-pull-up", 3, "6-10", { targetRIRByPhase: steady }),
    original("sat-row", "monday-chest-supported-incline-db-row", 2, "8-12", { targetRIRByPhase: steady }),
    original("sat-lateral", "monday-db-lateral-raise", 3, "12-20"),
    original("sat-dip", "friday-assisted-dip-chest-triceps-bias", 2, "8-12", {
      targetRIRByPhase: steady, notes: "Secondary chest and triceps work. Use enough assistance and stay in a pain-free range; skip if your shoulders or elbows object.",
    }),
    original("sat-curl", "wednesday-incline-db-curl", 2, "10-15"),
  ], "Repeat Tuesday's incline and Wednesday's pull-up setup. Dips are the first cut if pressing recovery or joint comfort is off."),
  sunday: {
    ...rest("sunday"), shortTitle: "Home Optional", title: "Home Optional · Easy Walk",
    subtitle: "Optional · 15-30 min", intent: "Walk at an easy conversational pace or take the day fully off. No make-up lifting.",
    cardio: [{ id: "home1-sun-walk", name: "Easy treadmill walk", time: "15-30 min", intensity: "Conversational", notes: "Keep the pace easy enough to talk in full sentences. Flat or gentle incline." }],
  },
};

export const homeExercises = Object.values(homeDays).flatMap((workout) => workout.exercises);

export const homeCuts: Partial<Record<DayKey, Array<[string, string]>>> = {
  tuesday: [["home1-tue-abs", "Friday still has direct abs. Keep this if abs are the priority today."]],
  wednesday: [["home1-wed-curl", "Saturday curls and both pulling days remain."], ["home1-wed-lateral", "Tuesday and Saturday still cover side delts."]],
  friday: [["home1-fri-squat", "Split squats already cover the quads and glutes."], ["home1-fri-abs", "Tuesday still has direct abs."]],
  saturday: [["home1-sat-dip", "Both incline-press slots and Tuesday's direct triceps work remain."], ["home1-sat-curl", "Wednesday still has direct curls."], ["home1-sat-row", "Wednesday rows remain. Keep the priority press and vertical pull."]],
};
