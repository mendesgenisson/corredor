import {
  AthleteProfile,
  CycleWeekNumber,
  StravaActivity,
  Workout,
} from '@/types';
import { analyzeStravaActivities } from '@/lib/stravaAnalyzer';
import {
  buildWeekDaysFromMonday,
  formatIsoDateLocal,
  getMondayOfDate,
  parseIsoDateLocal,
} from '@/lib/weekUtils';

export interface NextWeekGenerationResult {
  workouts: Workout[];
  nextCycleWeek: CycleWeekNumber;
  nextMondayIso: string;
  nextSundayIso: string;
  summary: {
    completedCount: number;
    plannedCount: number;
    completedKm: number;
    avgRpe: number | null;
    hasPainAlert: boolean;
    nextWeekVolumeKm: number;
    rationale: string;
  };
}

function parsePaceToSeconds(paceText?: string): number {
  if (!paceText) return 390; // 6:30/km fallback
  const match = paceText.match(/(\d{1,2}):(\d{2})/);
  if (!match) return 390;
  const mins = parseInt(match[1], 10);
  const secs = parseInt(match[2], 10);
  const total = mins * 60 + secs;
  return total >= 150 && total <= 900 ? total : 390;
}

function getNextCycleWeek(current?: CycleWeekNumber): CycleWeekNumber {
  if (current === 1) return 2;
  if (current === 2) return 3;
  if (current === 3) return 4;
  return 1;
}

/**
 * Gera a planilha da próxima semana (Seg a Dom) usando o motor híbrido VDOT + Ciclo 3:1
 * com base nos treinos efetivamente realizados na semana anterior (volume, RPE e dores).
 */
