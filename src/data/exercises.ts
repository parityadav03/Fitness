import type { Equipment, Exercise, Level, Muscle } from '../domain/types';

type Row = [
  id: string, name: string, muscle: Muscle, equipment: Equipment, level: Level, kind: Exercise['kind'],
  measure: Exercise['measure'], met: number, steps: [string, string, string], cue: string,
];

const B = 'beginner', I = 'intermediate', A = 'advanced';
const S = 'strength', C = 'cardio', M = 'mobility';

const rows: Row[] = [
  // Chest
  ['push-up', 'Push-up', 'chest', 'none', B, S, 'reps', 4, ['Set hands just wider than your shoulders and brace from head to heel.', 'Lower until your chest is a fist above the floor.', 'Push the floor away and finish with straight arms.'], 'Keep elbows about 45 degrees from your ribs.'],
  ['incline-push-up', 'Incline push-up', 'chest', 'bench', B, S, 'reps', 3.5, ['Place hands on a bench or sturdy table.', 'Lower your chest to the edge with a straight body.', 'Press back up without letting your hips sag.'], 'The higher the surface, the easier it gets.'],
  ['bench-press', 'Barbell bench press', 'chest', 'barbell', I, S, 'weight', 5, ['Plant your feet and pull your shoulder blades together.', 'Lower the bar to mid chest under control.', 'Press up and slightly back over your shoulders.'], 'Use a spotter or safety pins for heavy sets.'],
  ['db-bench', 'Dumbbell bench press', 'chest', 'dumbbells', B, S, 'weight', 5, ['Lie back with a dumbbell over each shoulder.', 'Lower until your elbows are level with the bench.', 'Press up and bring the weights close together.'], 'Keep wrists stacked over elbows.'],
  ['chest-fly', 'Cable chest fly', 'chest', 'machine', I, S, 'weight', 4, ['Stand between the cables with a small forward lean.', 'Open your arms wide with soft elbows.', 'Bring your hands together in front of your chest.'], 'Think of hugging a large tree.'],
  // Back
  ['lat-pulldown', 'Lat pulldown', 'back', 'machine', B, S, 'weight', 4.5, ['Grip the bar wider than your shoulders.', 'Pull the bar to your upper chest.', 'Let it rise slowly until your arms are long.'], 'Lead with the elbows, not the hands.'],
  ['pull-up', 'Pull-up', 'back', 'pull-up bar', I, S, 'reps', 6, ['Hang with hands just outside your shoulders.', 'Pull until your chin clears the bar.', 'Lower all the way down each time.'], 'Start each rep by pulling your shoulders down.'],
  ['band-row', 'Resistance band row', 'back', 'band', B, S, 'reps', 3.5, ['Loop the band around a fixed point at chest height.', 'Pull your hands to your ribs.', 'Squeeze your shoulder blades, then return slowly.'], 'Stay tall and avoid leaning back.'],
  ['db-row', 'One-arm dumbbell row', 'back', 'dumbbells', B, S, 'weight', 4.5, ['Rest one hand and knee on a bench.', 'Pull the dumbbell toward your hip.', 'Lower until your shoulder stretches.'], 'Keep your back flat like a table.'],
  ['deadlift', 'Barbell deadlift', 'back', 'barbell', A, S, 'weight', 6, ['Stand with the bar over mid foot and grip it.', 'Brace, then push the floor away.', 'Stand tall, then lower with your hips back.'], 'The bar should brush your legs the whole way.'],
  ['superman', 'Superman hold', 'back', 'mat', B, S, 'time', 3, ['Lie face down with arms ahead of you.', 'Lift arms, chest and legs together.', 'Hold while breathing steadily.'], 'Look at the floor to keep your neck long.'],
  // Shoulders
  ['shoulder-press', 'Dumbbell shoulder press', 'shoulders', 'dumbbells', B, S, 'weight', 4.5, ['Hold dumbbells at ear height.', 'Press up until your arms are straight.', 'Lower with control to the start.'], 'Squeeze your glutes so your back does not arch.'],
  ['lateral-raise', 'Lateral raise', 'shoulders', 'dumbbells', B, S, 'weight', 3.5, ['Stand tall with light dumbbells at your sides.', 'Raise your arms to shoulder height.', 'Lower over two seconds.'], 'Lighter weights and clean reps win here.'],
  ['pike-push-up', 'Pike push-up', 'shoulders', 'none', I, S, 'reps', 4.5, ['Start in a push-up and lift your hips high.', 'Lower the crown of your head to the floor.', 'Press back to the start.'], 'Keep your hips high throughout.'],
  ['face-pull', 'Face pull', 'shoulders', 'machine', B, S, 'weight', 3.5, ['Set the rope at face height.', 'Pull toward your eyes with elbows high.', 'Pause, then return slowly.'], 'Great after a long day at a desk.'],
  // Arms
  ['bicep-curl', 'Dumbbell curl', 'arms', 'dumbbells', B, S, 'weight', 3.5, ['Stand with palms facing forward.', 'Curl the weights without moving your elbows.', 'Lower fully between reps.'], 'If you swing, the weight is too heavy.'],
  ['tricep-dip', 'Bench dip', 'arms', 'bench', B, S, 'reps', 4, ['Place your hands on a bench behind you.', 'Bend your elbows to about 90 degrees.', 'Press back up to straight arms.'], 'Bend your knees to make it easier.'],
  ['tricep-pushdown', 'Cable triceps pushdown', 'arms', 'machine', B, S, 'weight', 3.5, ['Tuck your elbows to your sides.', 'Push the bar down until your arms are straight.', 'Return until your forearms are level.'], 'Only your forearms should move.'],
  // Legs
  ['squat', 'Bodyweight squat', 'legs', 'none', B, S, 'reps', 4.5, ['Stand with feet a little wider than your hips.', 'Sit back and down between your knees.', 'Drive through your whole foot to stand.'], 'Knees follow the line of your toes.'],
  ['goblet-squat', 'Goblet squat', 'legs', 'dumbbells', B, S, 'weight', 5, ['Hold one dumbbell against your chest.', 'Squat until your elbows meet your knees.', 'Stand tall without leaning forward.'], 'Keep the weight touching your chest.'],
  ['back-squat', 'Barbell back squat', 'legs', 'barbell', I, S, 'weight', 6, ['Rest the bar across your upper back.', 'Brace and squat to a depth you control.', 'Drive up while keeping your chest lifted.'], 'Set the safety bars before heavy sets.'],
  ['lunge', 'Reverse lunge', 'legs', 'none', B, S, 'reps', 4.5, ['Step one foot back.', 'Lower until both knees are near 90 degrees.', 'Push through the front heel to stand.'], 'Hold a wall if balance is hard.'],
  ['split-squat', 'Bulgarian split squat', 'legs', 'dumbbells', I, S, 'weight', 5.5, ['Rest your back foot on a bench.', 'Lower straight down over the front foot.', 'Push up through the front heel.'], 'Take a longer step if your knee feels crowded.'],
  ['leg-press', 'Leg press', 'legs', 'machine', B, S, 'weight', 5, ['Place your feet hip width on the plate.', 'Lower until your knees reach 90 degrees.', 'Press without locking your knees.'], 'Keep your lower back on the pad.'],
  ['calf-raise', 'Standing calf raise', 'legs', 'none', B, S, 'reps', 3, ['Stand on the edge of a step.', 'Rise as high as you can.', 'Lower your heels below the step.'], 'Pause for a second at the top.'],
  // Glutes
  ['glute-bridge', 'Glute bridge', 'glutes', 'mat', B, S, 'reps', 3.5, ['Lie on your back with knees bent.', 'Lift your hips until your body is straight.', 'Squeeze, then lower slowly.'], 'Push through your heels.'],
  ['hip-thrust', 'Barbell hip thrust', 'glutes', 'barbell', I, S, 'weight', 5, ['Rest your upper back on a bench, bar on your hips.', 'Drive your hips up to level.', 'Pause, then lower with control.'], 'Use a pad under the bar.'],
  ['rdl', 'Dumbbell Romanian deadlift', 'glutes', 'dumbbells', B, S, 'weight', 5, ['Hold dumbbells in front of your thighs.', 'Push your hips back until you feel a stretch.', 'Stand by driving your hips forward.'], 'Knees stay soft, back stays flat.'],
  ['band-walk', 'Lateral band walk', 'glutes', 'band', B, S, 'reps', 3.5, ['Place a band above your knees.', 'Sit into a shallow squat.', 'Step sideways with control.'], 'Keep tension in the band the whole time.'],
  // Core
  ['plank', 'Forearm plank', 'core', 'mat', B, S, 'time', 3.3, ['Set elbows under your shoulders.', 'Lift into a straight line.', 'Breathe slowly and hold.'], 'Stop the set when your hips start to sag.'],
  ['side-plank', 'Side plank', 'core', 'mat', I, S, 'time', 3.3, ['Lie on one side with your elbow under your shoulder.', 'Lift your hips off the floor.', 'Hold, then switch sides.'], 'Bend your knees for an easier version.'],
  ['dead-bug', 'Dead bug', 'core', 'mat', B, S, 'reps', 3, ['Lie on your back with arms and knees up.', 'Reach one arm and the opposite leg away.', 'Return and switch sides.'], 'Your lower back stays on the floor.'],
  ['bicycle-crunch', 'Bicycle crunch', 'core', 'mat', B, S, 'reps', 4, ['Lie back with hands lightly behind your head.', 'Bring one elbow toward the opposite knee.', 'Switch sides slowly.'], 'Turn your ribs, not just your elbows.'],
  ['hanging-knee-raise', 'Hanging knee raise', 'core', 'pull-up bar', I, S, 'reps', 4.5, ['Hang from a bar with straight arms.', 'Lift your knees to hip height or higher.', 'Lower without swinging.'], 'Exhale as your knees come up.'],
  // Full body and conditioning
  ['kb-swing', 'Kettlebell swing', 'full body', 'kettlebell', I, S, 'weight', 8, ['Hinge and hike the kettlebell back.', 'Snap your hips to float it to chest height.', 'Let it fall back into the next hinge.'], 'Power comes from the hips, not the arms.'],
  ['burpee', 'Burpee', 'full body', 'none', I, C, 'reps', 8, ['Squat and place your hands on the floor.', 'Step or jump back to a plank.', 'Return and jump with arms overhead.'], 'Step instead of jumping to lower the impact.'],
  ['mountain-climber', 'Mountain climbers', 'full body', 'mat', B, C, 'time', 8, ['Start in a push-up position.', 'Drive one knee toward your chest.', 'Switch legs at a steady rhythm.'], 'Keep your hips level with your shoulders.'],
  ['jumping-jack', 'Jumping jacks', 'full body', 'none', B, C, 'time', 7.5, ['Stand with feet together.', 'Jump your feet out and arms up.', 'Return softly and repeat.'], 'Land on the balls of your feet.'],
  ['high-knees', 'High knees', 'full body', 'none', B, C, 'time', 8, ['Stand tall with elbows bent.', 'Run on the spot, lifting knees to hip height.', 'Keep your steps light and quick.'], 'March instead if you need less impact.'],
  ['skipping', 'Skipping rope', 'full body', 'none', B, C, 'time', 10, ['Hold the handles by your hips.', 'Turn the rope from your wrists.', 'Jump just high enough to clear it.'], 'Small jumps save your knees.'],
  ['easy-run', 'Easy run', 'full body', 'none', B, C, 'time', 8.3, ['Start with five minutes of brisk walking.', 'Run at a pace where you can talk.', 'Finish with a slow walk.'], 'Slower than you think is usually right.'],
  ['tempo-run', 'Tempo run', 'full body', 'none', I, C, 'time', 10.5, ['Warm up with ten easy minutes.', 'Hold a comfortably hard pace.', 'Cool down before you stop.'], 'You should manage only short sentences.'],
  ['brisk-walk', 'Brisk walk', 'full body', 'none', B, C, 'time', 4.3, ['Walk tall with relaxed shoulders.', 'Swing your arms from the shoulder.', 'Keep a pace that warms you up.'], 'After dinner is a great time for this one.'],
  ['shadow-boxing', 'Shadow boxing', 'full body', 'none', B, C, 'time', 7.8, ['Stand with one foot ahead and hands up.', 'Throw light combinations.', 'Keep moving your feet.'], 'Turn your hips into each punch.'],
  // Mobility
  ['surya-namaskar', 'Surya namaskar', 'full body', 'mat', B, M, 'reps', 4, ['Begin standing with palms together.', 'Flow through the twelve positions with your breath.', 'Finish standing and switch your leading leg.'], 'One breath for each movement.'],
  ['cat-cow', 'Cat and cow', 'core', 'mat', B, M, 'reps', 2.5, ['Start on hands and knees.', 'Round your back as you breathe out.', 'Arch gently as you breathe in.'], 'Move slowly, one joint at a time.'],
  ['hip-flexor-stretch', 'Hip flexor stretch', 'legs', 'mat', B, M, 'time', 2.3, ['Kneel on one knee with the other foot ahead.', 'Tuck your hips under.', 'Lean forward slightly and hold.'], 'Useful after long hours of sitting.'],
  ['thoracic-rotation', 'Open book rotation', 'back', 'mat', B, M, 'reps', 2.3, ['Lie on your side with knees bent.', 'Open your top arm across your body.', 'Follow your hand with your eyes.'], 'Let your breath take you further.'],
  ['childs-pose', 'Child’s pose', 'back', 'mat', B, M, 'time', 2, ['Kneel and sit back on your heels.', 'Reach your arms forward.', 'Rest your forehead and breathe.'], 'Widen your knees for more room.'],
];

export const EXERCISES: Exercise[] = rows.map(([id, name, muscle, equipment, level, kind, measure, met, steps, cue]) => ({
  id, name, muscle, equipment, level, kind, measure, met, steps, cue,
}));

export const EXERCISE: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
