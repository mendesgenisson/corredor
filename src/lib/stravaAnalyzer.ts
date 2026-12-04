import {
  AthleteLevel,
  CycleWeekNumber,
  MesocycleWeekPlan,
  PeriodizationPhase,
  RecommendedBaseWorkout,
  StravaActivity,
  StravaAIAnalysis,
  TrainingMethod,
} from '@/types';
import {
  calculateDanielsVolumeCaps,
  calculatePaceZonesFrom5k,
  formatMinutesSeconds,
  formatPace,
} from './vdot';

/**
 * Extrai um identificador limpo de um link do Strava (ex: https://www.strava.com/athletes/123456)
 * ou retorna o próprio texto/ID informado.
 */
export function extractStravaIdentifier(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const parts = url.pathname.split('/').filter(Boolean);
      const athleteIdx = parts.findIndex((p) => p === 'athletes' || p === 'pros');
      if (athleteIdx !== -1 && parts[athleteIdx + 1]) {
        return parts[athleteIdx + 1];
      }
      if (parts.length > 0) {
        return parts[parts.length - 1];
      }
    }
  } catch {
    // Fallback para string simples caso não seja URL válida
  }

  return trimmed.replace(/^@/, '').replace(/\/+$/, '');
}

/**
 * PRNG determinístico simples (Mulberry32) para que um mesmo link/ID
 * gere sempre o mesmo perfil histórico no modo demonstração.
 */
function createSeededRandom(seedText: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SimProfilePreset {
  weeklyFreq: number;
  basePaceSec: number;
  baseDistanceKm: number;
  longRunKm: number;
  baseHr: number;
}

const PRESETS: SimProfilePreset[] = [
  // Iniciante
  { weeklyFreq: 2.5, basePaceSec: 390, baseDistanceKm: 4.5, longRunKm: 8.0, baseHr: 162 },
  // Intermediário
  { weeklyFreq: 3.5, basePaceSec: 335, baseDistanceKm: 7.2, longRunKm: 13.5, baseHr: 155 },
  // Avançado
  { weeklyFreq: 4.5, basePaceSec: 292, baseDistanceKm: 9.8, longRunKm: 19.0, baseHr: 150 },
  // Performance
  { weeklyFreq: 5.5, basePaceSec: 252, baseDistanceKm: 12.5, longRunKm: 25.0, baseHr: 148 },
];

const WORKOUT_TITLES = [
  'Rodagem Aeróbica Matinal',
  'Treino Intervalado na Pista',
  'Tempo Run Controlado',
  'Rodagem Leve Regenerativa',
  'Fartlek Progressivo',
  'Corrida Contínua Z2',
];

/**
 * Gera um histórico realista de corridas do Strava dentro do período selecionado
 * para demonstração quando não há token OAuth configurado.
 */
export function generateSimulatedStravaActivities(
  identifier: string,
  startDate: string,
  endDate: string
): StravaActivity[] {
  const rand = createSeededRandom(identifier.toLowerCase());
  const presetIndex = Math.floor(rand() * PRESETS.length);
  const preset = PRESETS[presetIndex];

  const startMs = new Date(`${startDate}T00:00:00Z`).getTime();
  const endMs = new Date(`${endDate}T23:59:59Z`).getTime();
  const totalDays = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));

  const stepDays = Math.max(1.2, 7 / preset.weeklyFreq);
  const activities: StravaActivity[] = [];

  let dayCursor = 0;
  let index = 0;

  while (dayCursor <= totalDays && activities.length < 80) {
    const jitterDays = Math.floor(rand() * 2);
    const currentDay = Math.min(totalDays, Math.round(dayCursor) + jitterDays);
    const activityDate = new Date(startMs + currentDay * 24 * 60 * 60 * 1000);
    const dateStr = activityDate.toISOString().split('T')[0];

    const isSundayOrLong = activityDate.getUTCDay() === 0 || (index > 0 && index % 4 === 0);
    const isInterval = !isSundayOrLong && index % 3 === 1;

    let distanceKm: number;
    let paceSec: number;
    let name: string;

    if (isSundayOrLong) {
      distanceKm = preset.longRunKm * (0.85 + rand() * 0.3);
      paceSec = preset.basePaceSec * (1.03 + rand() * 0.06);
      name = 'Longão de Fim de Semana';
    } else if (isInterval) {
      distanceKm = preset.baseDistanceKm * (0.75 + rand() * 0.3);
      paceSec = preset.basePaceSec * (0.88 + rand() * 0.05);
      name = 'Treino Intervalado / Tiros';
    } else {
      distanceKm = preset.baseDistanceKm * (0.8 + rand() * 0.35);
      paceSec = preset.basePaceSec * (0.96 + rand() * 0.08);
      name = WORKOUT_TITLES[Math.floor(rand() * WORKOUT_TITLES.length)];
    }

    distanceKm = Math.round(distanceKm * 10) / 10;
    const roundedPaceSec = Math.round(paceSec);
    const movingTimeMinutes = Math.max(12, Math.round((distanceKm * roundedPaceSec) / 60));
    const elevationGainM = Math.round(distanceKm * (6 + rand() * 14));
    const avgHeartRate = Math.round(
      preset.baseHr + (isInterval ? 12 : isSundayOrLong ? 2 : -4) + (rand() * 8 - 4)
    );

    activities.push({
      id: `sim-${index + 1}`,
      name,
      date: dateStr,
      distanceKm,
      movingTimeMinutes,
      avgPaceSecPerKm: roundedPaceSec,
      avgPaceFormatted: formatPace(roundedPaceSec),
      elevationGainM,
      avgHeartRate,
      type: 'Run',
    });

    dayCursor += stepDays;
    index += 1;
  }

  return activities.sort((a, b) => b.date.localeCompare(a.date));
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function buildMesocycle3to1(baseWeeklyKm: number): MesocycleWeekPlan[] {
  const safeBase = Math.max(14, Math.round(baseWeeklyKm * 10) / 10);
  const round1 = (n: number) => Math.round(n * 10) / 10;

  return [
    {
      weekNumber: 1,
      label: 'Semana 1',
      phaseType: 'build',
      loadFactor: 1.0,
      targetVolumeKm: round1(safeBase * 1.0),
      focus: 'Construção 1 • Adaptação',
    },
    {
      weekNumber: 2,
      label: 'Semana 2',
      phaseType: 'build',
      loadFactor: 1.06,
      targetVolumeKm: round1(safeBase * 1.06),
      focus: 'Construção 2 • +6% volume',
    },
    {
      weekNumber: 3,
      label: 'Semana 3',
      phaseType: 'build',
      loadFactor: 1.12,
      targetVolumeKm: round1(safeBase * 1.12),
      focus: 'Construção 3 • Pico do ciclo',
    },
    {
      weekNumber: 4,
      label: 'Semana 4',
      phaseType: 'deload',
      loadFactor: 0.72,
      targetVolumeKm: round1(safeBase * 0.72),
      focus: 'Recuperação 3:1 • Deload -28%',
    },
  ];
}

