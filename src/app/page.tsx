'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { UserRole, AthleteProfile, Workout, PaceZones, StravaActivity } from '@/types';
import { MOCK_ATHLETES, MOCK_WORKOUTS } from '@/lib/mockData';
import { syncWorkoutTextWithZones } from '@/lib/vdot';
import { AthleteView } from '@/components/athlete/AthleteView';
import { CoachView } from '@/components/coach/CoachView';
import { LoginScreen } from '@/components/auth/LoginScreen';
import { Flame, Smartphone, Laptop, Users, Database, RefreshCw, Watch, CheckCircle2, LogOut, Loader2 } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { formatIsoDateLocal } from '@/lib/weekUtils';
import { mergeGarminRunsIntoWorkouts } from '@/lib/garminSync';
import {
  deleteAthleteInSupabase,
  replaceAthletePendingWorkoutsInSupabase,
  syncAllFromSupabaseDelta,
  upsertAthleteInSupabase,
  upsertAthletesInSupabase,
  upsertWorkoutInSupabase,
  upsertWorkoutsInSupabase,
} from '@/lib/db';

const STORAGE_KEY_ATHLETES = 'pacerun_athletes_v2';
const STORAGE_KEY_WORKOUTS = 'pacerun_workouts_v2';
const STORAGE_KEY_LAST_SYNC = 'pacerun_last_sync_at_v2';
const STORAGE_KEY_SYNC_CHECKED_AT = 'pacerun_sync_checked_at_v2';
const STORAGE_KEY_GARMIN_SYNC_AT = 'pacerun_garmin_sync_at_v2';
const SYNC_COOLDOWN_MS = 60_000;
const GARMIN_SYNC_COOLDOWN_MS = 5 * 60 * 1000;

type DbStatus = 'local' | 'connecting' | 'connected' | 'error';
type AuthState = 'checking' | 'unauthenticated' | 'authenticated';

