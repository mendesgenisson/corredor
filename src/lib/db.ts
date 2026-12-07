import { AthleteLevel, AthleteProfile, PaceZones, Workout, WorkoutBlocks, WorkoutLog, WorkoutType } from '@/types';
import { getSupabaseClient } from './supabase';

interface AthleteRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar_url: string;
  initial_weight_kg: number | null;
  strava_url: string | null;
  intervals_athlete_id: string | null;
  intervals_api_key: string | null;
  athlete_level: string | null;
  ai_training_summary: string | null;
  target_race: string;
  target_date: string;
  target_distance: string;
  personal_records: AthleteProfile['personalRecords'] | null;
  pace_zones: PaceZones | null;
  updated_at?: string;
}

interface WorkoutRow {
  id: string;
  athlete_id: string;
  scheduled_date: string;
  title: string;
  type: string;
  estimated_distance_km: number;
  blocks: WorkoutBlocks | null;
  coach_notes: string | null;
  status: string;
  log: WorkoutLog | null;
  updated_at?: string;
}

const DEFAULT_PACE_ZONES: PaceZones = {
  vdot: 35,
  z1_recovery: '6:50 /km - 7:30 /km',
  z2_aerobic: '6:05 /km - 6:40 /km',
  z3_tempo: '5:35 /km - 6:00 /km',
  z4_threshold: '5:15 /km - 5:30 /km',
  z5_interval: '4:50 /km - 5:10 /km',
};

function mapRowToAthlete(row: AthleteRow): AthleteProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    avatarUrl: row.avatar_url || '',
    initialWeightKg: row.initial_weight_kg !== null && row.initial_weight_kg !== undefined
      ? Number(row.initial_weight_kg)
      : undefined,
    stravaUrl: row.strava_url || undefined,
    intervalsAthleteId: row.intervals_athlete_id || undefined,
    intervalsApiKey: row.intervals_api_key || undefined,
    athleteLevel: (row.athlete_level as AthleteLevel) || undefined,
    aiTrainingSummary: row.ai_training_summary || undefined,
    targetRace: row.target_race || '',
    targetDate: row.target_date || '',
    targetDistance: row.target_distance || '',
    personalRecords: row.personal_records || {},
    paceZones: row.pace_zones || DEFAULT_PACE_ZONES,
  };
}

function mapAthleteToRow(athlete: AthleteProfile): AthleteRow {
  return {
    id: athlete.id,
    name: athlete.name,
    email: athlete.email,
    phone: athlete.phone || '',
    avatar_url: athlete.avatarUrl || '',
    initial_weight_kg: athlete.initialWeightKg ?? null,
    strava_url: athlete.stravaUrl ?? null,
    intervals_athlete_id: athlete.intervalsAthleteId ?? null,
    intervals_api_key: athlete.intervalsApiKey ?? null,
    athlete_level: athlete.athleteLevel ?? null,
    ai_training_summary: athlete.aiTrainingSummary ?? null,
    target_race: athlete.targetRace || '',
    target_date: athlete.targetDate || '',
    target_distance: athlete.targetDistance || '',
    personal_records: athlete.personalRecords || {},
    pace_zones: athlete.paceZones,
    updated_at: new Date().toISOString(),
  };
}

function mapRowToWorkout(row: WorkoutRow): Workout {
  return {
    id: row.id,
    athleteId: row.athlete_id,
    scheduledDate: row.scheduled_date,
    title: row.title,
    type: row.type as WorkoutType,
    estimatedDistanceKm: Number(row.estimated_distance_km || 0),
    blocks: row.blocks || { warmup: '', main: '', cooldown: '' },
    coachNotes: row.coach_notes || undefined,
    status: (row.status as Workout['status']) || 'pending',
    log: row.log || undefined,
  };
}

function mapWorkoutToRow(workout: Workout): WorkoutRow {
  return {
    id: workout.id,
    athlete_id: workout.athleteId,
    scheduled_date: workout.scheduledDate,
    title: workout.title,
    type: workout.type,
    estimated_distance_km: workout.estimatedDistanceKm ?? 0,
    blocks: workout.blocks,
    coach_notes: workout.coachNotes ?? null,
    status: workout.status,
    log: workout.log ?? null,
    updated_at: new Date().toISOString(),
  };
}

const ATHLETE_COLUMNS =
  'id, name, email, phone, avatar_url, initial_weight_kg, strava_url, intervals_athlete_id, intervals_api_key, athlete_level, ai_training_summary, target_race, target_date, target_distance, personal_records, pace_zones';

