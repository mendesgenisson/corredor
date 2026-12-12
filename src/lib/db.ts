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

interface AthleteSecretRow {
  athlete_id: string;
  intervals_athlete_id: string | null;
  intervals_api_key: string | null;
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

const PAGE_SIZE = 1000;
const IN_CHUNK_SIZE = 200;

function mapRowToAthlete(row: AthleteRow, secret?: AthleteSecretRow): AthleteProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    avatarUrl: row.avatar_url || '',
    initialWeightKg:
      row.initial_weight_kg !== null && row.initial_weight_kg !== undefined
        ? Number(row.initial_weight_kg)
        : undefined,
    stravaUrl: row.strava_url || undefined,
    intervalsAthleteId: secret?.intervals_athlete_id || row.intervals_athlete_id || undefined,
    intervalsApiKey: secret?.intervals_api_key || row.intervals_api_key || undefined,
    athleteLevel: (row.athlete_level as AthleteLevel) || undefined,
    aiTrainingSummary: row.ai_training_summary || undefined,
    targetRace: row.target_race || '',
    targetDate: row.target_date || '',
    targetDistance: row.target_distance || '',
    personalRecords: row.personal_records || {},
    paceZones: row.pace_zones || DEFAULT_PACE_ZONES,
  };
}

function mapAthleteToRow(athlete: AthleteProfile, stripSecretKey: boolean): AthleteRow {
  return {
    id: athlete.id,
    name: athlete.name,
    email: athlete.email,
    phone: athlete.phone || '',
    avatar_url: athlete.avatarUrl || '',
    initial_weight_kg: athlete.initialWeightKg ?? null,
    strava_url: athlete.stravaUrl ?? null,
    intervals_athlete_id: athlete.intervalsAthleteId ?? null,
    intervals_api_key: stripSecretKey ? null : (athlete.intervalsApiKey ?? null),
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

/**
 * Busca todos os metadados (id, updated_at) de forma paginada em lotes de 1000
 * para nunca esbarrar no limite padrão de 1.000 linhas do Supabase PostgREST.
 */
async function fetchAllMetaPaginated(
  table: 'athletes' | 'workouts'
): Promise<{ data: SyncMetaRow[]; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: [], error: 'Supabase não configurado.' };

  const all: SyncMetaRow[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select('id, updated_at')
      .order('updated_at', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      return { data: [], error: error.message };
    }

    const batch = (data || []) as SyncMetaRow[];
    all.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return { data: all, error: null };
}

/**
 * Baixa registros por lista de IDs em lotes seguros (evita estouro de URL no .in()).
 */
async function fetchRowsByIdsChunked<T>(
  table: 'athletes' | 'workouts',
  columns: string,
  ids: string[]
): Promise<{ data: T[]; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase || ids.length === 0) return { data: [], error: null };

  const all: T[] = [];
  for (let i = 0; i < ids.length; i += IN_CHUNK_SIZE) {
    const chunk = ids.slice(i, i + IN_CHUNK_SIZE);
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .in('id', chunk);

    if (error) {
      return { data: [], error: error.message };
    }
    if (data) {
      all.push(...(data as T[]));
    }
  }

  return { data: all, error: null };
}

/**
 * Busca credenciais privadas do próprio usuário logado em public.athlete_secrets.
 * Se a tabela ainda não existir no Supabase, retorna mapa vazio sem quebrar o app.
 */
async function fetchOwnSecretsMap(): Promise<Map<string, AthleteSecretRow>> {
  const map = new Map<string, AthleteSecretRow>();
  const supabase = getSupabaseClient();
  if (!supabase) return map;

  try {
    const { data, error } = await supabase
      .from('athlete_secrets')
      .select('athlete_id, intervals_athlete_id, intervals_api_key, updated_at');

    if (error || !data) return map;
    for (const row of data as AthleteSecretRow[]) {
      map.set(row.athlete_id, row);
    }
  } catch {
    // Fallback silencioso caso o SQL ainda não tenha sido executado
  }
  return map;
}

async function getAuthenticatedUserEmail(): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getUser();
    return data.user?.email?.trim().toLowerCase() || null;
  } catch {
    return null;
  }
}