export default function Home() {
  const [authState, setAuthState] = useState<AuthState>(() =>
    isSupabaseConfigured() ? 'checking' : 'authenticated'
  );
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole>('athlete');
  const [athletes, setAthletes] = useState<AthleteProfile[]>(MOCK_ATHLETES);
  const [workouts, setWorkouts] = useState<Workout[]>(MOCK_WORKOUTS);
  const [selectedAthleteId, setSelectedAthleteId] = useState<string>(MOCK_ATHLETES[0]?.id || 'ath-genisson');
  const [dbStatus, setDbStatus] = useState<DbStatus>('local');
  const [isSyncingManual, setIsSyncingManual] = useState(false);
  const [isSyncingGarmin, setIsSyncingGarmin] = useState(false);
  const [garminSyncNotice, setGarminSyncNotice] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setAuthState('authenticated');
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (data.session) {
        setUserEmail(data.session.user?.email || null);
        setAuthState('authenticated');
      } else {
        setUserEmail(null);
        setAuthState('unauthenticated');
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session) {
        setUserEmail(session.user?.email || null);
        setAuthState('authenticated');
      } else {
        setUserEmail(null);
        setAuthState('unauthenticated');
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  const markCheckedNow = () => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY_SYNC_CHECKED_AT, String(Date.now()));
    } catch {
      // ignora erro de quota
    }
  };

  const showNotice = useCallback((msg: string, durationMs = 5000) => {
    setGarminSyncNotice(msg);
    setTimeout(() => {
      setGarminSyncNotice((curr) => (curr === msg ? null : curr));
    }, durationMs);
  }, []);

  const syncGarminActivities = useCallback(
    async (
      force = false,
      targetAthlete?: AthleteProfile,
      baseWorkouts?: Workout[]
    ) => {
      if (typeof window === 'undefined') return;

      const ath =
        targetAthlete ??
        athletes.find((a) => a.id === selectedAthleteId) ??
        athletes[0];

      if (!ath?.intervalsApiKey) return;

      if (!force) {
        try {
          const lastStr = localStorage.getItem(STORAGE_KEY_GARMIN_SYNC_AT);
          const lastMs = lastStr ? parseInt(lastStr, 10) : 0;
          if (lastMs > 0 && Date.now() - lastMs < GARMIN_SYNC_COOLDOWN_MS) {
            return;
          }
        } catch {
          // segue para a sincronização
        }
      }

      setIsSyncingGarmin(true);
      try {
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - 7);

        const response = await fetch('/api/intervals/activities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            athleteId: ath.intervalsAthleteId || '0',
            apiKey: ath.intervalsApiKey,
            startDate: formatIsoDateLocal(start),
            endDate: formatIsoDateLocal(end),
            rawOnly: true,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          if (force) {
            showNotice(data.error || 'Erro ao sincronizar corridas do Garmin.', 4500);
          }
          return;
        }

        const fetchedRuns = Array.isArray(data?.activities)
          ? (data.activities as StravaActivity[])
          : [];

        const currentWks = baseWorkouts ?? workouts;
        const merged = mergeGarminRunsIntoWorkouts(ath.id, currentWks, fetchedRuns);

        if (merged.changedWorkouts.length > 0) {
          setWorkouts(merged.updatedWorkouts);
          try {
            localStorage.setItem(
              STORAGE_KEY_WORKOUTS,
              JSON.stringify(merged.updatedWorkouts)
            );
          } catch (e) {
            console.warn('Erro ao salvar treinos Garmin no localStorage:', e);
          }

          void upsertWorkoutsInSupabase(merged.changedWorkouts);
          markCheckedNow();

          showNotice(
            `${merged.changedWorkouts.length} corrida(s) do Garmin sincronizada(s) na semana!`
          );
        } else if (force) {
          showNotice('Garmin atualizado — nenhuma corrida nova nos últimos 7 dias.', 4000);
        }

        try {
          localStorage.setItem(STORAGE_KEY_GARMIN_SYNC_AT, String(Date.now()));
        } catch {
          // ignora erro de quota
        }
      } catch {
        if (force) {
          showNotice('Não foi possível conectar ao Garmin / Intervals.icu agora.', 4000);
        }
      } finally {
        setIsSyncingGarmin(false);
      }
    },
    [athletes, selectedAthleteId, workouts, showNotice]
  );

  const syncWithSupabase = useCallback(
    async (
      force = false,
      seedAthletes?: AthleteProfile[],
      seedWorkouts?: Workout[],
      hasLocalCache = false,
      autoSyncGarmin = false
    ) => {
      if (typeof window === 'undefined' || !isSupabaseConfigured()) return;

      const localAth = seedAthletes ?? athletes;
      const localWks = seedWorkouts ?? workouts;

      if (!force && hasLocalCache) {
        try {
          const checkedStr = localStorage.getItem(STORAGE_KEY_SYNC_CHECKED_AT);
          const checkedMs = checkedStr ? parseInt(checkedStr, 10) : 0;
          if (checkedMs > 0 && Date.now() - checkedMs < SYNC_COOLDOWN_MS) {
            setDbStatus('connected');
            if (autoSyncGarmin) {
              const target =
                localAth.find((a) => a.id === selectedAthleteId) ?? localAth[0];
              void syncGarminActivities(false, target, localWks);
            }
            return;
          }
        } catch {
          // segue para o sync
        }
      }

      if (force) {
        setIsSyncingManual(true);
      } else {
        setDbStatus('connecting');
      }

      try {
        const lastSyncAt = localStorage.getItem(STORAGE_KEY_LAST_SYNC);
        const delta = await syncAllFromSupabaseDelta(localAth, localWks, lastSyncAt);

        if (!delta) {
          setDbStatus('error');
          if (autoSyncGarmin) {
            const target =
              localAth.find((a) => a.id === selectedAthleteId) ?? localAth[0];
            void syncGarminActivities(false, target, localWks);
          }
          return;
        }

        if (delta.isRemoteEmpty) {
          // Banco ainda vazio: envia os dados locais iniciais para a nuvem uma única vez
          const okAthletes = await upsertAthletesInSupabase(localAth);
          const okWorkouts = await upsertWorkoutsInSupabase(localWks);
          if (okAthletes || okWorkouts) {
            localStorage.setItem(STORAGE_KEY_LAST_SYNC, new Date().toISOString());
            markCheckedNow();
            setDbStatus('connected');
          } else {
            setDbStatus('error');
          }
          if (autoSyncGarmin) {
            const target =
              localAth.find((a) => a.id === selectedAthleteId) ?? localAth[0];
            void syncGarminActivities(false, target, localWks);
          }
          return;
        }

        const hasDownloadedChanges =
          delta.downloadedAthletes > 0 ||
          delta.downloadedWorkouts > 0 ||
          delta.athletes.length !== localAth.length ||
          delta.workouts.length !== localWks.length;

        if (hasDownloadedChanges || force) {
          setAthletes(delta.athletes);
          setWorkouts(delta.workouts);
          setSelectedAthleteId((cur) =>
            delta.athletes.some((a) => a.id === cur) ? cur : delta.athletes[0]?.id || ''
          );
          try {
            localStorage.setItem(STORAGE_KEY_ATHLETES, JSON.stringify(delta.athletes));
            localStorage.setItem(STORAGE_KEY_WORKOUTS, JSON.stringify(delta.workouts));
          } catch (e) {
            console.warn('Erro ao atualizar cache local:', e);
          }
        }

        localStorage.setItem(STORAGE_KEY_LAST_SYNC, delta.serverTimestamp);
        markCheckedNow();
        setDbStatus('connected');

        if (autoSyncGarmin) {
          const target =
            delta.athletes.find((a) => a.id === selectedAthleteId) ?? delta.athletes[0];
          void syncGarminActivities(false, target, delta.workouts);
        }
      } catch {
        setDbStatus('error');
      } finally {
        setIsSyncingManual(false);
      }
    },
    [athletes, workouts, selectedAthleteId, syncGarminActivities]
  );

  // Carrega dados do localStorage, sincroniza delta com Supabase e puxa corridas do Garmin (5min cooldown)
  useEffect(() => {
    if (typeof window === 'undefined' || authState !== 'authenticated') return;

    let initialAthletes = MOCK_ATHLETES;
    let initialWorkouts = MOCK_WORKOUTS;
    let hasLocalCache = false;

    try {
      const savedAthletes = localStorage.getItem(STORAGE_KEY_ATHLETES);
      if (savedAthletes) {
        const parsed = JSON.parse(savedAthletes);
        if (Array.isArray(parsed) && parsed.length > 0) {
          initialAthletes = parsed;
          setAthletes(parsed);
          hasLocalCache = true;
        }
      }
      const savedWorkouts = localStorage.getItem(STORAGE_KEY_WORKOUTS);
      if (savedWorkouts) {
        const parsedW = JSON.parse(savedWorkouts);
        if (Array.isArray(parsedW) && parsedW.length > 0) {
          initialWorkouts = parsedW;
          setWorkouts(parsedW);
        }
      }
    } catch (err) {
      console.warn('Erro ao carregar dados salvos do localStorage:', err);
    }

    if (isSupabaseConfigured()) {
      void syncWithSupabase(false, initialAthletes, initialWorkouts, hasLocalCache, true);
    } else {
      void syncGarminActivities(false, initialAthletes[0], initialWorkouts);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState]);

  const currentAthlete = athletes.find((a) => a.id === selectedAthleteId) || athletes[0];

  const handleUpdateWorkout = (updated: Workout) => {
    setWorkouts((prev) => {
      const next = prev.map((w) => (w.id === updated.id ? updated : w));
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_WORKOUTS, JSON.stringify(next));
        } catch (e) {
          console.error(e);
        }
      }
      return next;
    });
    void upsertWorkoutInSupabase(updated);
    markCheckedNow();
  };

  const handleAddWorkout = (newW: Workout) => {
    setWorkouts((prev) => {
      const next = [newW, ...prev];
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_WORKOUTS, JSON.stringify(next));
        } catch (e) {
          console.error(e);
        }
      }
      return next;
    });
    void upsertWorkoutInSupabase(newW);
    markCheckedNow();
  };

  const handleUpdatePaceZones = (athleteId: string, zones: PaceZones, new5kTime?: string) => {
    // 1. Atualiza dados do atleta (Zonas de ritmo e recorde de 5k)
    const existingAthlete = athletes.find((a) => a.id === athleteId);

    setAthletes((prev) => {
      const updated = prev.map((a) => {
        if (a.id !== athleteId) return a;
        return {
          ...a,
          paceZones: zones,
          personalRecords: {
            ...a.personalRecords,
            ...(new5kTime ? { '5k': new5kTime } : {}),
          },
        };
      });

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_ATHLETES, JSON.stringify(updated));
        } catch (e) {
          console.error('Erro ao salvar atletas no localStorage:', e);
        }
      }

      return updated;
    });

    if (existingAthlete) {
      const nextAthlete: AthleteProfile = {
        ...existingAthlete,
        paceZones: zones,
        personalRecords: {
          ...existingAthlete.personalRecords,
          ...(new5kTime ? { '5k': new5kTime } : {}),
        },
      };
      if (JSON.stringify(existingAthlete) !== JSON.stringify(nextAthlete)) {
        void upsertAthleteInSupabase(nextAthlete);
        markCheckedNow();
      }
    }

    // Também atualiza em memória nos mocks para garantir consistência
    const targetMock = MOCK_ATHLETES.find((m) => m.id === athleteId);
    if (targetMock) {
      targetMock.paceZones = zones;
      if (new5kTime) targetMock.personalRecords['5k'] = new5kTime;
    }

    // 2. Atualiza apenas os treinos cujos blocos realmente mudaram de ritmo
    const changedAthleteWorkouts = workouts
      .filter((w) => w.athleteId === athleteId)
      .map((w) => {
        const nextBlocks = {
          warmup: syncWorkoutTextWithZones(w.blocks.warmup, zones),
          main: syncWorkoutTextWithZones(w.blocks.main, zones),
          cooldown: syncWorkoutTextWithZones(w.blocks.cooldown, zones),
        };
        const changed =
          nextBlocks.warmup !== w.blocks.warmup ||
          nextBlocks.main !== w.blocks.main ||
          nextBlocks.cooldown !== w.blocks.cooldown;
        return changed ? { ...w, blocks: nextBlocks } : null;
      })
      .filter((w): w is Workout => w !== null);

    setWorkouts((prev) => {
      const updated = prev.map((w) => {
        if (w.athleteId !== athleteId) return w;

        return {
          ...w,
          blocks: {
            warmup: syncWorkoutTextWithZones(w.blocks.warmup, zones),
            main: syncWorkoutTextWithZones(w.blocks.main, zones),
            cooldown: syncWorkoutTextWithZones(w.blocks.cooldown, zones),
          },
        };
      });

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_WORKOUTS, JSON.stringify(updated));
        } catch (e) {
          console.error('Erro ao salvar treinos no localStorage:', e);
        }
      }

      return updated;
    });

    if (changedAthleteWorkouts.length > 0) {
      void upsertWorkoutsInSupabase(changedAthleteWorkouts);
      markCheckedNow();
    }
  };

  const handleUpdateAthlete = (updatedAthlete: AthleteProfile) => {
    const existing = athletes.find((a) => a.id === updatedAthlete.id);
    if (existing && JSON.stringify(existing) === JSON.stringify(updatedAthlete)) {
      return;
    }

    setAthletes((prev) => {
      const updated = prev.map((a) => (a.id === updatedAthlete.id ? updatedAthlete : a));
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_ATHLETES, JSON.stringify(updated));
        } catch (e) {
          console.error('Erro ao atualizar atleta no localStorage:', e);
        }
      }
      return updated;
    });

    const targetMock = MOCK_ATHLETES.find((m) => m.id === updatedAthlete.id);
    if (targetMock) {
      Object.assign(targetMock, updatedAthlete);
    }

    void upsertAthleteInSupabase(updatedAthlete);
    markCheckedNow();

    // Se configurou/alterou a chave do Intervals.icu agora, já puxa as corridas recentes do Garmin
    if (
      updatedAthlete.intervalsApiKey &&
      (!existing ||
        existing.intervalsApiKey !== updatedAthlete.intervalsApiKey ||
        existing.intervalsAthleteId !== updatedAthlete.intervalsAthleteId)
    ) {
      void syncGarminActivities(true, updatedAthlete, workouts);
    }
  };

  const handleReplaceAthleteWeeklyWorkouts = (athleteId: string, newWorkouts: Workout[]) => {
    setWorkouts((prev) => {
      const kept = prev.filter((w) => !(w.athleteId === athleteId && w.status === 'pending'));
      const updated = [...newWorkouts, ...kept];
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_WORKOUTS, JSON.stringify(updated));
        } catch (e) {
          console.error('Erro ao atualizar planilha semanal no localStorage:', e);
        }
      }
      return updated;
    });

    void replaceAthletePendingWorkoutsInSupabase(athleteId, newWorkouts);
    markCheckedNow();
  };

  const handleDeleteAthlete = (athleteId: string) => {
    setAthletes((prev) => {
      const updated = prev.filter((a) => a.id !== athleteId);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_ATHLETES, JSON.stringify(updated));
        } catch (e) {
          console.error('Erro ao excluir atleta no localStorage:', e);
        }
      }
      return updated;
    });

    // Remove também todos os treinos vinculados a este atleta
    setWorkouts((prev) => {
      const updated = prev.filter((w) => w.athleteId !== athleteId);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_WORKOUTS, JSON.stringify(updated));
        } catch (e) {
          console.error('Erro ao excluir treinos do atleta no localStorage:', e);
        }
      }
      return updated;
    });

    // Se o atleta atualmente selecionado na visão do atleta foi o excluído, seleciona outro
    setSelectedAthleteId((current) => {
      if (current === athleteId) {
        const remaining = athletes.filter((a) => a.id !== athleteId);
        return remaining.length > 0 ? remaining[0].id : '';
      }
      return current;
    });

    void deleteAthleteInSupabase(athleteId);
    markCheckedNow();
  };

  if (authState === 'checking') {
    return (
      <div className="min-h-screen bg-[#F7F7FA] flex flex-col items-center justify-center gap-3 text-[#6D6D78]">
        <Loader2 className="h-7 w-7 animate-spin text-[#FC4C02]" />
        <span className="text-xs font-semibold">Verificando sessão...</span>
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen bg-[#F7F7FA] text-[#242428] flex flex-col">
      {/* Top Header Global - Estilo Strava */}
      <header className="sticky top-0 z-40 border-b border-[#E5E5EA] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 h-14">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FC4C02] text-white shadow-sm">
              <Flame className="h-5 w-5 fill-white/20" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-black tracking-tight text-[#242428]">
                PACE<span className="text-[#FC4C02]">RUN</span>
              </span>
              <span className="hidden sm:inline-block text-[11px] text-[#6D6D78] font-medium">
                Assessoria Esportiva
              </span>
            </div>
          </div>

          {/* Switcher de Visão (Atleta PWA vs Treinador) */}
          <div className="flex items-center gap-3 h-full">
            {role === 'athlete' && athletes.length > 1 && (
              <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] px-2.5 py-1.5 text-xs">
                <Users className="h-3.5 w-3.5 text-[#6D6D78]" />
                <select
                  value={selectedAthleteId}
                  onChange={(e) => setSelectedAthleteId(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#242428] focus:outline-none cursor-pointer"
                >
                  {athletes.map((a) => (
                    <option key={a.id} value={a.id} className="bg-white text-[#242428]">
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <nav className="flex items-center h-full gap-1 sm:gap-2">
              <button
                onClick={() => setRole('athlete')}
                className={`flex items-center gap-1.5 h-full px-3 text-xs font-bold border-b-2 transition-colors ${
                  role === 'athlete'
                    ? 'border-[#FC4C02] text-[#FC4C02]'
                    : 'border-transparent text-[#6D6D78] hover:text-[#242428]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Visão Atleta</span>
              </button>

              <button
                onClick={() => setRole('coach')}
                className={`flex items-center gap-1.5 h-full px-3 text-xs font-bold border-b-2 transition-colors ${
                  role === 'coach'
                    ? 'border-[#FC4C02] text-[#FC4C02]'
                    : 'border-transparent text-[#6D6D78] hover:text-[#242428]'
                }`}
              >
                <Laptop className="h-3.5 w-3.5" />
                <span>Painel Treinador</span>
              </button>
            </nav>

            {currentAthlete?.intervalsApiKey && (
              <button
                type="button"
                disabled={isSyncingGarmin}
                onClick={() => void syncGarminActivities(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FC4C02]/30 bg-[#FFF2EC] hover:bg-[#FC4C02] hover:text-white disabled:opacity-60 px-2.5 py-1.5 text-[11px] font-bold text-[#FC4C02] transition-all shrink-0"
                title="Buscar atividades recentes do Garmin (via Intervals.icu)"
              >
                <Watch className={`h-3.5 w-3.5 ${isSyncingGarmin ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">
                  {isSyncingGarmin ? 'Sincronizando...' : 'Sincronizar Garmin'}
                </span>
              </button>
            )}

            {isSupabaseConfigured() && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-[#6D6D78] transition-colors shrink-0"
                title={userEmail ? `Sair (${userEmail})` : 'Sair'}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {garminSyncNotice && (
        <div className="mx-auto w-full max-w-5xl px-4 pt-3">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 shadow-xs">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {garminSyncNotice}
            </span>
          </div>
        </div>
      )}

      {/* Conteúdo Principal */}
      <main className="flex-1">
        {role === 'athlete' ? (
          currentAthlete ? (
            <AthleteView
              athlete={currentAthlete}
              workouts={workouts}
              onUpdateWorkout={handleUpdateWorkout}
            />
          ) : (
            <div className="mx-auto max-w-md p-8 text-center text-sm text-[#6D6D78]">
              Nenhum atleta cadastrado no momento.
            </div>
          )
        ) : (
          <CoachView
            athletes={athletes}
            workouts={workouts}
            onAddWorkout={handleAddWorkout}
            onReplaceAthleteWeeklyWorkouts={handleReplaceAthleteWeeklyWorkouts}
            onUpdatePaceZones={handleUpdatePaceZones}
            onUpdateAthlete={handleUpdateAthlete}
            onDeleteAthlete={handleDeleteAthlete}
          />
        )}
      </main>

      {/* Footer discreto com status do banco */}
      <footer className="border-t border-[#E5E5EA] bg-white py-4 px-4 text-xs text-[#6D6D78]">
        <div className="mx-auto flex max-w-5xl flex-col sm:flex-row items-center justify-between gap-2">
          <span>PaceRun © 2026 • Assessoria de Corrida &amp; PWA</span>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5EA] bg-[#F7F7FA] px-2.5 py-1 text-[11px] font-semibold">
              <span
                className={`h-2 w-2 rounded-full ${
                  dbStatus === 'connected'
                    ? 'bg-emerald-500'
                    : dbStatus === 'connecting'
                    ? 'bg-amber-400 animate-pulse'
                    : dbStatus === 'error'
                    ? 'bg-rose-500'
                    : 'bg-slate-400'
                }`}
              />
              <Database className="h-3 w-3 text-[#6D6D78]" />
              {dbStatus === 'connected'
                ? 'Supabase Conectado (nuvem)'
                : dbStatus === 'connecting'
                ? 'Conectando ao Supabase...'
                : dbStatus === 'error'
                ? 'Erro ao conectar Supabase (usando cache local)'
                : 'Modo Local (sem banco na nuvem)'}
            </span>

            {isSupabaseConfigured() && (
              <button
                type="button"
                disabled={isSyncingManual}
                onClick={() => void syncWithSupabase(true)}
                className="inline-flex items-center gap-1 rounded-full border border-[#E5E5EA] bg-white hover:border-[#FC4C02] hover:text-[#FC4C02] disabled:opacity-50 px-2.5 py-1 text-[11px] font-bold text-[#242428] transition-colors"
                title="Forçar sincronização delta com a nuvem"
              >
                <RefreshCw className={`h-3 w-3 ${isSyncingManual ? 'animate-spin text-[#FC4C02]' : ''}`} />
                Sincronizar
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