export function resolveHybridStrategy(
  level: AthleteLevel,
  targetDate?: string
): {
  method: Exclude<TrainingMethod, 'hybrid_auto'>;
  phase: PeriodizationPhase;
  reason: string;
} {
  if (level === 'Iniciante') {
    return {
      method: 'pyramidal_to_polarized',
      phase: 'pyramidal_base',
      reason:
        'Iniciante → Base Aeróbica + Piramidal (80/15/5) sem tiros máximos para máxima segurança fisiológica.',
    };
  }

  if (targetDate) {
    const raceMs = new Date(`${targetDate}T00:00:00Z`).getTime();
    const weeksUntilRace = (raceMs - Date.now()) / (7 * 24 * 60 * 60 * 1000);
    if (Number.isFinite(weeksUntilRace) && weeksUntilRace >= 6 && weeksUntilRace <= 10) {
      return {
        method: 'pyramidal_to_polarized',
        phase: 'polarized_peak',
        reason: `A ${Math.round(
          weeksUntilRace
        )} semanas da prova-alvo → Bloco Curto Polarizado (6–10 sem) para elevar o teto de VO2máx.`,
      };
    }
  }

  return {
    method: 'norwegian_singles',
    phase: 'pyramidal_base',
    reason:
      'Intermediário/Avançado → Método Norueguês Adaptado (Sub-limiar controlado com reserva muscular).',
  };
}

export function getIntensityDistribution(
  resolvedMethod: Exclude<TrainingMethod, 'hybrid_auto'>,
  periodizationPhase: PeriodizationPhase
): { lowPct: number; moderatePct: number; highPct: number } {
  if (resolvedMethod === 'norwegian_singles') {
    return { lowPct: 78, moderatePct: 20, highPct: 2 };
  }
  if (resolvedMethod === 'pyramidal_to_polarized') {
    return periodizationPhase === 'polarized_peak'
      ? { lowPct: 80, moderatePct: 3, highPct: 17 }
      : { lowPct: 80, moderatePct: 15, highPct: 5 };
  }
  return { lowPct: 77, moderatePct: 13, highPct: 10 };
}

/**
 * Classifica o nível do atleta, calcula zonas VDOT exatas (Jack Daniels) e monta a base de treinos
 * segundo a Arquitetura Híbrida IA (ou método explícito) com ciclo de carga 3:1 e 2x força/pliometria.
 */