export async function syncAllFromSupabaseDelta(
  localAthletes: AthleteProfile[],
  localWorkouts: Workout[],
  lastSyncAt: string | null
): Promise<DeltaSyncResult | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  // 1. Consulta ultraleve paginada apenas de IDs e updated_at + chaves privadas do próprio usuário
  const [athletesMetaRes, workoutsMetaRes, secretsMap, authEmail] = await Promise.all([
    fetchAllMetaPaginated('athletes'),
    fetchAllMetaPaginated('workouts'),
    fetchOwnSecretsMap(),
    getAuthenticatedUserEmail(),
  ]);

  if (athletesMetaRes.error) {
    console.warn('Erro ao verificar metadados de atletas:', athletesMetaRes.error);
    return null;
  }

  if (workoutsMetaRes.error) {
    console.warn('Erro ao verificar metadados de treinos:', workoutsMetaRes.error);
    return null;
  }

  const athletesMeta = athletesMetaRes.data;
  const workoutsMeta = workoutsMetaRes.data;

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

  // 2. Baixa os dados completos em lotes SOMENTE dos registros novos ou alterados
  const [fetchedAthletesRes, fetchedWorkoutsRes] = await Promise.all([
    fetchRowsByIdsChunked<AthleteRow>('athletes', ATHLETE_COLUMNS, staleAthleteIds),
    fetchRowsByIdsChunked<WorkoutRow>('workouts', WORKOUT_COLUMNS, staleWorkoutIds),
  ]);

  if (fetchedAthletesRes.error) {
    console.warn('Erro ao baixar delta de atletas:', fetchedAthletesRes.error);
    return null;
  }

  if (fetchedWorkoutsRes.error) {
    console.warn('Erro ao baixar delta de treinos:', fetchedWorkoutsRes.error);
    return null;
  }

  const remoteAthleteIds = new Set(athletesMeta.map((m) => m.id));
  const remoteWorkoutIds = new Set(workoutsMeta.map((m) => m.id));

  const updatedAthleteMap = new Map(
    fetchedAthletesRes.data.map((r) => [r.id, mapRowToAthlete(r, secretsMap.get(r.id))])
  );
  const updatedWorkoutMap = new Map(
    fetchedWorkoutsRes.data.map((r) => [r.id, mapRowToWorkout(r)])
  );

  // Mescla atletas locais com o delta do servidor, aplicando sempre o secret privado do próprio dono
  const mergedAthletesMap = new Map<string, AthleteProfile>();
  for (const a of localAthletes) {
    if (remoteAthleteIds.has(a.id)) {
      const base = updatedAthleteMap.get(a.id) || a;
      const sec = secretsMap.get(a.id);
      mergedAthletesMap.set(
        a.id,
        sec
          ? {
              ...base,
              intervalsAthleteId: sec.intervals_athlete_id || base.intervalsAthleteId,
              intervalsApiKey: sec.intervals_api_key || base.intervalsApiKey,
            }
          : base
      );
    }
  }
  for (const [id, ath] of updatedAthleteMap) {
    mergedAthletesMap.set(id, ath);
  }

  const ownAthleteIds = new Set(
    Array.from(mergedAthletesMap.values())
      .filter((a) => authEmail && a.email?.trim().toLowerCase() === authEmail)
      .map((a) => a.id)
  );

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

  // Mantém todos os treinos do próprio usuário + apenas treinos CONCLUÍDOS dos amigos (economiza memória e localStorage)
  const workouts = Array.from(mergedWorkoutsMap.values())
    .filter((w) => {
      if (ownAthleteIds.size === 0) return true;
      return ownAthleteIds.has(w.athleteId) || w.status === 'completed';
    })
    .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));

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

  const [athletesRes, workoutsRes, secretsMap] = await Promise.all([
    supabase.from('athletes').select(ATHLETE_COLUMNS).order('name', { ascending: true }),
    supabase.from('workouts').select(WORKOUT_COLUMNS).order('scheduled_date', { ascending: false }),
    fetchOwnSecretsMap(),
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
    athletes: (athletesRes.data as AthleteRow[]).map((r) =>
      mapRowToAthlete(r, secretsMap.get(r.id))
    ),
    workouts: (workoutsRes.data as WorkoutRow[]).map(mapRowToWorkout),
  };
}

export async function upsertAthletesInSupabase(athletes: AthleteProfile[]): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || athletes.length === 0) return false;

  // Tenta salvar chaves sensíveis na tabela privada athlete_secrets primeiro
  let secretsTableAvailable = false;
  const secretRows: AthleteSecretRow[] = athletes
    .filter((a) => Boolean(a.intervalsApiKey || a.intervalsAthleteId))
    .map((a) => ({
      athlete_id: a.id,
      intervals_athlete_id: a.intervalsAthleteId ?? null,
      intervals_api_key: a.intervalsApiKey ?? null,
      updated_at: new Date().toISOString(),
    }));

  // Primeiro garante que o registro pai em public.athletes exista
  const initialRows = athletes.map((a) => mapAthleteToRow(a, false));
  const { error } = await supabase.from('athletes').upsert(initialRows, { onConflict: 'id' });
  if (error) {
    console.warn('Erro ao salvar atletas no Supabase:', error.message);
    return false;
  }

  if (secretRows.length > 0) {
    try {
      const { error: secErr } = await supabase
        .from('athlete_secrets')
        .upsert(secretRows, { onConflict: 'athlete_id' });
      if (!secErr) {
        secretsTableAvailable = true;
      }
    } catch {
      secretsTableAvailable = false;
    }
  }

  // Se athlete_secrets funcionou, limpa intervals_api_key da tabela pública athletes
  if (secretsTableAvailable) {
    const cleanedRows = athletes.map((a) => mapAthleteToRow(a, true));
    await supabase.from('athletes').upsert(cleanedRows, { onConflict: 'id' });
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
