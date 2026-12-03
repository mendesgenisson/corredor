import { StravaActivity, Workout, WorkoutLog } from '@/types';

export interface GarminMergeResult {
  updatedWorkouts: Workout[];
  changedWorkouts: Workout[];
  matchedCount: number;
  createdCount: number;
}

/**
 * Mescla corridas sincronizadas do Garmin (via Intervals.icu) com a planilha do atleta.
 * - Se já existir treino naquela data, marca como concluído com os dados reais (sem sobrescrever se já logado).
 * - Se não existir treino naquela data, cria um registro concluído automaticamente.
 * Retorna também somente os treinos que realmente mudaram para minimizar escritas no Supabase.
 */
export function mergeGarminRunsIntoWorkouts(
  athleteId: string,
  existingWorkouts: Workout[],
  garminRuns: StravaActivity[]
): GarminMergeResult {
  let working = [...existingWorkouts];
  const changedMap = new Map<string, Workout>();
  let matchedCount = 0;
  let createdCount = 0;

  // Ordena cronologicamente para processar de forma determinística
  const sortedRuns = [...garminRuns].sort((a, b) => a.date.localeCompare(b.date));

  for (const run of sortedRuns) {
    const garminLogId = `log-garmin-${run.id}`;
    const log: WorkoutLog = {
      id: garminLogId,
      workoutId: '',
      completedAt: `${run.date}T12:00:00.000Z`,
      distanceKm: run.distanceKm,
      durationMinutes: run.movingTimeMinutes,
      avgPace: run.avgPaceFormatted.replace(' /km', '/km'),
      avgHeartRate: run.avgHeartRate,
      rpeEffort: run.rpeEffort ?? 6,
      painLevel: 'none',
      athleteFeedback: `Sincronizado automaticamente do Garmin (${run.name})`,
    };

    const existingIdx = working.findIndex(
      (w) => w.athleteId === athleteId && w.scheduledDate === run.date
    );

    if (existingIdx !== -1) {
      const target = working[existingIdx];

      // Já sincronizado exatamente igual ou já concluído manualmente com métricas equivalentes
      if (target.status === 'completed') {
        const sameLogId = target.log?.id === garminLogId;
        if (sameLogId) {
          if (
            target.log?.avgPace === log.avgPace &&
            target.log?.rpeEffort === log.rpeEffort &&
            target.log?.distanceKm === log.distanceKm
          ) {
            continue;
          }
        } else {
          const sameMetrics =
            target.log &&
            Math.abs(target.log.distanceKm - run.distanceKm) < 0.15 &&
            Math.abs(target.log.durationMinutes - run.movingTimeMinutes) <= 2;
          if (sameMetrics) {
            continue;
          }
        }
      }

      const updatedWorkout: Workout = {
        ...target,
        status: 'completed',
        log: {
          ...log,
          workoutId: target.id,
        },
      };

      working[existingIdx] = updatedWorkout;
      changedMap.set(updatedWorkout.id, updatedWorkout);
      matchedCount += 1;
    } else {
      const garminWorkoutId = `w-garmin-${run.id}`;
      if (working.some((w) => w.id === garminWorkoutId)) {
        continue;
      }

      const createdWorkout: Workout = {
        id: garminWorkoutId,
        athleteId,
        scheduledDate: run.date,
        title: run.name || 'Corrida Garmin',
        type: run.distanceKm >= 12 ? 'longao' : 'rodagem',
        estimatedDistanceKm: run.distanceKm,
        blocks: {
          warmup: 'Atividade capturada automaticamente pelo relógio Garmin.',
          main: `${run.distanceKm} km em ${run.movingTimeMinutes} min • Pace médio ${run.avgPaceFormatted}${
            run.avgHeartRate ? ` • FC média ${run.avgHeartRate} bpm` : ''
          }.`,
          cooldown: 'Sincronizado via Intervals.icu.',
        },
        coachNotes: 'Treino extra registrado automaticamente pelo Garmin.',
        status: 'completed',
        log: {
          ...log,
          workoutId: garminWorkoutId,
        },
      };

      working = [createdWorkout, ...working];
      changedMap.set(createdWorkout.id, createdWorkout);
      createdCount += 1;
    }
  }

  return {
    updatedWorkouts: working,
    changedWorkouts: Array.from(changedMap.values()),
    matchedCount,
    createdCount,
  };
}