export function analyzeStravaActivities(
  activities: StravaActivity[],
  meta: {
    source: 'strava_api' | 'strava_csv' | 'garmin_csv' | 'intervals_icu' | 'simulation';
    stravaIdentifier: string;
    periodStart: string;
    periodEnd: string;
  },
  options?: {
    trainingMethod?: TrainingMethod;
    periodizationPhase?: PeriodizationPhase;
    includeStrengthPlyo?: boolean;
    cycleWeek?: CycleWeekNumber;
    targetDate?: string;
  }
): StravaAIAnalysis {
  const trainingMethod: TrainingMethod = options?.trainingMethod ?? 'hybrid_auto';
  const requestedPhase: PeriodizationPhase =
    options?.periodizationPhase ?? 'pyramidal_base';
  const includeStrengthPlyo: boolean = options?.includeStrengthPlyo ?? true;
  const cycleWeek: CycleWeekNumber = options?.cycleWeek ?? 1;

  const startMs = new Date(`${meta.periodStart}T00:00:00Z`).getTime();
  const endMs = new Date(`${meta.periodEnd}T23:59:59Z`).getTime();
  const diffDays = Math.max(1, (endMs - startMs) / (1000 * 60 * 60 * 24));
  const weeksCount = Math.max(1, diffDays / 7);

  const totalActivities = activities.length;
  const totalDistanceRaw = activities.reduce((acc, act) => acc + act.distanceKm, 0);
  const totalDistanceKm = Math.round(totalDistanceRaw * 10) / 10;
  const totalMinutes = activities.reduce((acc, act) => acc + act.movingTimeMinutes, 0);
  const totalElevationM = Math.round(
    activities.reduce((acc, act) => acc + act.elevationGainM, 0)
  );

  const weeklyAvgKm = Math.round((totalDistanceRaw / weeksCount) * 10) / 10;
  const weeklyFrequency = Math.round((totalActivities / weeksCount) * 10) / 10;
  const longestRunKm =
    activities.length > 0
      ? Math.round(Math.max(...activities.map((a) => a.distanceKm)) * 10) / 10
      : 0;

  const avgPaceSec =
    totalDistanceRaw > 0 ? Math.round((totalMinutes * 60) / totalDistanceRaw) : 360;
  const avgPaceFormatted = formatPace(avgPaceSec);

  // Consistência baseada em semanas ativas e frequência média
  const activeWeekKeys = new Set(
    activities.map((a) => {
      const d = new Date(`${a.date}T00:00:00Z`);
      const weekNum = Math.floor((d.getTime() - startMs) / (7 * 24 * 60 * 60 * 1000));
      return weekNum;
    })
  );
  const weekCoverage = Math.min(1, activeWeekKeys.size / Math.max(1, Math.round(weeksCount)));
  const freqFactor = Math.min(1, weeklyFrequency / 4);
  const consistencyScore = Math.round((weekCoverage * 0.55 + freqFactor * 0.45) * 100);

  // Estima o 5K a partir das corridas mais rápidas (>= 3 km) ou média ponderada
  const eligibleFastRuns = activities
    .filter((a) => a.distanceKm >= 3)
    .sort((a, b) => a.avgPaceSecPerKm - b.avgPaceSecPerKm);
  const bestPaceSec =
    eligibleFastRuns.length > 0
      ? eligibleFastRuns[0].avgPaceSecPerKm
      : activities.length > 0
      ? Math.min(...activities.map((a) => a.avgPaceSecPerKm))
      : avgPaceSec;

  // Corridas de treino costumam ser ~4% a 6% mais lentas que um teste máximo de 5k
  const estimated5kPaceSec = clamp(Math.round(bestPaceSec * 0.96), 192, 456);
  const estimated5kSeconds = clamp(estimated5kPaceSec * 5, 16 * 60, 38 * 60);
  const estimated5kTime = formatMinutesSeconds(estimated5kSeconds);

  let level: AthleteLevel;
  let focusSummary: string;

  if (weeklyAvgKm >= 55 || (weeklyAvgKm >= 40 && estimated5kSeconds <= 20 * 60)) {
    level = 'Performance';
    focusSummary =
      'Alta tolerância de volume e ritmo competitivo. Foco em sessões específicas de limiar (T), VO2max (I) e polimento.';
  } else if (weeklyAvgKm >= 32 || (weeklyAvgKm >= 22 && estimated5kSeconds <= 23.5 * 60)) {
    level = 'Avançado';
    focusSummary =
      'Boa base aeróbica consolidada e constância semanal. Foco em progressão controlada e economia de corrida.';
  } else if (weeklyAvgKm >= 15 || estimated5kSeconds <= 28 * 60) {
    level = 'Intermediário';
    focusSummary =
      'Corredor adaptado ao volume moderado. Foco em estabilizar rodagens em E (Z2) e acumular qualidade sustentável.';
  } else {
    level = 'Iniciante';
    focusSummary =
      'Fase de construção aeróbica e adaptação músculo-tendínea. Priorizar rodagens leves em E (Z1/Z2) com aumento gradual.';
  }

  let resolvedMethod: Exclude<TrainingMethod, 'hybrid_auto'>;
  let periodizationPhase: PeriodizationPhase;
  let resolvedReason: string;

  if (trainingMethod === 'hybrid_auto') {
    const hybrid = resolveHybridStrategy(level, options?.targetDate);
    resolvedMethod = hybrid.method;
    periodizationPhase = hybrid.phase;
    resolvedReason = hybrid.reason;
  } else {
    resolvedMethod = trainingMethod;
    periodizationPhase = requestedPhase;
    resolvedReason =
      trainingMethod === 'norwegian_singles'
        ? 'Modo manual: Norueguês Adaptado (Sub-limiar controlado).'
        : trainingMethod === 'pyramidal_to_polarized'
        ? requestedPhase === 'polarized_peak'
          ? 'Modo manual: Periodização 80/20 — Bloco Polarizado (<12 sem).'
          : 'Modo manual: Periodização 80/20 — Bloco Piramidal.'
        : 'Modo manual: Jack Daniels (VDOT Clássico).';
  }

  const computedZones = calculatePaceZonesFrom5k(estimated5kSeconds);
  const paceZones: StravaAIAnalysis['paceZones'] = {
    ...computedZones,
    method: trainingMethod,
    phase: periodizationPhase,
    cycleWeek,
  };

  const baseWeeklyRunKm = Math.max(14, Math.round(Math.max(weeklyAvgKm, 16) * 10) / 10);
  const mesocycle3to1 = buildMesocycle3to1(baseWeeklyRunKm);
  const activeWeekPlan =
    mesocycle3to1.find((w) => w.weekNumber === cycleWeek) || mesocycle3to1[0];
  const targetWeeklyRunKm = Math.max(10, activeWeekPlan.targetVolumeKm);

  const volumeCaps = calculateDanielsVolumeCaps(targetWeeklyRunKm);
  const intensityDistribution = getIntensityDistribution(
    resolvedMethod,
    periodizationPhase
  );

  const levelRationale = `Volume médio de ${weeklyAvgKm} km/semana (${weeklyFrequency} treinos/sem), ritmo médio ${avgPaceFormatted} e 5K estimado em ${estimated5kTime} (VDOT ${paceZones.vdot}). ${focusSummary} ${resolvedReason} Ciclo 3:1 em ${activeWeekPlan.label} (${activeWeekPlan.focus}).`;

  const recommendedWorkouts = buildRecommendedBase(
    level,
    weeklyAvgKm,
    longestRunKm,
    paceZones,
    volumeCaps,
    resolvedMethod,
    periodizationPhase,
    includeStrengthPlyo,
    cycleWeek === 4
  );

  return {
    source: meta.source,
    stravaIdentifier: meta.stravaIdentifier,
    periodStart: meta.periodStart,
    periodEnd: meta.periodEnd,
    totalActivities,
    totalDistanceKm,
    weeklyAvgKm,
    weeklyFrequency,
    longestRunKm,
    avgPaceFormatted,
    estimated5kTime,
    totalElevationM,
    consistencyScore,
    level,
    levelRationale,
    trainingMethod,
    resolvedMethod,
    resolvedReason,
    periodizationPhase,
    cycleWeek,
    mesocycle3to1,
    includeStrengthPlyo,
    intensityDistribution,
    volumeCaps,
    paceZones,
    recommendedWorkouts,
    activities,
  };
}