const WORKOUT_COLUMNS =
  'id, athlete_id, scheduled_date, title, type, estimated_distance_km, blocks, coach_notes, status, log';

interface SyncMetaRow {
  id: string;
  updated_at: string;
}

export interface DeltaSyncResult {
  athletes: AthleteProfile[];
  workouts: Workout[];
  serverTimestamp: string;
  downloadedAthletes: number;
  downloadedWorkouts: number;
  isRemoteEmpty: boolean;
}

export async function syncAllFromSupabaseDelta(
  localAthletes: AthleteProfile[],
  localWorkouts: Workout[],
  lastSyncAt: string | null
): Promise<DeltaSyncResult | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  // 1. Consulta ultraleve apenas de IDs e updated_at (~50 bytes por linha)
  const [athletesMetaRes, workoutsMetaRes] = await Promise.all([
    supabase.from('athletes').select('id, updated_at'),
    supabase.from('workouts').select('id, updated_at'),
  ]);

  if (athletesMetaRes.error) {
    console.warn('Erro ao verificar metadados de atletas:', athletesMetaRes.error.message);
    return null;
  }

  if (workoutsMetaRes.error) {
    console.warn('Erro ao verificar metadados de treinos:', workoutsMetaRes.error.message);
    return null;
  }

  const athletesMeta = (athletesMetaRes.data || []) as SyncMetaRow[];
  const workoutsMeta = (workoutsMetaRes.data || []) as SyncMetaRow[];

  if (athletesMeta.length === 0 && workoutsMeta.length === 0) {
    return {
      athletes: [],
      workouts: [],
      serverTimestamp: new Date().toISOString(),
      downloadedAthletes: 0,
      downloadedWorkouts: 0,
      isRemoteEmpty: true,
    };
  }

  const lastSyncMs = lastSyncAt ? Date.parse(lastSyncAt) : Number.NaN;
  const hasValidLastSync = Number.isFinite(lastSyncMs);

  const localAthleteIds = new Set(localAthletes.map((a) => a.id));
  const localWorkoutIds = new Set(localWorkouts.map((w) => w.id));

  const staleAthleteIds = athletesMeta
    .filter((m) => {
      if (!localAthleteIds.has(m.id) || !hasValidLastSync) return true;
      const rowMs = Date.parse(m.updated_at);
      return Number.isNaN(rowMs) || rowMs > lastSyncMs;
    })
    .map((m) => m.id);

  const staleWorkoutIds = workoutsMeta
    .filter((m) => {
      if (!localWorkoutIds.has(m.id) || !hasValidLastSync) return true;
      const rowMs = Date.parse(m.updated_at);
      return Number.isNaN(rowMs) || rowMs > lastSyncMs;
    })
    .map((m) => m.id);

  // 2. Baixa os dados completos SOMENTE dos registros novos ou alterados
  const [fetchedAthletesRes, fetchedWorkoutsRes] = await Promise.all([
    staleAthleteIds.length > 0
      ? supabase.from('athletes').select(ATHLETE_COLUMNS).in('id', staleAthleteIds)
      : Promise.resolve({ data: [], error: null }),
    staleWorkoutIds.length > 0
      ? supabase.from('workouts').select(WORKOUT_COLUMNS).in('id', staleWorkoutIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (fetchedAthletesRes.error) {
    console.warn('Erro ao baixar delta de atletas:', fetchedAthletesRes.error.message);
    return null;
  }

  if (fetchedWorkoutsRes.error) {
    console.warn('Erro ao baixar delta de treinos:', fetchedWorkoutsRes.error.message);
    return null;
  }

  const remoteAthleteIds = new Set(athletesMeta.map((m) => m.id));
  const remoteWorkoutIds = new Set(workoutsMeta.map((m) => m.id));

  const updatedAthleteMap = new Map(
    ((fetchedAthletesRes.data || []) as AthleteRow[]).map((r) => [r.id, mapRowToAthlete(r)])
  );
  const updatedWorkoutMap = new Map(
    ((fetchedWorkoutsRes.data || []) as WorkoutRow[]).map((r) => [r.id, mapRowToWorkout(r)])
  );

  // Mescla atletas locais com o delta do servidor e remove excluídos
  const mergedAthletesMap = new Map<string, AthleteProfile>();
  for (const a of localAthletes) {
    if (remoteAthleteIds.has(a.id)) {
      mergedAthletesMap.set(a.id, updatedAthleteMap.get(a.id) || a);
    }
  }
  for (const [id, ath] of updatedAthleteMap) {
    mergedAthletesMap.set(id, ath);
  }

  const mergedWorkoutsMap = new Map<string, Workout>();
  for (const w of localWorkouts) {
    if (remoteWorkoutIds.has(w.id)) {
      mergedWorkoutsMap.set(w.id, updatedWorkoutMap.get(w.id) || w);
    }
  }
  for (const [id, wk] of updatedWorkoutMap) {
    mergedWorkoutsMap.set(id, wk);
  }

  // Calcula o maior updated_at vindo do servidor para evitar clock skew
  let maxServerMs = hasValidLastSync ? lastSyncMs : 0;
  for (const m of [...athletesMeta, ...workoutsMeta]) {
    const ms = Date.parse(m.updated_at);
    if (Number.isFinite(ms) && ms > maxServerMs) {
      maxServerMs = ms;
    }
  }
  const serverTimestamp =
    maxServerMs > 0 ? new Date(maxServerMs).toISOString() : new Date().toISOString();

  const athletes = Array.from(mergedAthletesMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'pt-BR')
  );
  const workouts = Array.from(mergedWorkoutsMap.values()).sort((a, b) =>
    b.scheduledDate.localeCompare(a.scheduledDate)
  );

  return {
    athletes,
    workouts,
    serverTimestamp,
    downloadedAthletes: updatedAthleteMap.size,
    downloadedWorkouts: updatedWorkoutMap.size,
    isRemoteEmpty: false,
  };
}

export async function loadAllFromSupabase(): Promise<{
  athletes: AthleteProfile[];
  workouts: Workout[];
} | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const [athletesRes, workoutsRes] = await Promise.all([
    supabase.from('athletes').select(ATHLETE_COLUMNS).order('name', { ascending: true }),
    supabase.from('workouts').select(WORKOUT_COLUMNS).order('scheduled_date', { ascending: false }),
  ]);

  if (athletesRes.error) {
    console.warn('Erro ao carregar atletas do Supabase:', athletesRes.error.message);
    return null;
  }

  if (workoutsRes.error) {
    console.warn('Erro ao carregar treinos do Supabase:', workoutsRes.error.message);
    return null;
  }

  return {
    athletes: (athletesRes.data as AthleteRow[]).map(mapRowToAthlete),
    workouts: (workoutsRes.data as WorkoutRow[]).map(mapRowToWorkout),
  };
}

