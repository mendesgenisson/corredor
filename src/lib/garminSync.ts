import {
  ActivitySportType,
  StravaActivity,
  TrailDifficultyLevel,
  TrailTerrainType,
  Workout,
  WorkoutLog,
} from '@/types';

export interface ActivitySportOption {
  id: ActivitySportType;
  label: string;
  emoji: string;
}

export const ACTIVITY_SPORT_OPTIONS: ActivitySportOption[] = [
  { id: 'corrida', label: 'Corrida', emoji: '🏃' },
  { id: 'corrida_trilha', label: 'Corrida em Trilha', emoji: '🏔️' },
  { id: 'caminhada', label: 'Caminhada', emoji: '🚶' },
  { id: 'bicicleta', label: 'Bicicleta', emoji: '🚴' },
  { id: 'musculacao', label: 'Musculação', emoji: '🏋️' },
  { id: 'natacao', label: 'Natação', emoji: '🏊' },
  { id: 'outro', label: 'Outro', emoji: '⚡' },
];

export function getActivitySportOption(type?: ActivitySportType): ActivitySportOption | undefined {
  if (!type) return undefined;
  return ACTIVITY_SPORT_OPTIONS.find((o) => o.id === type);
}

export interface TrailTerrainOption {
  id: TrailTerrainType;
  label: string;
  emoji: string;
}

export const TRAIL_TERRAIN_OPTIONS: TrailTerrainOption[] = [
  { id: 'terra', label: 'Terra batida', emoji: '🌾' },
  { id: 'tecnico', label: 'Trilha técnica', emoji: '🌲' },
  { id: 'pedra', label: 'Pedra / Serra', emoji: '🪨' },
  { id: 'lama', label: 'Lama / Molhado', emoji: '🌧️' },
  { id: 'misto', label: 'Misto', emoji: '🗺️' },
];

export function getTrailTerrainOption(terrain?: TrailTerrainType): TrailTerrainOption | undefined {
  if (!terrain) return undefined;
  return TRAIL_TERRAIN_OPTIONS.find((o) => o.id === terrain);
}

export interface TrailDifficultyOption {
  id: TrailDifficultyLevel;
  label: string;
}

export const TRAIL_DIFFICULTY_OPTIONS: TrailDifficultyOption[] = [
  { id: 'leve', label: 'Leve' },
  { id: 'moderada', label: 'Moderada' },
  { id: 'dificil', label: 'Difícil' },
  { id: 'extrema', label: 'Extrema' },
];

export function getTrailDifficultyOption(
  level?: TrailDifficultyLevel
): TrailDifficultyOption | undefined {
  if (!level) return undefined;
  return TRAIL_DIFFICULTY_OPTIONS.find((o) => o.id === level);
}

/**
 * Converte o tipo vindo do Garmin / Intervals.icu para o padrão do PassoLargo.
 * Se vier vazio ou desconhecido, retorna undefined para o modal perguntar ao atleta.
 */
export function mapExternalSportType(rawType?: string): ActivitySportType | undefined {
  const t = (rawType || '').trim().toLowerCase();
  if (!t) return undefined;
  if (t === 'trailrun' || t === 'trail_run' || t.includes('trail')) return 'corrida_trilha';
  if (t === 'run' || t === 'virtualrun' || t === 'treadmillrun' || t === 'trackrun' || t.includes('run')) {
    return 'corrida';
  }
  if (t === 'walk' || t === 'hike' || t.includes('walk') || t.includes('hik')) return 'caminhada';
  if (
    t === 'ride' ||
    t === 'virtualride' ||
    t === 'mountainbikeride' ||
    t === 'gravelride' ||
    t === 'ebikeride' ||
    t.includes('bike') ||
    t.includes('cycl') ||
    t.includes('ride')
  ) {
    return 'bicicleta';
  }
  if (
    t === 'weighttraining' ||
    t === 'strength' ||
    t === 'crossfit' ||
    t.includes('weight') ||
    t.includes('strength')
  ) {
    return 'musculacao';
  }
  if (t === 'swim' || t === 'openwaterswim' || t.includes('swim')) return 'natacao';
  return undefined;
}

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
    const garminWorkoutId = `w-garmin-${run.id}`;

    // Se esta atividade do Garmin já foi confirmada/salva antes (mesmo que o atleta tenha editado RPE, título, distância ou pace), nunca pedir confirmação novamente!
    const alreadyImported = working.some(
      (w) =>
        w.athleteId === athleteId &&
        (w.id === garminWorkoutId || w.log?.id === garminLogId)
    );
    if (alreadyImported) {
      continue;
    }

    const detectedActivityType = mapExternalSportType(run.type);
    const isRunningActivity =
      detectedActivityType === 'corrida' || detectedActivityType === 'corrida_trilha';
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
      activityType: detectedActivityType,
      elevationGainM: run.elevationGainM > 0 ? run.elevationGainM : undefined,
      elevationLossM:
        run.elevationLossM && run.elevationLossM > 0 ? run.elevationLossM : undefined,
    };

    // Só vincula automaticamente a um treino da planilha se a atividade for corrida (ou se o treino da data for de força para musculação)
    const existingIdx = working.findIndex((w) => {
      if (w.athleteId !== athleteId || w.scheduledDate !== run.date) return false;
      if (isRunningActivity && w.type !== 'forca' && w.type !== 'descanso') return true;
      if (detectedActivityType === 'musculacao' && w.type === 'forca') return true;
      return false;
    });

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
        title: run.name || 'Atividade Garmin',
        type:
          detectedActivityType === 'musculacao'
            ? 'forca'
            : run.distanceKm >= 12
              ? 'longao'
              : 'rodagem',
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