function buildRecommendedBase(
  level: AthleteLevel,
  weeklyAvgKm: number,
  longestRunKm: number,
  zones: StravaAIAnalysis['paceZones'],
  volumeCaps: StravaAIAnalysis['volumeCaps'],
  trainingMethod: Exclude<TrainingMethod, 'hybrid_auto'>,
  periodizationPhase: PeriodizationPhase,
  includeStrengthPlyo: boolean,
  isDeload: boolean
): RecommendedBaseWorkout[] {
  const safeWeeklyKm = volumeCaps.weeklyRunKm;
  const easyDist = Math.round(clamp(safeWeeklyKm * 0.22, 3.5, 12) * 10) / 10;
  const recoveryDist = Math.round(clamp(safeWeeklyKm * 0.18, 3, 9) * 10) / 10;
  const rawLongDist = clamp(Math.max(longestRunKm * 1.05, safeWeeklyKm * 0.34), 5, 28);
  const longDist = Math.round((isDeload ? Math.max(4.5, rawLongDist * 0.72) : rawLongDist) * 10) / 10;

  const isStarter = level === 'Iniciante';
  const isHigh = level === 'Avançado' || level === 'Performance';
  const subTPace = zones.sub_threshold || zones.z3_tempo;
  const rPace = zones.r_repetition || zones.z5_interval;

  // Limites rígidos de qualidade Jack Daniels em km para a sessão
  const tWorkKm = clamp(volumeCaps.thresholdMaxKm * (isDeload ? 0.6 : 1), 1.5, 10);
  const iWorkKm = clamp(volumeCaps.intervalMaxKm * (isDeload ? 0.5 : 1), 1.2, 8);
  const rMetersTotal = Math.round(clamp(volumeCaps.repetitionMaxKm * 1000, 800, 3200));
  const deloadSuffix = isDeload ? ' [Deload 3:1]' : '';
  const deloadNote = ' Semana de Deload 3:1 (-28% volume): foco total em supercompensação e recuperação muscular.';

  const workouts: RecommendedBaseWorkout[] = [];

  if (trainingMethod === 'norwegian_singles') {
    const subTKm = Math.round(clamp(volumeCaps.subThresholdTargetKm * (isDeload ? 0.35 : 0.55), 2, 7) * 10) / 10;
    const subTRep = isDeload
      ? '3x 4min'
      : isStarter
      ? '4x 5min'
      : isHigh
      ? '6x 1km'
      : '5x 6min';
    const subTTotalDist = Math.round((2 + subTKm + 1) * 10) / 10;

    workouts.push(
      {
        dayOffset: 1, // Terça
        dayLabel: 'Terça-feira',
        title: `Sub-Limiar Controlado (Norwegian Singles)${deloadSuffix}`,
        type: 'tempo_run',
        estimatedDistanceKm: subTTotalDist,
        blocks: {
          warmup: `1.5 km trote bem leve em E (${zones.z2_aerobic}) + 3 retas soltas`,
          main: `${subTRep} em Sub-Limiar (${subTPace}) com 60s de trote em Z1 entre blocos (~${subTKm} km de estímulo, terminar com reserva • RPE <= 7)`,
          cooldown: `1 km desaquecimento leve em Z1 (${zones.z1_recovery})`,
        },
        coachNotes:
          'Norueguês Adaptado: esforço logo abaixo do limiar de lactato para alta adaptação aeróbica com baixo desgaste muscular.' +
          (isDeload ? deloadNote : ''),
      },
      {
        dayOffset: 3, // Quinta
        dayLabel: 'Quinta-feira',
        title: `Rodagem Leve Aeróbica (Z2 / E)${deloadSuffix}`,
        type: 'rodagem',
        estimatedDistanceKm: easyDist,
        blocks: {
          warmup: `1 km inicial confortável em Z1 (${zones.z1_recovery})`,
          main: `${Math.max(2.5, Math.round((easyDist - 1.5) * 10) / 10)} km contínuos em E/Z2 (${zones.z2_aerobic}) mantendo respiração nasal/conversa fácil`,
          cooldown: '500m caminhada leve + mobilidade de tornozelo',
        },
        coachNotes:
          'Recuperação previsível: não acelere acima da Zona 2.' +
          (isDeload ? deloadNote : ''),
      }
    );

    if (!isStarter && !isDeload) {
      const subT2Km = Math.round(clamp(volumeCaps.subThresholdTargetKm * 0.45, 2, 6) * 10) / 10;
      workouts.push({
        dayOffset: 4, // Sexta
        dayLabel: 'Sexta-feira',
        title: 'Sub-Limiar Curto + Economia (Sub-T)',
        type: 'tempo_run',
        estimatedDistanceKm: Math.round((2 + subT2Km) * 10) / 10,
        blocks: {
          warmup: `1.5 km trote leve em Z1 (${zones.z1_recovery})`,
          main: `${isHigh ? '4x 1.2km' : '3x 8min'} em Sub-Limiar (${subTPace}) com 60s de trote em Z1 (~${subT2Km} km de qualidade)`,
          cooldown: `1 km solto em Z1 (${zones.z1_recovery})`,
        },
        coachNotes: 'Segunda dose semanal de Sub-T sem acumular fadiga neuromuscular excessiva.',
      });
    }
  } else if (trainingMethod === 'pyramidal_to_polarized') {
    if (periodizationPhase === 'polarized_peak') {
      const intervalReps = isDeload
        ? '4x 400m'
        : isStarter
        ? '5x 400m'
        : `${Math.min(8, Math.max(5, Math.round((iWorkKm * 1000) / 800)))}x 800m`;
      workouts.push(
        {
          dayOffset: 1, // Terça
          dayLabel: 'Terça-feira',
          title: `Polarizado 80/20: Tiros VO2máx (Zona I)${deloadSuffix}`,
          type: 'intervalado',
          estimatedDistanceKm: Math.round((2.5 + iWorkKm) * 10) / 10,
          blocks: {
            warmup: `1.5 km leve em Z1 (${zones.z1_recovery}) + 4 acelerações de 60m`,
            main: `${intervalReps} em Zona I (${zones.z5_interval}) com 2min de trote bem leve em Z1 entre tiros (teto <= ${iWorkKm} km em VO2máx)`,
            cooldown: `1 km desaquecimento em Z1 (${zones.z1_recovery})`,
          },
          coachNotes:
            'Bloco Polarizado (<12 sem): ~17% em alta intensidade respeitando o teto de 8% do volume semanal em I.' +
            (isDeload ? deloadNote : ''),
        },
        {
          dayOffset: 3, // Quinta
          dayLabel: 'Quinta-feira',
          title: `Polarizado: Rodagem Estritamente Leve (E)${deloadSuffix}`,
          type: 'rodagem',
          estimatedDistanceKm: easyDist,
          blocks: {
            warmup: `1 km em Z1 (${zones.z1_recovery})`,
            main: `${Math.max(2.5, Math.round((easyDist - 1) * 10) / 10)} km leves em E/Z2 (${zones.z2_aerobic}) — evitar zona moderada`,
            cooldown: '5 min alongamento suave',
          },
          coachNotes:
            '80% do volume semanal deve permanecer confortavelmente abaixo do limiar aeróbico.' +
            (isDeload ? deloadNote : ''),
        }
      );

      if (!isStarter && !isDeload) {
        workouts.push({
          dayOffset: 4, // Sexta
          dayLabel: 'Sexta-feira',
          title: 'Polarizado: Regenerativo + Tiros Curtos (R)',
          type: 'regenerativo',
          estimatedDistanceKm: recoveryDist,
          blocks: {
            warmup: `1 km Z1 (${zones.z1_recovery})`,
            main: `${Math.max(2.5, Math.round((recoveryDist - 1.5) * 10) / 10)} km leves em Z1/Z2 + 4x 200m rápidos em R (${rPace}) com 200m trote`,
            cooldown: '500m caminhada leve',
          },
          coachNotes: `Estímulo neuromuscular curto (<= ${rMetersTotal}m/sem) mantendo polarização.`,
        });
      }
    } else {
      // Fase Piramidal (base antes do bloco polarizado)
      const tReps = isDeload ? '2x 5min' : isStarter ? '3x 5min' : '4x 1km';
      workouts.push(
        {
          dayOffset: 1, // Terça
          dayLabel: 'Terça-feira',
          title: `Base Piramidal 80/20: Rodagem Aeróbica (E)${deloadSuffix}`,
          type: 'rodagem',
          estimatedDistanceKm: easyDist,
          blocks: {
            warmup: `1 km em Z1 (${zones.z1_recovery}) + mobilidade`,
            main: `${Math.max(2.5, Math.round((easyDist - 1) * 10) / 10)} km contínuos em E/Z2 (${zones.z2_aerobic})`,
            cooldown: '5 min caminhada leve',
          },
          coachNotes:
            'Construção da base da pirâmide (80% em baixa intensidade).' +
            (isDeload ? deloadNote : ''),
        },
        {
          dayOffset: 3, // Quinta
          dayLabel: 'Quinta-feira',
          title: `Piramidal: Limiar Controlado (T) + Passadas R${deloadSuffix}`,
          type: 'tempo_run',
          estimatedDistanceKm: Math.round((2.5 + tWorkKm) * 10) / 10,
          blocks: {
            warmup: `1.5 km em Z1 (${zones.z1_recovery})`,
            main: `${tReps} em Limiar T (${zones.z4_threshold}) com 1min de trote leve (~${tWorkKm} km, teto 10%) + 4x 100m soltos em R (${rPace})`,
            cooldown: `1 km desaquecimento em Z1 (${zones.z1_recovery})`,
          },
          coachNotes:
            'Bloco Piramidal: 15% em limiar moderado-forte + ~5% em alta velocidade para preparar o bloco polarizado.' +
            (isDeload ? deloadNote : ''),
        }
      );

      if (!isStarter && !isDeload) {
        workouts.push({
          dayOffset: 4, // Sexta
          dayLabel: 'Sexta-feira',
          title: 'Rodagem Regenerativa E + Educativos',
          type: 'regenerativo',
          estimatedDistanceKm: recoveryDist,
          blocks: {
            warmup: `1 km Z1 (${zones.z1_recovery})`,
            main: `${Math.max(2.5, Math.round((recoveryDist - 1) * 10) / 10)} km muito leves em Z1/Z2 + 4x skipping/anfersen`,
            cooldown: '5 min soltura',
          },
          coachNotes: 'Volume aeróbico leve para sustentar consistência.',
        });
      }
    }
  } else {
    // Jack Daniels VDOT Clássico
    const iRepsCount = isDeload
      ? 3
      : isStarter
      ? 4
      : Math.min(6, Math.max(4, Math.round((iWorkKm * 1000) / 600)));
    workouts.push(
      {
        dayOffset: 1, // Terça
        dayLabel: 'Terça-feira',
        title: `Daniels VDOT: Cruise Intervals Limiar (T)${deloadSuffix}`,
        type: 'tempo_run',
        estimatedDistanceKm: Math.round((2.5 + tWorkKm) * 10) / 10,
        blocks: {
          warmup: `1.5 km em Zona E (${zones.z2_aerobic})`,
          main: `${isDeload ? '2x 5min' : isStarter ? '3x 5min' : '4x 6min'} em Ritmo Limiar T (${zones.z4_threshold}) com 1min de pausa (máx ${tWorkKm} km em T = 10% do volume)`,
          cooldown: `1 km em Z1 (${zones.z1_recovery})`,
        },
        coachNotes:
          `Prescrição matemática Jack Daniels para VDOT ${zones.vdot}.` +
          (isDeload ? deloadNote : ''),
      },
      {
        dayOffset: 3, // Quinta
        dayLabel: 'Quinta-feira',
        title: (isStarter ? 'Daniels VDOT: Base E + Strides (R)' : 'Daniels VDOT: Intervalado (I) VO2máx') + deloadSuffix,
        type: isStarter ? 'rodagem' : 'intervalado',
        estimatedDistanceKm: isStarter ? easyDist : Math.round((2.5 + iWorkKm) * 10) / 10,
        blocks: {
          warmup: `1.5 km em E (${zones.z2_aerobic}) + 3 acelerações`,
          main: isStarter
            ? `${Math.max(2.5, Math.round((easyDist - 2) * 10) / 10)} km em E (${zones.z2_aerobic}) + ${isDeload ? 4 : 6}x 100m em R (${rPace}) com recuperação completa`
            : `${iRepsCount}x 600m em Ritmo I (${zones.z5_interval}) com 2min trote em Z1 (teto <= ${iWorkKm} km em I = 8% do volume)`,
          cooldown: `1 km trote solto em Z1 (${zones.z1_recovery})`,
        },
        coachNotes:
          (isStarter
            ? `Estímulos curtos em R (teto <= ${rMetersTotal}m) para melhorar economia de corrida.`
            : 'Teto rígido de 8% do volume semanal em Zona I para evitar overtraining.') +
          (isDeload ? deloadNote : ''),
      }
    );

    if (!isStarter && !isDeload) {
      workouts.push({
        dayOffset: 4, // Sexta
        dayLabel: 'Sexta-feira',
        title: 'Daniels VDOT: Ritmo Maratona (M) / Leve (E)',
        type: 'rodagem',
        estimatedDistanceKm: recoveryDist,
        blocks: {
          warmup: `1.5 km em Z1 (${zones.z1_recovery})`,
          main: `${Math.max(3, Math.round((recoveryDist - 2) * 10) / 10)} km alternando E (${zones.z2_aerobic}) e blocos em M (${zones.z3_tempo})`,
          cooldown: '1 km leve',
        },
        coachNotes: 'Consolida economia no ritmo sustentado de prova.',
      });
    }
  }

  // Longão Aeróbico de Domingo (presente em todos os métodos dentro dos 75–80% em baixa intensidade)
  workouts.push({
    dayOffset: 6, // Domingo
    dayLabel: 'Domingo',
    title:
      (trainingMethod === 'jack_daniels_vdot' && isHigh && !isDeload
        ? 'Longão Daniels E + Bloco Final M'
        : 'Longão Aeróbico em Zona E (Z2)') + deloadSuffix,
    type: 'longao',
    estimatedDistanceKm: longDist,
    blocks: {
      warmup: `1.5 km iniciais progressivos em Z1 (${zones.z1_recovery})`,
      main:
        trainingMethod === 'jack_daniels_vdot' && isHigh && !isDeload
          ? `${Math.max(4, Math.round(longDist - 4))} km em E (${zones.z2_aerobic}) + últimos 2 km em M (${zones.z3_tempo})`
          : `${Math.max(3, Math.round((longDist - 2) * 10) / 10)} km contínuos em E/Z2 (${zones.z2_aerobic}) com foco em economia de corrida e hidratação`,
      cooldown: '1 km final leve + reposição hídrica',
    },
    coachNotes:
      `Volume calibrado com base no maior longão recente (${longestRunKm} km).` +
      (isDeload ? deloadNote : ''),
  });

  // 2 Sessões Semanais Obrigatórias de Força + Pliometria para Durabilidade
  if (includeStrengthPlyo) {
    workouts.push(
      {
        dayOffset: 0, // Segunda-feira
        dayLabel: 'Segunda-feira',
        title: 'Força Base + Pliometria (Durabilidade)',
        type: 'forca',
        estimatedDistanceKm: 0,
        blocks: {
          warmup: '8 min mobilidade de quadril/tornozelo + ativação de glúteo médio com mini-band.',
          main: '3x 8 agachamento goblet + 3x 8 avanço com carga controlada + 3x 12 panturrilha excêntrica + 3x 20 saltitos reativos (pogo jumps) com contato rápido no solo.',
          cooldown: '5 min alongamento de cadeia posterior e liberação de sóleo/panturrilha.',
        },
        coachNotes:
          'Base científica: 2 sessões/semana de força e pliometria elevam a durabilidade e preservam a economia de corrida sob fadiga prolongada.',
      },
      {
        dayOffset: 2, // Quarta-feira
        dayLabel: 'Quarta-feira',
        title: 'Força Unilateral + Pliometria Elástica & Core',
        type: 'forca',
        estimatedDistanceKm: 0,
        blocks: {
          warmup: '8 min caminhada/trote leve ou corda + 2x 20s prancha lateral.',
          main: '3x 8 agachamento búlgaro/lado + 3x 8 stiff unilateral + 3x 10 elevação pélvica unilateral + 3x 20m skips reativos + 3x 30s prancha anti-rotação.',
          cooldown: '5 min respiração diafragmática e alongamento de flexores de quadril.',
        },
        coachNotes:
          'Estabilidade pélvica e rigidez tendínea para prevenir lesões e economizar energia nos treinos longos.',
      }
    );
  }

  return workouts.sort((a, b) => a.dayOffset - b.dayOffset);
}

