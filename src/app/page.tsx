'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { UserRole, AthleteProfile, Workout, PaceZones, StravaActivity, AthleteJourneyConfig } from '@/types';
import { MOCK_ATHLETES, MOCK_WORKOUTS } from '@/lib/mockData';
import { calculatePaceZonesFrom5k, syncWorkoutTextWithZones } from '@/lib/vdot';
import { AthleteView } from '@/components/athlete/AthleteView';
import { CoachView } from '@/components/coach/CoachView';
import { LoginScreen } from '@/components/auth/LoginScreen';
import { BiometricLockScreen } from '@/components/auth/BiometricLockScreen';
import { HealthSyncCard } from '@/components/athlete/HealthSyncCard';
import { GarminSyncConfirmModal } from '@/components/athlete/GarminSyncConfirmModal';
import { Smartphone, Laptop, Users, Database, RefreshCw, Watch, CheckCircle2, LogOut, Loader2, Fingerprint, Menu, X, HeartPulse } from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { formatIsoDateLocal } from '@/lib/weekUtils';
import { mergeGarminRunsIntoWorkouts } from '@/lib/garminSync';
import {
  generateNextWeekPlanFromPrevious,
  getMondayFromIso,
} from '@/lib/nextWeekGenerator';
import {
  clearBiometricUnlockedInSession,
  disableBiometricLock,
  isBiometricEnabled,
  isBiometricSupported,
  isBiometricUnlockedInSession,
  markBiometricUnlockedInSession,
  registerBiometricLock,
} from '@/lib/biometricLock';
import {
  deleteAthleteInSupabase,
  deleteWorkoutInSupabase,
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
const STORAGE_KEY_DISMISSED_GARMIN = 'pacerun_dismissed_garmin_ids_v1';
const SYNC_COOLDOWN_MS = 60_000;
const GARMIN_SYNC_COOLDOWN_MS = 5 * 60 * 1000;
const BIOMETRIC_IDLE_LOCK_MS = 2 * 60 * 1000;

function buildInitialsAvatar(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : (name.trim().slice(0, 2) || 'PR').toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="80" fill="#064E3B"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ECFDF5" font-family="Arial,sans-serif" font-size="60" font-weight="800">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function createDefaultAthleteForUser(
  userId: string,
  email: string,
  fullName?: string | null
): AthleteProfile {
  const cleanName = fullName?.trim() || email.split('@')[0] || 'Novo Atleta';
  return {
    id: `ath-${userId.slice(0, 12)}`,
    name: cleanName,
    email: email.trim().toLowerCase(),
    phone: '',
    avatarUrl: buildInitialsAvatar(cleanName),
    targetRace: 'Minha Próxima Prova 5k',
    targetDate: '',
    targetDistance: '5km',
    personalRecords: {
      '5k': '28:00',
    },
    paceZones: calculatePaceZonesFrom5k(28 * 60),
  };
}

type DbStatus = 'local' | 'connecting' | 'connected' | 'error';
type AuthState = 'checking' | 'unauthenticated' | 'authenticated';

export default function Home() {
  const [authState, setAuthState] = useState<AuthState>(() =>
    isSupabaseConfigured() ? 'checking' : 'authenticated'
  );
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userFullName, setUserFullName] = useState<string | null>(null);
  const [hasSyncedOnce, setHasSyncedOnce] = useState<boolean>(() => !isSupabaseConfigured());
  const provisionedEmailRef = useRef<string | null>(null);
  const [role, setRole] = useState<UserRole>('athlete');
  const [athletes, setAthletes] = useState<AthleteProfile[]>(MOCK_ATHLETES);
  const [workouts, setWorkouts] = useState<Workout[]>(MOCK_WORKOUTS);
  const [selectedAthleteId, setSelectedAthleteId] = useState<string>(MOCK_ATHLETES[0]?.id || 'ath-genisson');
  const [dbStatus, setDbStatus] = useState<DbStatus>('local');
  const [isSyncingManual, setIsSyncingManual] = useState(false);
  const [isSyncingGarmin, setIsSyncingGarmin] = useState(false);
  const [garminSyncNotice, setGarminSyncNotice] = useState<string | null>(null);
  const [pendingGarminWorkouts, setPendingGarminWorkouts] = useState<Workout[]>([]);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [isBiometricLocked, setIsBiometricLocked] = useState(false);
  const [isTogglingBiometric, setIsTogglingBiometric] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [athleteBottomTab, setAthleteBottomTab] = useState<'feed' | 'journey' | 'plan' | 'profile'>('feed');
  const [isHealthModalOpen, setIsHealthModalOpen] = useState(false);
  const hiddenAtRef = useRef<number | null>(null);
  const coachHistoryPushedRef = useRef(false);
  const healthHistoryPushedRef = useRef(false);

  // Botão "Voltar" do Android no modal Saúde & Wearables fecha o modal
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isHealthModalOpen && !healthHistoryPushedRef.current) {
      window.history.pushState({ pacerunOverlay: 'health' }, '');
      healthHistoryPushedRef.current = true;
    }

    const handlePopState = () => {
      if (isHealthModalOpen) {
        healthHistoryPushedRef.current = false;
        setIsHealthModalOpen(false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isHealthModalOpen]);

  // Botão "Voltar" do Android no Painel Treinador volta para Visão Atleta
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (role === 'coach' && !coachHistoryPushedRef.current) {
      window.history.pushState({ pacerunRole: 'coach' }, '');
      coachHistoryPushedRef.current = true;
    }

    const handlePopState = () => {
      if (role === 'coach') {
        coachHistoryPushedRef.current = false;
        setRole('athlete');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [role]);

  useEffect(() => {
    let active = true;
    const enabled = isBiometricEnabled();
    setBiometricEnabled(enabled);

    void isBiometricSupported().then((supported) => {
      if (active) setBiometricSupported(supported);
    });

    const supabase = getSupabaseClient();
    if (!supabase) {
      if (enabled && !isBiometricUnlockedInSession()) {
        setIsBiometricLocked(true);
      }
      setAuthState('authenticated');
      return () => {
        active = false;
      };
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session) {
        const u = data.session.user;
        setUserId(u?.id || null);
        setUserEmail(u?.email || null);
        setUserFullName(
          typeof u?.user_metadata?.full_name === 'string' ? u.user_metadata.full_name : null
        );
        if (isBiometricEnabled() && !isBiometricUnlockedInSession()) {
          setIsBiometricLocked(true);
        }
        setAuthState('authenticated');
      } else {
        setUserId(null);
        setUserEmail(null);
        setUserFullName(null);
        setIsBiometricLocked(false);
        clearBiometricUnlockedInSession();
        setAuthState('unauthenticated');
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (session) {
        const u = session.user;
        setUserId(u?.id || null);
        setUserEmail(u?.email || null);
        setUserFullName(
          typeof u?.user_metadata?.full_name === 'string' ? u.user_metadata.full_name : null
        );
        if (event === 'SIGNED_IN') {
          markBiometricUnlockedInSession();
        }
        setAuthState('authenticated');
      } else {
        setUserId(null);
        setUserEmail(null);
        setUserFullName(null);
        setIsBiometricLocked(false);
        clearBiometricUnlockedInSession();
        setAuthState('unauthenticated');
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        return;
      }
      if (document.visibilityState === 'visible') {
        const hiddenAt = hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (
          hiddenAt !== null &&
          authState === 'authenticated' &&
          biometricEnabled &&
          Date.now() - hiddenAt >= BIOMETRIC_IDLE_LOCK_MS
        ) {
          clearBiometricUnlockedInSession();
          setIsBiometricLocked(true);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [authState, biometricEnabled]);

  const handleSignOut = async () => {
    clearBiometricUnlockedInSession();
    setIsBiometricLocked(false);
    provisionedEmailRef.current = null;
    setHasSyncedOnce(!isSupabaseConfigured());
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  const handleBiometricFallback = async () => {
    disableBiometricLock();
    setBiometricEnabled(false);
    setIsBiometricLocked(false);
    await handleSignOut();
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

        let dismissedIds = new Set<string>();
        try {
          const rawDismissed = localStorage.getItem(STORAGE_KEY_DISMISSED_GARMIN);
          if (rawDismissed) {
            const parsed = JSON.parse(rawDismissed);
            if (Array.isArray(parsed)) dismissedIds = new Set(parsed.map(String));
          }
        } catch {
          // ignora erro de leitura
        }

        const toReview = merged.changedWorkouts.filter((wk) => {
          const key = wk.log?.id || wk.id;
          return !dismissedIds.has(key);
        });

        if (toReview.length > 0) {
          // Abre a tela de confirmação para o atleta revisar e gravar antes de salvar
          setPendingGarminWorkouts(toReview);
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
            setHasSyncedOnce(true);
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
        setHasSyncedOnce(true);
        setIsSyncingManual(false);
      }
    },
    [athletes, workouts, selectedAthleteId, syncGarminActivities]
  );

  // Vincula automaticamente o usuário logado ao seu perfil individual (criando um novo se for 1º acesso)
  useEffect(() => {
    if (authState !== 'authenticated' || !hasSyncedOnce || !userEmail) return;

    const normalizedEmail = userEmail.trim().toLowerCase();
    const existing = athletes.find(
      (a) => a.email && a.email.trim().toLowerCase() === normalizedEmail
    );

    if (existing) {
      if (selectedAthleteId !== existing.id) {
        setSelectedAthleteId(existing.id);
      }
      return;
    }

    if (provisionedEmailRef.current === normalizedEmail) return;
    provisionedEmailRef.current = normalizedEmail;

    const newAthlete = createDefaultAthleteForUser(
      userId || String(Date.now()),
      normalizedEmail,
      userFullName
    );

    setAthletes((prev) => {
      if (prev.some((a) => a.email?.trim().toLowerCase() === normalizedEmail)) {
        return prev;
      }
      const next = [...prev, newAthlete];
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_ATHLETES, JSON.stringify(next));
        } catch {
          // ignora erro de quota
        }
      }
      return next;
    });
    setSelectedAthleteId(newAthlete.id);
    void upsertAthleteInSupabase(newAthlete);
    showNotice(`Bem-vindo(a), ${newAthlete.name}! Seu perfil individual foi criado.`, 6000);
  }, [authState, hasSyncedOnce, userEmail, userId, userFullName, athletes, selectedAthleteId, showNotice]);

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

  const matchedUserAthlete = userEmail
    ? athletes.find((a) => a.email?.trim().toLowerCase() === userEmail.trim().toLowerCase())
    : undefined;
  const currentAthlete =
    matchedUserAthlete ||
    athletes.find((a) => a.id === selectedAthleteId) ||
    athletes[0];
  const ownAthletes = currentAthlete ? [currentAthlete] : [];
  const ownWorkouts = currentAthlete
    ? workouts.filter((w) => w.athleteId === currentAthlete.id)
    : [];
  const publicFeedAthletes = athletes.map((a) => ({
    id: a.id,
    name: a.name,
    avatarUrl: a.avatarUrl,
    journeyAvatarId: a.paceZones.journey?.avatarId,
    journeyAvatarName: a.paceZones.journey?.avatarName,
    journeyGroupCode: a.paceZones.journey?.groupCode,
    journeyGroupName: a.paceZones.journey?.groupName,
    journeyGroupRole: a.paceZones.journey?.groupRole,
  }));

  const handleUpdateWorkout = (updated: Workout) => {
    setWorkouts((prev) => {
      const exists = prev.some((w) => w.id === updated.id);
      const next = exists
        ? prev.map((w) => (w.id === updated.id ? updated : w))
        : [updated, ...prev];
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

  const handleDeleteWorkout = (workoutId: string) => {
    setWorkouts((prev) => {
      const next = prev.filter((w) => w.id !== workoutId);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_WORKOUTS, JSON.stringify(next));
        } catch (e) {
          console.error(e);
        }
      }
      return next;
    });
    void deleteWorkoutInSupabase(workoutId);
    markCheckedNow();
  };

  const handleGenerateNextWeekPlan = (targetMondayIso: string) => {
    if (!currentAthlete) return;
    const athleteWks = workouts.filter((w) => w.athleteId === currentAthlete.id);
    const result = generateNextWeekPlanFromPrevious(
      currentAthlete,
      athleteWks,
      getMondayFromIso(targetMondayIso)
    );

    const targetDates = new Set(result.workouts.map((w) => w.scheduledDate));
    setWorkouts((prev) => {
      const kept = prev.filter(
        (w) =>
          w.athleteId !== currentAthlete.id ||
          !targetDates.has(w.scheduledDate) ||
          w.status === 'completed'
      );
      const completedDates = new Set(
        kept
          .filter((w) => w.athleteId === currentAthlete.id && w.status === 'completed')
          .map((w) => w.scheduledDate)
      );
      const toInsert = result.workouts.filter((w) => !completedDates.has(w.scheduledDate));
      const next = [...toInsert, ...kept];
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_WORKOUTS, JSON.stringify(next));
        } catch (e) {
          console.error(e);
        }
      }
      return next;
    });

    const updatedAthlete: AthleteProfile = {
      ...currentAthlete,
      paceZones: {
        ...currentAthlete.paceZones,
        cycleWeek: result.nextCycleWeek,
      },
    };
    setAthletes((prev) => {
      const next = prev.map((a) => (a.id === updatedAthlete.id ? updatedAthlete : a));
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_ATHLETES, JSON.stringify(next));
        } catch (e) {
          console.error(e);
        }
      }
      return next;
    });

    void upsertWorkoutsInSupabase(result.workouts);
    void upsertAthleteInSupabase(updatedAthlete);
    markCheckedNow();

    showNotice(
      `Planilha gerada (Semana ${result.nextCycleWeek} do Ciclo 3:1 • ~${result.summary.nextWeekVolumeKm} km)! ${result.summary.rationale}`,
      7000
    );
  };

  const handleUpdateJourney = (config: AthleteJourneyConfig) => {
    if (!currentAthlete) return;
    const updatedAthlete: AthleteProfile = {
      ...currentAthlete,
      paceZones: {
        ...currentAthlete.paceZones,
        journey: config,
      },
    };
    setAthletes((prev) => {
      const next = prev.map((a) => (a.id === updatedAthlete.id ? updatedAthlete : a));
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_ATHLETES, JSON.stringify(next));
        } catch {
          // ignora erro de quota
        }
      }
      return next;
    });
    void upsertAthleteInSupabase(updatedAthlete);
    markCheckedNow();
  };

  // Captura link de convite (?grupo=CODIGO&nome=NOME) mesmo antes do login
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('grupo')?.trim().toUpperCase();
      const name = params.get('nome')?.trim() || '';
      if (code && code.length >= 4) {
        localStorage.setItem(
          'pacerun_pending_group_invite',
          JSON.stringify({ code, name })
        );
        params.delete('grupo');
        params.delete('nome');
        const nextSearch = params.toString();
        const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // ignora erro de URL/storage
    }
  }, []);

  // Aplica convite de grupo pendente automaticamente assim que o atleta estiver autenticado
  useEffect(() => {
    if (typeof window === 'undefined' || authState !== 'authenticated' || !currentAthlete) return;
    try {
      const raw = localStorage.getItem('pacerun_pending_group_invite');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { code?: string; name?: string };
      localStorage.removeItem('pacerun_pending_group_invite');
      const code = parsed.code?.trim().toUpperCase();
      if (!code) return;

      const existingGroupMember = athletes.find(
        (a) => a.paceZones.journey?.groupCode?.trim().toUpperCase() === code
      );
      const resolvedName =
        parsed.name?.trim() ||
        existingGroupMember?.paceZones.journey?.groupName ||
        `Grupo ${code}`;

      handleUpdateJourney({
        routeId: currentAthlete.paceZones.journey?.routeId || 'condado_valfenda',
        startedAt: currentAthlete.paceZones.journey?.startedAt || '2026-01-01',
        avatarId: currentAthlete.paceZones.journey?.avatarId,
        avatarName: currentAthlete.paceZones.journey?.avatarName,
        groupCode: code,
        groupName: resolvedName,
        groupRole: 'membro',
        bio: currentAthlete.paceZones.journey?.bio,
      });
      showNotice(`Você entrou na guilda "${resolvedName}" (${code})!`, 6000);
    } catch {
      // ignora erro
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState, currentAthlete?.id]);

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

  const handleToggleBiometric = async () => {
    if (biometricEnabled) {
      disableBiometricLock();
      setBiometricEnabled(false);
      setIsBiometricLocked(false);
      showNotice('Bloqueio por biometria desativado neste aparelho.');
      return;
    }

    setIsTogglingBiometric(true);
    try {
      const result = await registerBiometricLock(userEmail);
      if (result.ok) {
        markBiometricUnlockedInSession();
        setBiometricEnabled(true);
        showNotice('Biometria ativada! Ao reabrir o app no celular, sua digital será solicitada.');
      } else {
        showNotice(result.error || 'Não foi possível ativar a biometria neste aparelho.');
      }
    } finally {
      setIsTogglingBiometric(false);
    }
  };

  if (authState === 'checking') {
    return (
      <div className="relative min-h-[100dvh] w-full overflow-hidden bg-[#064E3B] flex flex-col items-center justify-end pb-12">
        <img
          src="/splash/pacerun-splash-9x16.png"
          alt="PassoLargo"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="relative z-10 flex items-center gap-2 rounded-full bg-black/25 backdrop-blur-xs border border-emerald-300/25 px-4 py-2 text-emerald-100">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-300" />
          <span className="text-xs font-bold tracking-wide">Abrindo PassoLargo...</span>
        </div>
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return <LoginScreen />;
  }

  if (authState === 'authenticated' && isBiometricLocked) {
    return (
      <BiometricLockScreen
        userEmail={userEmail}
        onUnlocked={() => {
          markBiometricUnlockedInSession();
          setIsBiometricLocked(false);
        }}
        onFallbackToPassword={() => void handleBiometricFallback()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6FAF8] text-[#142620] flex flex-col">
      {/* Top Header Global - Estilo Strava */}
      <header className="sticky top-0 z-40 border-b border-[#DCE7E2] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 lg:px-6 h-14">
          {/* Logo (tocar volta para a tela principal do atleta) */}
          <button
            type="button"
            onClick={() => {
              setRole('athlete');
              setIsMenuOpen(false);
            }}
            className="flex items-center gap-2.5 shrink-0 text-left"
            title="Ir para Visão Atleta"
          >
            <img
              src="/icons/elf-192.png"
              alt="PassoLargo"
              className="h-8 w-8 rounded-lg object-cover shadow-sm shrink-0"
            />
            <div className="flex items-center gap-2">
              <span className="text-lg font-black tracking-tight text-[#142620]">
                PASSO<span className="text-[#059669]">LARGO</span>
              </span>
              {role === 'coach' ? (
                <span className="rounded-full bg-[#ECFDF5] border border-[#059669]/30 px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                  Painel Treinador
                </span>
              ) : (
                <span className="hidden sm:inline-block text-[11px] text-[#556B63] font-medium">
                  Assessoria Esportiva
                </span>
              )}
            </div>
          </button>

          {/* Menu Hambúrguer (3 tracinhos) — aparece apenas na aba "Você" (ou no Painel Treinador) */}
          {(role === 'coach' || athleteBottomTab === 'profile') && (
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] hover:border-[#059669]/40 hover:text-[#059669] p-2 text-[#142620] transition-colors shrink-0"
              aria-label="Abrir menu"
              aria-expanded={isMenuOpen}
            >
              {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
        </div>

        {/* Menu Dropdown / Gaveta de Navegação e Configurações */}
        {isMenuOpen && (
          <>
            <div
              className="fixed inset-0 top-14 z-40 bg-black/25 backdrop-blur-[1px]"
              onClick={() => setIsMenuOpen(false)}
            />
            <div className="fixed right-3 top-[3.85rem] z-50 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border border-[#DCE7E2] bg-white shadow-xl overflow-hidden">
              {/* Seção Navegação */}
              <div className="p-2 border-b border-[#DCE7E2] space-y-1">
                <span className="block px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#556B63]">
                  Navegação
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setRole('athlete');
                    setIsMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-bold transition-colors ${
                    role === 'athlete'
                      ? 'bg-[#ECFDF5] text-[#059669]'
                      : 'text-[#142620] hover:bg-[#F6FAF8]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Smartphone className="h-4 w-4" />
                    Visão Atleta
                  </span>
                  {role === 'athlete' && (
                    <span className="h-2 w-2 rounded-full bg-[#059669]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRole('coach');
                    setIsMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-bold transition-colors ${
                    role === 'coach'
                      ? 'bg-[#ECFDF5] text-[#059669]'
                      : 'text-[#142620] hover:bg-[#F6FAF8]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Laptop className="h-4 w-4" />
                    Painel Treinador
                  </span>
                  {role === 'coach' && (
                    <span className="h-2 w-2 rounded-full bg-[#059669]" />
                  )}
                </button>

                {!userEmail && role === 'athlete' && athletes.length > 1 && (
                  <div className="pt-1 px-1">
                    <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#556B63] px-1.5 mb-1">
                      <Users className="h-3 w-3" /> Selecionar Atleta
                    </label>
                    <select
                      value={selectedAthleteId}
                      onChange={(e) => {
                        setSelectedAthleteId(e.target.value);
                        setIsMenuOpen(false);
                      }}
                      className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] px-2.5 py-1.5 text-xs font-semibold text-[#142620] focus:border-[#059669] focus:outline-none"
                    >
                      {athletes.map((a) => (
                        <option key={a.id} value={a.id} className="bg-white text-[#142620]">
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Seção Sincronização & Configurações */}
              <div className="p-2 border-b border-[#DCE7E2] space-y-1">
                <span className="block px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#556B63]">
                  Sincronização &amp; Configurações
                </span>

                {currentAthlete && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      setIsHealthModalOpen(true);
                    }}
                    className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-bold text-[#142620] hover:bg-[#F6FAF8] transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <HeartPulse className="h-4 w-4 text-[#059669]" />
                      Saúde &amp; Wearables
                    </span>
                    <span className="rounded-full bg-[#F6FAF8] border border-[#DCE7E2] px-2 py-0.5 text-[10px] font-semibold text-[#556B63]">
                      Health
                    </span>
                  </button>
                )}

                {currentAthlete?.intervalsApiKey && (
                  <button
                    type="button"
                    disabled={isSyncingGarmin}
                    onClick={() => {
                      setIsMenuOpen(false);
                      void syncGarminActivities(true);
                    }}
                    className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-bold text-[#142620] hover:bg-[#F6FAF8] disabled:opacity-60 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Watch className={`h-4 w-4 text-[#059669] ${isSyncingGarmin ? 'animate-spin' : ''}`} />
                      {isSyncingGarmin ? 'Sincronizando Garmin...' : 'Sincronizar Garmin'}
                    </span>
                  </button>
                )}

                {isSupabaseConfigured() && (
                  <button
                    type="button"
                    disabled={isSyncingManual}
                    onClick={() => {
                      setIsMenuOpen(false);
                      void syncWithSupabase(true);
                    }}
                    className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-bold text-[#142620] hover:bg-[#F6FAF8] disabled:opacity-60 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <RefreshCw className={`h-4 w-4 text-[#059669] ${isSyncingManual ? 'animate-spin' : ''}`} />
                      {isSyncingManual ? 'Sincronizando Nuvem...' : 'Sincronizar Nuvem'}
                    </span>
                  </button>
                )}

                {biometricSupported && (
                  <button
                    type="button"
                    disabled={isTogglingBiometric}
                    onClick={() => {
                      setIsMenuOpen(false);
                      void handleToggleBiometric();
                    }}
                    className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-bold text-[#142620] hover:bg-[#F6FAF8] disabled:opacity-60 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Fingerprint className={`h-4 w-4 text-[#059669] ${isTogglingBiometric ? 'animate-pulse' : ''}`} />
                      Bloqueio por Biometria
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        biometricEnabled
                          ? 'bg-[#ECFDF5] text-[#059669] border border-[#059669]/30'
                          : 'bg-[#F6FAF8] text-[#556B63] border border-[#DCE7E2]'
                      }`}
                    >
                      {biometricEnabled ? 'Ativa' : 'Off'}
                    </span>
                  </button>
                )}
              </div>

              {/* Seção Conta */}
              {isSupabaseConfigured() && (
                <div className="p-2 space-y-1">
                  {userEmail && (
                    <p className="px-2.5 pt-1 text-[11px] font-medium text-[#556B63] truncate">
                      {userEmail}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      void handleSignOut();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    Sair da Conta
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </header>

      {garminSyncNotice && (
        <div className="mx-auto w-full max-w-6xl px-4 lg:px-6 pt-3">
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
              allAthletes={publicFeedAthletes}
              workouts={workouts}
              onUpdateWorkout={handleUpdateWorkout}
              onDeleteWorkout={handleDeleteWorkout}
              onSyncActivities={() => syncGarminActivities(true)}
              onGenerateNextWeek={handleGenerateNextWeekPlan}
              onUpdateJourney={handleUpdateJourney}
              onUpdateAthlete={handleUpdateAthlete}
              onActiveTabChange={(tab) => {
                setAthleteBottomTab(tab);
                if (tab !== 'profile') {
                  setIsMenuOpen(false);
                }
              }}
            />
          ) : (
            <div className="mx-auto max-w-md p-8 text-center text-sm text-[#556B63]">
              Preparando seu perfil individual...
            </div>
          )
        ) : (
          <CoachView
            athletes={ownAthletes}
            workouts={ownWorkouts}
            onAddWorkout={handleAddWorkout}
            onReplaceAthleteWeeklyWorkouts={handleReplaceAthleteWeeklyWorkouts}
            onUpdatePaceZones={handleUpdatePaceZones}
            onUpdateAthlete={handleUpdateAthlete}
            onDeleteAthlete={handleDeleteAthlete}
          />
        )}
      </main>

      {/* Modal de Confirmação de Atividade Sincronizada (Garmin / Intervals.icu) */}
      {pendingGarminWorkouts.length > 0 && (
        <GarminSyncConfirmModal
          pendingWorkouts={pendingGarminWorkouts}
          onConfirm={(confirmedWorkout) => {
            handleUpdateWorkout(confirmedWorkout);
            setPendingGarminWorkouts((prev) => prev.slice(1));
            showNotice(`Atividade "${confirmedWorkout.title}" gravada com sucesso!`, 4000);
          }}
          onDiscard={(discardedWorkout) => {
            const dismissKey = discardedWorkout.log?.id || discardedWorkout.id;
            if (typeof window !== 'undefined' && dismissKey) {
              try {
                const raw = localStorage.getItem(STORAGE_KEY_DISMISSED_GARMIN);
                const list: string[] = raw ? JSON.parse(raw) : [];
                if (!list.includes(dismissKey)) {
                  list.push(dismissKey);
                  localStorage.setItem(
                    STORAGE_KEY_DISMISSED_GARMIN,
                    JSON.stringify(list.slice(-100))
                  );
                }
              } catch {
                // ignora erro de quota
              }
            }
            setPendingGarminWorkouts((prev) => prev.slice(1));
          }}
          onCloseAll={() => setPendingGarminWorkouts([])}
        />
      )}

      {/* Modal Saúde & Wearables (aberto pelo menu ☰) */}
      {isHealthModalOpen && currentAthlete && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-xs"
          onClick={() => setIsHealthModalOpen(false)}
        >
          <div
            className="w-full max-w-md space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setIsHealthModalOpen(false)}
                className="inline-flex items-center gap-1 rounded-full bg-white/95 border border-[#DCE7E2] px-3 py-1 text-xs font-bold text-[#142620] shadow-sm hover:text-[#059669]"
              >
                <X className="h-3.5 w-3.5" />
                Fechar
              </button>
            </div>
            <HealthSyncCard
              athlete={currentAthlete}
              onSyncActivities={() => syncGarminActivities(true)}
            />
          </div>
        </div>
      )}

      {/* Footer discreto com status do banco */}
      <footer
        className={`border-t border-[#DCE7E2] bg-white pt-4 px-4 lg:px-6 text-xs text-[#556B63] ${
          role === 'athlete' ? 'pb-24 lg:pb-4' : 'pb-4'
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-2">
          <span>PassoLargo © 2026 • Assessoria de Corrida &amp; PWA</span>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE7E2] bg-[#F6FAF8] px-2.5 py-1 text-[11px] font-semibold">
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
              <Database className="h-3 w-3 text-[#556B63]" />
              {dbStatus === 'connected'
                ? 'Supabase Conectado (nuvem)'
                : dbStatus === 'connecting'
                ? 'Conectando ao Supabase...'
                : dbStatus === 'error'
                ? 'Erro ao conectar Supabase (usando cache local)'
                : 'Modo Local (sem banco na nuvem)'}
            </span>

            {biometricSupported && (
              <button
                type="button"
                disabled={isTogglingBiometric}
                onClick={() => void handleToggleBiometric()}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors shrink-0 disabled:opacity-60 ${
                  biometricEnabled
                    ? 'border-[#059669]/40 bg-[#ECFDF5] text-[#059669] hover:bg-[#059669] hover:text-white'
                    : 'border-[#DCE7E2] bg-[#F6FAF8] text-[#556B63] hover:border-[#059669]/40 hover:text-[#059669]'
                }`}
                title={
                  biometricEnabled
                    ? 'Biometria ativa neste aparelho (clique para desativar)'
                    : 'Ativar desbloqueio por digital neste aparelho'
                }
              >
                <Fingerprint className={`h-3.5 w-3.5 ${isTogglingBiometric ? 'animate-pulse' : ''}`} />
                <span className="hidden md:inline">
                  {biometricEnabled ? 'Biometria On' : 'Biometria'}
                </span>
              </button>
            )}

            {isSupabaseConfigured() && (
              <button
                type="button"
                disabled={isSyncingManual}
                onClick={() => void syncWithSupabase(true)}
                className="inline-flex items-center gap-1 rounded-full border border-[#DCE7E2] bg-white hover:border-[#059669] hover:text-[#059669] disabled:opacity-50 px-2.5 py-1 text-[11px] font-bold text-[#142620] transition-colors"
                title="Forçar sincronização delta com a nuvem"
              >
                <RefreshCw className={`h-3 w-3 ${isSyncingManual ? 'animate-spin text-[#059669]' : ''}`} />
                Sincronizar
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
