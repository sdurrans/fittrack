export const EQUIP = {
  barbell: 'Barbell', rack: 'Squat rack', bench: 'Bench', dumbbells: 'Dumbbells',
  cable: 'Cable machine', lat_pulldown: 'Lat pulldown', pullup_bar: 'Pull-up bar',
  chest_press: 'Chest press machine', leg_press: 'Leg press', leg_curl: 'Leg curl machine',
  bands: 'Resistance bands',
};
export const DAYS = ['Push', 'Pull', 'Legs'];
// E(id, name, required equipment (all), bodyweight/reps-only?)
const E = (id, name, need = [], bw = false) => ({ id, name, need, bw });
// Each slot lists options in order of preference; the first one whose equipment is available is used.
export const SLOTS = {
  Push: [
    { id: 'press', ex: [E('bb_bench', 'Barbell Bench Press', ['barbell', 'bench']), E('db_bench', 'Dumbbell Bench Press', ['dumbbells', 'bench']), E('mc_press', 'Machine Chest Press', ['chest_press']), E('pushup', 'Push-ups', [], true)] },
    { id: 'ohp', ex: [E('db_ohp', 'Dumbbell Shoulder Press', ['dumbbells']), E('pike', 'Pike Push-ups', [], true)] },
    { id: 'lat', ex: [E('db_lat', 'Dumbbell Lateral Raise', ['dumbbells']), E('band_lat', 'Band Lateral Raise', ['bands'], true)] },
    { id: 'tri', ex: [E('pushdown', 'Cable Triceps Pushdown', ['cable']), E('db_tri', 'Dumbbell Overhead Extension', ['dumbbells']), E('dips', 'Bench Dips', ['bench'], true)] },
  ],
  Pull: [
    { id: 'vert', ex: [E('pulldown', 'Lat Pulldown', ['lat_pulldown']), E('pullup', 'Pull-ups', ['pullup_bar'], true), E('band_pd', 'Band Pulldown', ['bands'], true)] },
    { id: 'row', ex: [E('bb_row', 'Barbell Row', ['barbell']), E('cable_row', 'Seated Cable Row', ['cable']), E('db_row', 'Dumbbell Row', ['dumbbells']), E('band_row', 'Band Row', ['bands'], true)] },
    { id: 'rear', ex: [E('facepull', 'Face Pull', ['cable']), E('db_rear', 'Dumbbell Rear Delt Raise', ['dumbbells']), E('pullapart', 'Band Pull-Apart', ['bands'], true)] },
    { id: 'bi', ex: [E('bb_curl', 'Barbell Curl', ['barbell']), E('db_curl', 'Dumbbell Curl', ['dumbbells']), E('band_curl', 'Band Curl', ['bands'], true)] },
  ],
  Legs: [
    { id: 'squat', ex: [E('bb_squat', 'Barbell Squat', ['barbell', 'rack']), E('leg_press', 'Leg Press', ['leg_press']), E('goblet', 'Goblet Squat', ['dumbbells']), E('bw_squat', 'Bodyweight Squat', [], true)] },
    { id: 'hinge', ex: [E('rdl', 'Romanian Deadlift', ['barbell']), E('db_rdl', 'Dumbbell RDL', ['dumbbells']), E('bridge', 'Glute Bridge', [], true)] },
    { id: 'lunge', ex: [E('db_lunge', 'Dumbbell Lunges', ['dumbbells']), E('lunge', 'Bodyweight Lunges', [], true)] },
    { id: 'curl', ex: [E('leg_curl', 'Leg Curl', ['leg_curl'])] },
    { id: 'calf', ex: [E('db_calf', 'Dumbbell Calf Raise', ['dumbbells']), E('calf', 'Calf Raise', [], true)] },
  ],
};
export const ALL = {};
DAYS.forEach(d => SLOTS[d].forEach(sl => sl.ex.forEach(e => { ALL[e.id] = { ...e, slot: sl.id }; })));

// Only exercises whose required equipment is ALL available at the chosen location.
export const generate = (day, equip) =>
  SLOTS[day].map(sl => { const e = sl.ex.find(x => x.need.every(n => equip.includes(n))); return e && ALL[e.id]; }).filter(Boolean);

// Double progression: all sets hit 12 reps -> add weight and restart at 8; otherwise same weight, +1 rep.
export function recommend(ex, st) {
  const l = st.last[ex.id];
  if (ex.bw) return { w: 0, reps: l ? Math.min(Math.min(...l.reps) + 1, 30) : 10 };
  if (!l) return { w: st.start[ex.slot] || 0, reps: 8, first: true };
  const m = Math.min(...l.reps);
  if (m >= 12) return { w: l.weight + (l.weight < 40 ? 2.5 : 5), reps: 8 };
  return { w: l.weight, reps: Math.max(8, m + 1) };
}
