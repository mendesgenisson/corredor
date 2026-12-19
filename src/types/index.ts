export type UserRole = 'athlete' | 'coach';

export type WorkoutType = 
  | 'intervalado' 
  | 'rodagem' 
  | 'longao' 
  | 'tempo_run' 
  | 'regenerativo' 
  | 'forca' 
  | 'descanso';

export type ActivitySportType =
  | 'corrida'
  | 'corrida_trilha'
  | 'caminhada'
  | 'bicicleta'
  | 'musculacao'
  | 'natacao'
  | 'outro';

export type TrailTerrainType = 'terra' | 'tecnico' | 'pedra' | 'lama' | 'misto';

export type TrailDifficultyLevel = 'leve' | 'moderada' | 'dificil' | 'extrema';

export type TrainingMethod =
  | 'hybrid_auto'
  | 'norwegian_singles'
  | 'pyramidal_to_polarized'
  | 'jack_daniels_vdot';

export type PeriodizationPhase = 'pyramidal_base' | 'polarized_peak';

export type CycleWeekNumber = 1 | 2 | 3 | 4;

export interface MesocycleWeekPlan {
  weekNumber: CycleWeekNumber;
  label: string;
  phaseType: 'build' | 'deload';
  loadFactor: number;
  targetVolumeKm: number;
  focus: string;
}

export type GuildRole = 'lider' | 'vice_lider' | 'capitao' | 'guardiao' | 'membro';

export interface AthleteJourneyConfig {
  routeId: string;
  startedAt: string; // YYYY-MM-DD
  avatarId?: string; // ex: 'elf_m', 'dwarf_f', 'hobbit_m', 'wizard_m', etc.
  avatarName?: string; // Nome opcional do personagem na Terra-Média
  groupCode?: string; // Código de convite da guilda (ex: 'ANEL-4K8P')
  groupName?: string; // Nome da guilda (ex: 'Sociedade do Anel')
  groupRole?: GuildRole; // Nível / patente na guilda (Líder, Vice-Líder, Capitão, Guardião, Membro)
  bio?: string; // Frase / bio exibida no perfil ("Você")
}

export interface PaceZones {
  vdot: number;
  z1_recovery: string; // ex: 6:00 - 6:30 /km
  z2_aerobic: string;  // E (Easy) Jack Daniels
  z3_tempo: string;    // M (Maratona) Jack Daniels
  sub_threshold?: string; // Sub-limiar (Norwegian Singles)
  z4_threshold: string;// T (Limiar de Lactato) Jack Daniels
  z5_interval: string; // I (Intervalado / VO2max) Jack Daniels
  r_repetition?: string; // R (Repetição / Economia) Jack Daniels
  method?: TrainingMethod;
  phase?: PeriodizationPhase;
  cycleWeek?: CycleWeekNumber;
  journey?: AthleteJourneyConfig;
}

export type AthleteLevel = 'Iniciante' | 'Intermediário' | 'Avançado' | 'Performance';

export interface AthleteProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string;
  initialWeightKg?: number;
  stravaUrl?: string;
  intervalsAthleteId?: string;
  intervalsApiKey?: string;
  athleteLevel?: AthleteLevel;
  aiTrainingSummary?: string;
  targetRace: string;
  targetDate: string;
  targetDistance: string;
  personalRecords: {
    '5k'?: string;
    '10k'?: string;
    '21k'?: string;
    '42k'?: string;
  };
  paceZones: PaceZones;
}

export interface HealthWellnessDay {
  date: string; // YYYY-MM-DD
  restingHR?: number;
  hrv?: number;
  sleepSecs?: number;
  sleepScore?: number;
  steps?: number;
  weightKg?: number;
  readiness?: number;
  source?: 'intervals_icu' | 'health_connect' | 'apple_health';
}

export interface HealthSummary {
  syncedAt: string;
  days: HealthWellnessDay[];
  latest?: HealthWellnessDay;
  avgRestingHR?: number;
  avgHrv?: number;
  avgSleepHours?: number;
  avgSteps?: number;
}

export interface WorkoutBlocks {
  warmup: string;
  main: string;
  cooldown: string;
}

export interface WorkoutLog {
  id: string;
  workoutId: string;
  completedAt: string;
  distanceKm: number;
  durationMinutes: number;
  avgPace: string; // ex: "4:48/km"
  avgHeartRate?: number;
  rpeEffort: number; // 1 to 10
  painLevel: 'none' | 'mild' | 'moderate' | 'severe';
  painLocation?: string;
  athleteFeedback?: string;
  /** Modalidade / tipo real da atividade (Corrida, Caminhada, Trilha, Bicicleta, etc.) */
  activityType?: ActivitySportType;
  /** Ganho de elevação em metros (D+) */
  elevationGainM?: number;
  /** Perda de elevação em metros (D-) */
  elevationLossM?: number;
  /** Campos específicos para Corrida em Trilha */
  trailTerrain?: TrailTerrainType;
  trailDifficulty?: TrailDifficultyLevel;
  trailHydration?: string;
  trailGear?: string;
  /** Fotos/mídias anexadas à atividade (Data URLs comprimidas em JPEG) */
  mediaUrls?: string[];
}

export interface Workout {
  id: string;
  athleteId: string;
  scheduledDate: string; // YYYY-MM-DD
  title: string;
  type: WorkoutType;
  estimatedDistanceKm: number;
  blocks: WorkoutBlocks;
  coachNotes?: string;
  status: 'pending' | 'completed' | 'missed';
  log?: WorkoutLog;
}

export interface WorkoutTemplate {
  id: string;
  title: string;
  type: WorkoutType;
  estimatedDistanceKm: number;
  blocks: WorkoutBlocks;
  defaultNotes?: string;
}

export interface StravaActivity {
  id: string;
  name: string;
  date: string;
  distanceKm: number;
  movingTimeMinutes: number;
  avgPaceSecPerKm: number;
  avgPaceFormatted: string;
  elevationGainM: number;
  elevationLossM?: number;
  avgHeartRate?: number;
  rpeEffort?: number;
  type: string;
}

export interface RecommendedBaseWorkout {
  dayOffset: number;
  dayLabel: string;
  title: string;
  type: WorkoutType;
  estimatedDistanceKm: number;
  blocks: WorkoutBlocks;
  coachNotes: string;
}

export interface StravaAIAnalysis {
  source: 'strava_api' | 'strava_csv' | 'garmin_csv' | 'intervals_icu' | 'simulation';
  stravaIdentifier: string;
  periodStart: string;
  periodEnd: string;
  totalActivities: number;
  totalDistanceKm: number;
  weeklyAvgKm: number;
  weeklyFrequency: number;
  longestRunKm: number;
  avgPaceFormatted: string;
  estimated5kTime: string;
  totalElevationM: number;
  consistencyScore: number;
  level: AthleteLevel;
  levelRationale: string;
  trainingMethod: TrainingMethod;
  resolvedMethod: Exclude<TrainingMethod, 'hybrid_auto'>;
  resolvedReason: string;
  periodizationPhase: PeriodizationPhase;
  cycleWeek: CycleWeekNumber;
  mesocycle3to1: MesocycleWeekPlan[];
  includeStrengthPlyo: boolean;
  intensityDistribution: {
    lowPct: number;
    moderatePct: number;
    highPct: number;
  };
  volumeCaps: {
    weeklyRunKm: number;
    thresholdMaxKm: number;
    intervalMaxKm: number;
    repetitionMaxKm: number;
    subThresholdTargetKm: number;
  };
  paceZones: PaceZones;
  recommendedWorkouts: RecommendedBaseWorkout[];
  activities: StravaActivity[];
}