export interface CsvParseResult {
  activities: StravaActivity[];
  allRunsInFile: StravaActivity[];
  detectedFormat: 'strava_csv' | 'garmin_csv';
  minRunDate: string | null;
  maxRunDate: string | null;
}

function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function detectCsvDelimiter(csvText: string): ',' | ';' {
  const firstLine = csvText.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
  let inQuotes = false;
  let commas = 0;
  let semicolons = 0;

  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas++;
      if (ch === ';') semicolons++;
    }
  }

  return semicolons > commas ? ';' : ',';
}

function parseCsvRows(csvText: string, delimiter: ',' | ';'): string[][] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];

    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) rows.push(row);
  }

  return rows;
}

function parseFlexibleNumber(raw?: string): number | null {
  if (!raw) return null;
  let cleaned = raw.trim().replace(/\s*(km|m|bpm)$/i, '').trim();
  if (!cleaned || cleaned === '--' || cleaned === '-') return null;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(',', '.');
  }

  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseFlexibleDurationSeconds(raw?: string): number | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned || cleaned === '--' || cleaned === '-') return null;

  if (cleaned.includes(':')) {
    const parts = cleaned.split(':').map((p) => parseFlexibleNumber(p));
    if (parts.some((p) => p === null)) return null;
    if (parts.length === 3) {
      return Math.round((parts[0]! * 3600) + (parts[1]! * 60) + parts[2]!);
    }
    if (parts.length === 2) {
      return Math.round((parts[0]! * 60) + parts[1]!);
    }
  }

  const num = parseFlexibleNumber(cleaned);
  return num !== null ? Math.round(num) : null;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01', janeiro: '01', january: '01',
  fev: '02', fevereiro: '02', feb: '02', february: '02',
  mar: '03', marco: '03', march: '03',
  abr: '04', abril: '04', apr: '04', april: '04',
  mai: '05', maio: '05', may: '05',
  jun: '06', junho: '06', june: '06',
  jul: '07', julho: '07', july: '07',
  ago: '08', agosto: '08', aug: '08', august: '08',
  set: '09', setembro: '09', sep: '09', sept: '09', september: '09',
  out: '10', outubro: '10', oct: '10', october: '10',
  nov: '11', novembro: '11', november: '11',
  dez: '12', dezembro: '12', dec: '12', december: '12',
};