export function generateNextWeekPlanFromPrevious(
  athlete: AthleteProfile,
  athleteWorkouts: Workout[],
  targetMondayDate: Date
): NextWeekGenerationResult {
  const nextWeekDays = buildWeekDaysFromMonday(targetMondayDate);
  const nextMondayIso = nextWeekDays[0].date;
  const nextSundayIso = nextWeekDays[6].date;

  // Semana anterior (7 dias imediatamente anteriores à segunda-feira alvo)
  const prevMonday = new Date(
    targetMondayDate.getFullYear(),
    targetMondayDate.getMonth(),
    targetMondayDate.getDate() - 7,
    0,
    0,
    0,
    0
  );
  const prevWeekDays = buildWeekDaysFromMonday(prevMonday);
  const prevStartIso = prevWeekDays[0].date;
  const prevEndIso = prevWeekDays[6].date;
  const prevDatesSet = new Set(prevWeekDays.map((d) => d.date));

  const prevWeekWorkouts = athleteWorkouts.filter((w) => prevDatesSet.has(w.scheduledDate));
  const plannedNonRest = prevWeekWorkouts.filter((w) => w.type !== 'descanso');
  const completedPrev = prevWeekWorkouts.filter((w) => w.status === 'completed');

  const completedKm = Number(
    completedPrev
      .reduce((acc, w) => acc + (w.log?.distanceKm ?? w.estimatedDistanceKm ?? 0), 0)
      .toFixed(1)
  );

  const rpeValues = completedPrev
    .map((w) => w.log?.rpeEffort)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const avgRpe =
    rpeValues.length > 0
      ? Number((rpeValues.reduce((a, b) => a + b, 0) / rpeValues.length).toFixed(1))
      : null;

  const hasPainAlert = completedPrev.some(
    (w) => w.log?.painLevel === 'moderate' || w.log?.painLevel === 'severe'
  );

  const plannedCount = plannedNonRest.length;
  const completedCount = completedPrev.length;
  const adherenceRatio = plannedCount > 0 ? completedCount / plannedCount : completedCount > 0 ? 1 : 0;

  // Progressão segura do Ciclo 3:1 considerando dor, RPE e aderência
  let nextCycleWeek: CycleWeekNumber = getNextCycleWeek(athlete.paceZones.cycleWeek);
  let rationale = `Progressão automática para a Semana ${nextCycleWeek} do Ciclo 3:1 com base nos ${completedKm.toFixed(1)} km realizados na semana anterior.`;

  if (hasPainAlert) {
    nextCycleWeek = 4;
    rationale =
      'Dor moderada/forte relatada na semana anterior — aplicada Semana 4 (Deload / Recuperação -28%) para proteção articular.';
  } else if (avgRpe !== null && avgRpe >= 8.5) {
    nextCycleWeek = 4;
    rationale = `Esforço médio alto (RPE ${avgRpe}/10) na semana anterior — aplicada Semana 4 (Deload) para absorver a carga.`;
  } else if (plannedCount >= 3 && adherenceRatio < 0.5) {
    nextCycleWeek = 1;
    rationale = `Aderência parcial (${completedCount}/${plannedCount} treinos) na semana anterior — mantida base estável (Semana 1) sem salto brusco de volume.`;
  }

  // Converte os treinos concluídos da semana anterior (ou últimos 14 dias se vazio) em StravaActivity[]
  const fourteenDaysAgo = new Date(prevMonday);
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 7);
  const fourteenDaysAgoIso = formatIsoDateLocal(fourteenDaysAgo);

  const sourceCompleted =
    completedPrev.length > 0
      ? completedPrev
      : athleteWorkouts.filter(
          (w) => w.status === 'completed' && w.scheduledDate >= fourteenDaysAgoIso
        );

  const fallbackPaceSec = parsePaceToSeconds(athlete.paceZones.z2_aerobic);

  const activities: StravaActivity[] =
    sourceCompleted.length > 0
      ? sourceCompleted.map((w) => {
          const distKm = Math.max(1, w.log?.distanceKm ?? w.estimatedDistanceKm ?? 4);
          const paceSec = parsePaceToSeconds(w.log?.avgPace || athlete.paceZones.z2_aerobic);
          const durMin = Math.max(
            5,
            w.log?.durationMinutes ?? Number(((distKm * paceSec) / 60).toFixed(1))
          );
          return {
            id: `hist-${w.id}`,
            name: w.title,
            date: w.scheduledDate,
            distanceKm: distKm,
            movingTimeMinutes: durMin,
            avgPaceSecPerKm: paceSec,
            avgPaceFormatted: w.log?.avgPace || athlete.paceZones.z2_aerobic.split(' ')[0] + ' /km',
            elevationGainM: 20,
            avgHeartRate: w.log?.avgHeartRate,
            rpeEffort: w.log?.rpeEffort,
            type: 'Run',
          };
        })
      : [
          // Se o atleta não completou nenhum treino na semana anterior, cria base conservadora de 3 rodagens leves
          {
            id: `seed-1-${prevStartIso}`,
            name: 'Base Conservadora',
            date: prevStartIso,
            distanceKm: 4,
            movingTimeMinutes: Number(((4 * fallbackPaceSec) / 60).toFixed(1)),
            avgPaceSecPerKm: fallbackPaceSec,
            avgPaceFormatted: athlete.paceZones.z2_aerobic.split(' ')[0] + ' /km',
            elevationGainM: 15,
            type: 'Run',
          },
          {
            id: `seed-2-${prevEndIso}`,
            name: 'Base Conservadora',
            date: prevEndIso,
            distanceKm: 4,
            movingTimeMinutes: Number(((4 * fallbackPaceSec) / 60).toFixed(1)),
            avgPaceSecPerKm: fallbackPaceSec,
            avgPaceFormatted: athlete.paceZones.z2_aerobic.split(' ')[0] + ' /km',
            elevationGainM: 15,
            type: 'Run',
          },
        ];

  const analysis = analyzeStravaActivities(
    activities,
    {
      source: 'intervals_icu',
      stravaIdentifier: athlete.intervalsAthleteId || athlete.name,
      periodStart: prevStartIso,
      periodEnd: prevEndIso,
    },
    {
      trainingMethod: athlete.paceZones.method || 'hybrid_auto',
      cycleWeek: nextCycleWeek,
      targetDate: athlete.targetDate,
      includeStrengthPlyo: true,
    }
  );

  const workouts: Workout[] = analysis.recommendedWorkouts.map((rec) => {
    const dayInfo = nextWeekDays[rec.dayOffset] ?? nextWeekDays[0];
    return {
      id: `wk-next-${athlete.id}-${dayInfo.date}`,
      athleteId: athlete.id,
      scheduledDate: dayInfo.date,
      title: rec.title,
      type: rec.type,
      estimatedDistanceKm: rec.estimatedDistanceKm,
      blocks: rec.blocks,
      coachNotes: `${rec.coachNotes} (${rationale})`,
      status: 'pending',
    };
  });

  const nextWeekVolumeKm = Number(
    workouts.reduce((acc, w) => acc + (w.estimatedDistanceKm || 0), 0).toFixed(1)
  );

  return {
    workouts,
    nextCycleWeek,
    nextMondayIso,
    nextSundayIso,
    summary: {
      completedCount,
      plannedCount,
      completedKm,
      avgRpe,
      hasPainAlert,
      nextWeekVolumeKm,
      rationale,
    },
  };
}

/**
 * Retorna a segunda-feira da próxima semana real em relação à data de referência.
 */
export function getNextWeekMonday(referenceDate = new Date()): Date {
  const currentMonday = getMondayOfDate(referenceDate);
  return new Date(
    currentMonday.getFullYear(),
    currentMonday.getMonth(),
    currentMonday.getDate() + 7,
    0,
    0,
    0,
    0
  );
}

export function getMondayFromIso(isoDate: string): Date {
  return getMondayOfDate(parseIsoDateLocal(isoDate));
}