export async function upsertAthletesInSupabase(athletes: AthleteProfile[]): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || athletes.length === 0) return false;

  const rows = athletes.map(mapAthleteToRow);
  const { error } = await supabase.from('athletes').upsert(rows, { onConflict: 'id' });
  if (error) {
    console.warn('Erro ao salvar atletas no Supabase:', error.message);
    return false;
  }
  return true;
}

export async function upsertAthleteInSupabase(athlete: AthleteProfile): Promise<boolean> {
  return upsertAthletesInSupabase([athlete]);
}

export async function deleteAthleteInSupabase(athleteId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const { error } = await supabase.from('athletes').delete().eq('id', athleteId);
  if (error) {
    console.warn('Erro ao excluir atleta no Supabase:', error.message);
    return false;
  }
  return true;
}

export async function upsertWorkoutsInSupabase(workouts: Workout[]): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || workouts.length === 0) return false;

  const rows = workouts.map(mapWorkoutToRow);
  const { error } = await supabase.from('workouts').upsert(rows, { onConflict: 'id' });
  if (error) {
    console.warn('Erro ao salvar treinos no Supabase:', error.message);
    return false;
  }
  return true;
}

export async function upsertWorkoutInSupabase(workout: Workout): Promise<boolean> {
  return upsertWorkoutsInSupabase([workout]);
}

export async function deleteWorkoutInSupabase(workoutId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const { error } = await supabase.from('workouts').delete().eq('id', workoutId);
  if (error) {
    console.warn('Erro ao excluir treino no Supabase:', error.message);
    return false;
  }
  return true;
}

export async function replaceAthletePendingWorkoutsInSupabase(
  athleteId: string,
  newWorkouts: Workout[]
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const { error: deleteErr } = await supabase
    .from('workouts')
    .delete()
    .eq('athlete_id', athleteId)
    .eq('status', 'pending');

  if (deleteErr) {
    console.warn('Erro ao limpar treinos pendentes no Supabase:', deleteErr.message);
    return false;
  }

  if (newWorkouts.length === 0) return true;
  return upsertWorkoutsInSupabase(newWorkouts);
}