function parseFlexibleDate(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ISO: YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // BR: DD/MM/YYYY
  const brMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (brMatch) {
    const day = brMatch[1].padStart(2, '0');
    const month = brMatch[2].padStart(2, '0');
    return `${brMatch[3]}-${month}-${day}`;
  }

  const norm = trimmed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Strava PT: "23 de nov. de 2026 09:15:30" ou "23 de novembro de 2026"
  const ptMatch = norm.match(/(\d{1,2})\s+de\s+([a-z]+)\.?\s+de\s+(\d{4})/);
  if (ptMatch) {
    const month = MONTH_MAP[ptMatch[2]];
    if (month) {
      return `${ptMatch[3]}-${month}-${ptMatch[1].padStart(2, '0')}`;
    }
  }

  // Strava EN: "Nov 23, 2026, 9:15:30 AM"
  const enMatch = norm.match(/([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (enMatch) {
    const month = MONTH_MAP[enMatch[1]];
    if (month) {
      return `${enMatch[3]}-${month}-${enMatch[2].padStart(2, '0')}`;
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }

  return null;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h === cand);
    if (idx !== -1) return idx;
  }
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h.includes(cand));
    if (idx !== -1) return idx;
  }
  return -1;
}

function isRunningActivityType(typeRaw: string): boolean {
  const t = normalizeHeader(typeRaw);
  return (
    t.includes('run') ||
    t.includes('corrida') ||
    t.includes('treadmill') ||
    t.includes('esteira')
  );
}

/**
 * Faz o parse de arquivos CSV exportados gratuitamente do Strava (activities.csv)
 * ou do Garmin Connect (Activities.csv), em inglês ou português.
 */
export function parseActivitiesCsv(
  csvText: string,
  startDate?: string,
  endDate?: string
): CsvParseResult {
  const delimiter = detectCsvDelimiter(csvText);
  const rows = parseCsvRows(csvText, delimiter);

  if (rows.length < 2) {
    return {
      activities: [],
      allRunsInFile: [],
      detectedFormat: 'strava_csv',
      minRunDate: null,
      maxRunDate: null,
    };
  }

  const headers = rows[0].map(normalizeHeader);

  const isGarmin = headers.some(
    (h) =>
      h === 'total ascent' ||
      h === 'subida total' ||
      h === 'title' ||
      h === 'titulo' ||
      h === 'avg hr' ||
      h === 'fc media'
  );
  const detectedFormat: 'strava_csv' | 'garmin_csv' = isGarmin
    ? 'garmin_csv'
    : 'strava_csv';

  const dateIdx = findColumnIndex(headers, [
    'activity date',
    'data da atividade',
    'date',
    'data',
  ]);
  const nameIdx = findColumnIndex(headers, [
    'activity name',
    'nome da atividade',
    'title',
    'titulo',
    'nome',
    'name',
  ]);
  const typeIdx = findColumnIndex(headers, [
    'activity type',
    'tipo de atividade',
    'type',
    'tipo',
  ]);
  const distIdx = findColumnIndex(headers, ['distance', 'distancia']);
  const timeIdx = findColumnIndex(headers, [
    'moving time',
    'tempo de movimentacao',
    'tempo em movimento',
    'time',
    'tempo',
    'elapsed time',
    'tempo decorrido',
  ]);
  const elevIdx = findColumnIndex(headers, [
    'elevation gain',
    'ganho de elevacao',
    'total ascent',
    'subida total',
    'elevacao',
  ]);
  const hrIdx = findColumnIndex(headers, [
    'average heart rate',
    'frequencia cardiaca media',
    'avg hr',
    'fc media',
  ]);
  const idIdx = findColumnIndex(headers, ['activity id', 'id da atividade', 'id']);

  const allRunsInFile: StravaActivity[] = [];

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    if (cols.length < 3) continue;

    const typeRaw = typeIdx !== -1 ? cols[typeIdx] || '' : 'Run';
    if (!isRunningActivityType(typeRaw)) continue;

    const parsedDate = dateIdx !== -1 ? parseFlexibleDate(cols[dateIdx]) : null;
    if (!parsedDate) continue;

    let distanceKm = distIdx !== -1 ? parseFlexibleNumber(cols[distIdx]) : null;
    if (distanceKm === null) continue;

    // Alguns exports do Strava trazem distância em metros (> 200)
    if (detectedFormat === 'strava_csv' && distanceKm > 200) {
      distanceKm = distanceKm / 1000;
    }
    distanceKm = Math.round(distanceKm * 10) / 10;

    const movingTimeSec =
      timeIdx !== -1 ? parseFlexibleDurationSeconds(cols[timeIdx]) : null;
    if (!movingTimeSec || distanceKm < 0.3 || movingTimeSec < 60) continue;

    const movingTimeMinutes = Math.max(1, Math.round(movingTimeSec / 60));
    const avgPaceSecPerKm = Math.round(movingTimeSec / distanceKm);
    const elevationGainM =
      elevIdx !== -1 ? Math.round(parseFlexibleNumber(cols[elevIdx]) || 0) : 0;
    const hrVal = hrIdx !== -1 ? parseFlexibleNumber(cols[hrIdx]) : null;

    allRunsInFile.push({
      id: (idIdx !== -1 && cols[idIdx]) || `csv-${i}`,
      name: (nameIdx !== -1 && cols[nameIdx]) || 'Corrida Importada',
      date: parsedDate,
      distanceKm,
      movingTimeMinutes,
      avgPaceSecPerKm,
      avgPaceFormatted: formatPace(avgPaceSecPerKm),
      elevationGainM,
      avgHeartRate: hrVal ? Math.round(hrVal) : undefined,
      type: typeRaw || 'Run',
    });
  }

  allRunsInFile.sort((a, b) => b.date.localeCompare(a.date));

  const minRunDate =
    allRunsInFile.length > 0 ? allRunsInFile[allRunsInFile.length - 1].date : null;
  const maxRunDate = allRunsInFile.length > 0 ? allRunsInFile[0].date : null;

  const activities = allRunsInFile.filter((act) => {
    if (startDate && act.date < startDate) return false;
    if (endDate && act.date > endDate) return false;
    return true;
  });

  return {
    activities,
    allRunsInFile,
    detectedFormat,
    minRunDate,
    maxRunDate,
  };
}
