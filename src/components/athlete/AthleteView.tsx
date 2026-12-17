'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AthleteJourneyConfig, AthleteProfile, Workout, WorkoutLog } from '@/types';
import { 
  Flame, 
  Calendar, 
  CheckCircle2, 
  Trophy, 
  ChevronLeft,
  ChevronRight, 
  Zap, 
  Wind, 
  ShieldAlert, 
  Footprints,
  Info,
  Play,
  Watch,
  RefreshCw,
  XCircle,
  Trash2,
  Home,
  Clock,
  HeartPulse,
  Pencil,
  Share2,
  Sparkles,
  Compass,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import { shareActivityCard } from '@/lib/shareCard';
import { WorkoutFeedbackModal } from './WorkoutFeedbackModal';
import { LiveWorkoutRunnerModal } from './LiveWorkoutRunnerModal';
import { JourneyMapView } from './JourneyMapView';
import { ThirdPersonJourneyModal } from './ThirdPersonJourneyModal';
import { ProfileProgressView } from './ProfileProgressView';
import { ActivityDetailModal } from './ActivityDetailModal';
import {
  buildWeekDaysFromMonday,
  formatIsoDateLocal,
  getWeekDaysWithOffset,
  getWorkoutDayVisualStatus,
} from '@/lib/weekUtils';
import { getNextWeekMonday } from '@/lib/nextWeekGenerator';
import {
  getActivitySportOption,
  getTrailDifficultyOption,
  getTrailTerrainOption,
} from '@/lib/garminSync';

export interface PublicFeedAthlete {
  id: string;
  name: string;
  avatarUrl: string;
  journeyAvatarId?: string;
  journeyAvatarName?: string;
  journeyGroupCode?: string;
  journeyGroupName?: string;
}

interface AthleteViewProps {
  athlete: AthleteProfile;
  allAthletes?: PublicFeedAthlete[];
  workouts: Workout[];
  onUpdateWorkout: (workout: Workout) => void;
  onDeleteWorkout?: (workoutId: string) => void;
  onSyncActivities?: () => Promise<void> | void;
  onGenerateNextWeek?: (targetMondayIso: string) => void;
  onUpdateJourney?: (config: AthleteJourneyConfig) => void;
  onUpdateAthlete?: (updatedAthlete: AthleteProfile) => void;
  onActiveTabChange?: (tab: 'feed' | 'journey' | 'plan' | 'profile') => void;
}

export function AthleteView({
  athlete,
  allAthletes,
  workouts,
  onUpdateWorkout,
  onDeleteWorkout,
  onSyncActivities,
  onGenerateNextWeek,
  onUpdateJourney,
  onUpdateAthlete,
  onActiveTabChange,
}: AthleteViewProps) {
  const [activeBottomTab, setActiveBottomTab] = useState<'feed' | 'journey' | 'plan' | 'profile'>('feed');

  useEffect(() => {
    onActiveTabChange?.(activeBottomTab);
  }, [activeBottomTab, onActiveTabChange]);
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);
  const [runnerWorkout, setRunnerWorkout] = useState<Workout | null>(null);
  const [viewingActivityId, setViewingActivityId] = useState<string | null>(null);
  const [thirdPersonActivity, setThirdPersonActivity] = useState<{
    workout: Workout;
    justCompleted: boolean;
  } | null>(null);
  const [showZones, setShowZones] = useState(false);
  const [isSendingToGarmin, setIsSendingToGarmin] = useState(false);
  const [isImportingGarmin, setIsImportingGarmin] = useState(false);
  const [sharingWorkoutId, setSharingWorkoutId] = useState<string | null>(null);
  const [garminCardMsg, setGarminCardMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sundayPromptDismissed, setSundayPromptDismissed] = useState(false);
  const planHistoryPushedRef = useRef(false);

  const nowDate = new Date();
  const isRealSunday = nowDate.getDay() === 0;
  const nextWeekDays = buildWeekDaysFromMonday(getNextWeekMonday(nowDate));
  const nextMondayIso = nextWeekDays[0].date;
  const nextSundayIso = nextWeekDays[6].date;
  const sundayDismissKey = `pacerun_sunday_prompt_dismissed_${athlete.id}_${nextMondayIso}`;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      setSundayPromptDismissed(localStorage.getItem(sundayDismissKey) === '1');
    } catch {
      setSundayPromptDismissed(false);
    }
  }, [sundayDismissKey]);

  // Botão "Voltar" do Android nas abas Planilha ou Jornada retorna para Início em vez de fechar o app
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeBottomTab === 'feed') {
      planHistoryPushedRef.current = false;
    } else if (!planHistoryPushedRef.current) {
      window.history.pushState({ pacerunTab: activeBottomTab }, '');
      planHistoryPushedRef.current = true;
    }

    const handlePopState = (e: PopStateEvent) => {
      // Se estamos voltando de um overlay filho (ex: mapa em tela cheia) para a própria aba, mantém a aba atual
      if (e.state && typeof e.state === 'object' && 'pacerunTab' in e.state) {
        return;
      }
      if (
        (activeBottomTab === 'plan' || activeBottomTab === 'journey' || activeBottomTab === 'profile') &&
        !runnerWorkout &&
        !editingWorkout &&
        !thirdPersonActivity &&
        !viewingActivityId
      ) {
        planHistoryPushedRef.current = false;
        setActiveBottomTab('feed');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [activeBottomTab, runnerWorkout, editingWorkout, thirdPersonActivity, viewingActivityId]);

  const todayIso = formatIsoDateLocal(new Date());
  const athleteWorkouts = workouts.filter((w) => w.athleteId === athlete.id);
  const weekDays = getWeekDaysWithOffset(weekOffset);
  const weekDatesSet = new Set(weekDays.map((d) => d.date));

  const firstWorkoutDay = weekDays.find((d) =>
    athleteWorkouts.some((w) => w.scheduledDate === d.date)
  );
  const defaultDateForWeek = weekDays.some((d) => d.date === todayIso)
    ? todayIso
    : firstWorkoutDay?.date || weekDays[0]?.date || '';

  const effectiveSelectedDate = weekDays.some((d) => d.date === selectedDate)
    ? selectedDate
    : defaultDateForWeek;

  const currentWorkout = athleteWorkouts.find((w) => w.scheduledDate === effectiveSelectedDate);
  const currentWorkoutVisualStatus = getWorkoutDayVisualStatus(
    currentWorkout,
    effectiveSelectedDate,
    todayIso
  );

  const nextWeekDatesSet = new Set(nextWeekDays.map((d) => d.date));
  const nextWeekHasPlan = athleteWorkouts.some((w) => nextWeekDatesSet.has(w.scheduledDate));
  const selectedDayInfo = weekDays.find((d) => d.date === effectiveSelectedDate);
  const isViewingCurrentWeekSunday = weekOffset === 0 && selectedDayInfo?.dayOffset === 6;
  const showSundayNextWeekPrompt =
    Boolean(onGenerateNextWeek) &&
    !nextWeekHasPlan &&
    !sundayPromptDismissed &&
    (isRealSunday || (activeBottomTab === 'plan' && isViewingCurrentWeekSunday));

  const handleDismissSundayPrompt = () => {
    setSundayPromptDismissed(true);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(sundayDismissKey, '1');
      } catch {
        // ignora erro de quota
      }
    }
  };

  const handleConfirmGenerateNextWeek = (targetMondayIso: string, jumpToNextWeekOffset?: number) => {
    if (!onGenerateNextWeek) return;
    onGenerateNextWeek(targetMondayIso);
    if (jumpToNextWeekOffset !== undefined) {
      setWeekOffset(jumpToNextWeekOffset);
    }
    setSelectedDate(targetMondayIso);
    setActiveBottomTab('plan');
  };

  const currentWeekDays = getWeekDaysWithOffset(0);
  const currentWeekSet = new Set(currentWeekDays.map((d) => d.date));
  const currentWeekCompleted = athleteWorkouts.filter(
    (w) => currentWeekSet.has(w.scheduledDate) && w.status === 'completed'
  );
  const currentWeekCompletedKm = currentWeekCompleted.reduce(
    (acc, w) => acc + (w.log?.distanceKm ?? w.estimatedDistanceKm ?? 0),
    0
  );

  const formatShortBr = (iso: string) => {
    const [, m, d] = iso.split('-');
    return `${d}/${m}`;
  };
  const weekRangeLabel =
    weekDays.length === 7
      ? `${formatShortBr(weekDays[0].date)} a ${formatShortBr(weekDays[6].date)}`
      : '';

  const getTargetPaceForWorkout = (type: string) => {
    switch (type) {
      case 'intervalado':
        return {
          label: 'Ritmo Alvo • Zona 5 (Tiros / VO2max)',
          pace: athlete.paceZones.z5_interval,
          accent: 'text-[#059669]',
          bgColor: 'bg-[#ECFDF5] border-[#059669]/25',
          desc: 'Tiros fortes e consistentes',
        };
      case 'tempo_run':
        return {
          label: 'Ritmo Alvo • Zona 4 (Limiar de Lactato)',
          pace: athlete.paceZones.z4_threshold,
          accent: 'text-[#D95D00]',
          bgColor: 'bg-amber-50 border-amber-200',
          desc: 'Esforço desconfortavelmente sustentável',
        };
      case 'longao':
        return {
          label: 'Ritmo Alvo • Zona 2 (Aeróbico Contínuo)',
          pace: athlete.paceZones.z2_aerobic,
          accent: 'text-[#059669]',
          bgColor: 'bg-[#ECFDF5] border-[#059669]/25',
          desc: 'Constância e resistência aeróbica',
        };
      case 'rodagem':
        return {
          label: 'Ritmo Alvo • Zona 2 (Rodagem Aeróbica)',
          pace: athlete.paceZones.z2_aerobic,
          accent: 'text-sky-700',
          bgColor: 'bg-sky-50 border-sky-200',
          desc: 'Ritmo confortável de conversa',
        };
      case 'regenerativo':
        return {
          label: 'Ritmo Alvo • Zona 1 (Regenerativo Leve)',
          pace: athlete.paceZones.z1_recovery,
          accent: 'text-emerald-700',
          bgColor: 'bg-emerald-50 border-emerald-200',
          desc: 'Trote muito leve para soltura',
        };
      default:
        return null;
    }
  };

  const targetPace = currentWorkout ? getTargetPaceForWorkout(currentWorkout.type) : null;

  const weekWorkouts = athleteWorkouts.filter((w) => weekDatesSet.has(w.scheduledDate));
  const scheduledNonRestCount = weekWorkouts.filter((w) => w.type !== 'descanso').length;
  const completedCount = weekWorkouts.filter((w) => w.status === 'completed').length;
  const totalKm = weekWorkouts.reduce((acc, curr) => {
    if (curr.log) return acc + curr.log.distanceKm;
    return acc + (curr.status === 'completed' ? curr.estimatedDistanceKm : 0);
  }, 0);

  const handleSaveFeedback = (log: WorkoutLog) => {
    const targetWorkout = runnerWorkout ?? editingWorkout ?? currentWorkout;
    if (!targetWorkout) return;
    const preservedMedia = targetWorkout.log?.mediaUrls;
    const preservedActivityType = targetWorkout.log?.activityType;
    const updated: Workout = {
      ...targetWorkout,
      estimatedDistanceKm:
        targetWorkout.estimatedDistanceKm > 0
          ? targetWorkout.estimatedDistanceKm
          : log.distanceKm,
      status: 'completed',
      log: {
        ...log,
        ...(preservedActivityType && !log.activityType ? { activityType: preservedActivityType } : {}),
        ...(preservedMedia && preservedMedia.length > 0 ? { mediaUrls: preservedMedia } : {}),
      },
    };
    const wasNewRun = Boolean(runnerWorkout) || targetWorkout.status !== 'completed';
    onUpdateWorkout(updated);
    setEditingWorkout(null);
    setRunnerWorkout(null);
    if (wasNewRun) {
      // Mostra imediatamente a cena em 3ª pessoa ao concluir uma atividade nova
      setThirdPersonActivity({ workout: updated, justCompleted: true });
    }
  };

  const handleUpdateActivityMedia = (target: Workout, nextMediaUrls: string[]) => {
    const existingLog: WorkoutLog = target.log || {
      id: `log-media-${Date.now()}`,
      workoutId: target.id,
      completedAt: new Date().toISOString(),
      distanceKm: target.estimatedDistanceKm || 0,
      durationMinutes: 0,
      avgPace: '--:-- /km',
      rpeEffort: 5,
      painLevel: 'none',
    };
    onUpdateWorkout({
      ...target,
      log: {
        ...existingLog,
        mediaUrls: nextMediaUrls,
      },
    });
  };

  const handleShareActivity = async (item: Workout) => {
    const dist = item.log?.distanceKm ?? item.estimatedDistanceKm ?? 0;
    const dur = item.log?.durationMinutes ?? 0;
    const pace = item.log?.avgPace || '--:-- /km';
    const srcBadge = getActivitySourceBadge(item);
    setSharingWorkoutId(item.id);
    try {
      await shareActivityCard({
        athleteName: athlete.name,
        title: item.title,
        dateLabel: formatDateFullBr(item.scheduledDate),
        distanceKm: Number(dist),
        durationMinutes: dur,
        avgPace: pace,
        rpe: item.log?.rpeEffort,
        sourceLabel: srcBadge.label,
      });
    } catch {
      // ignora cancelamento do usuário
    } finally {
      setSharingWorkoutId(null);
    }
  };

  const handleDeleteCompletedWorkout = (target?: Workout) => {
    const workoutToDelete = target ?? currentWorkout;
    if (!workoutToDelete) return;
    const isAdHocRun =
      workoutToDelete.id.startsWith('wk-free-') || workoutToDelete.id.startsWith('wk-garmin-');

    const msg = isAdHocRun
      ? `Excluir permanentemente a atividade "${workoutToDelete.title}"?`
      : `Excluir o registro realizado de "${workoutToDelete.title}"? A prescrição da planilha será mantida como pendente.`;

    if (!window.confirm(msg)) return;

    if (isAdHocRun && onDeleteWorkout) {
      onDeleteWorkout(workoutToDelete.id);
    } else {
      const { log: _removedLog, ...rest } = workoutToDelete;
      void _removedLog;
      onUpdateWorkout({
        ...rest,
        status: 'pending',
      });
    }
  };

  const handleStartFreeRun = (useToday = false) => {
    const runDate = useToday ? todayIso : effectiveSelectedDate || todayIso;
    const freeWorkout: Workout = {
      id: `wk-free-${Date.now()}`,
      athleteId: athlete.id,
      scheduledDate: runDate,
      title: 'Corrida Livre (PassoLargo GPS)',
      type: 'rodagem',
      estimatedDistanceKm: 0,
      blocks: {
        warmup: '',
        main: 'Corrida livre sem planilha — corra no seu ritmo e finalize quando desejar.',
        cooldown: '',
      },
      status: 'pending',
    };
    setRunnerWorkout(freeWorkout);
  };

  // Feed compartilhado: exibe atividades concluídas de TODOS os usuários (você + amigos)
  const feedAthletesById = new Map<string, PublicFeedAthlete>();
  feedAthletesById.set(athlete.id, {
    id: athlete.id,
    name: athlete.name,
    avatarUrl: athlete.avatarUrl,
  });
  (allAthletes || []).forEach((a) => {
    feedAthletesById.set(a.id, a);
  });

  const completedFeed = [...workouts]
    .filter((w) => w.status === 'completed')
    .sort((a, b) => {
      const aTime = a.log?.completedAt || `${a.scheduledDate}T00:00:00Z`;
      const bTime = b.log?.completedAt || `${b.scheduledDate}T00:00:00Z`;
      return bTime.localeCompare(aTime);
    });

  const formatDateFullBr = (iso: string) => {
    const parts = iso.slice(0, 10).split('-');
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  const getActivitySourceBadge = (w: Workout) => {
    if (w.id.startsWith('wk-garmin-') || w.log?.id.startsWith('log-garmin-')) {
      return { label: 'Garmin', cls: 'bg-sky-50 text-sky-700 border-sky-200' };
    }
    if (w.id.startsWith('wk-free-') || w.log?.id.startsWith('log-app-')) {
      return { label: 'PassoLargo GPS', cls: 'bg-[#ECFDF5] text-[#059669] border-[#059669]/30' };
    }
    return { label: 'Planilha', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  };

  const handleSendWorkoutToGarmin = async () => {
    if (!currentWorkout || !athlete.intervalsApiKey) return;
    setGarminCardMsg(null);
    setIsSendingToGarmin(true);
    try {
      const res = await fetch('/api/intervals/workouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          athleteId: athlete.intervalsAthleteId || '0',
          apiKey: athlete.intervalsApiKey,
          workouts: [currentWorkout],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGarminCardMsg({
          type: 'err',
          text: data?.error || 'Não foi possível enviar o treino para o Garmin.',
        });
        return;
      }
      setGarminCardMsg({
        type: 'ok',
        text: 'Treino enviado ao Garmin! Após concluir no relógio, toque em Sincronizar para incorporar o resultado aqui.',
      });
    } catch {
      setGarminCardMsg({
        type: 'err',
        text: 'Falha de conexão ao enviar treino ao Garmin.',
      });
    } finally {
      setIsSendingToGarmin(false);
    }
  };

  const handleImportCompletedFromGarmin = async () => {
    if (!onSyncActivities) return;
    setIsImportingGarmin(true);
    try {
      await onSyncActivities();
    } finally {
      setIsImportingGarmin(false);
    }
  };

  const getWorkoutBadge = (type: string) => {
    switch (type) {
      case 'intervalado':
        return { label: 'Tiros / Intervalado', bg: 'bg-[#ECFDF5] text-[#059669] border-[#059669]/30' };
      case 'longao':
        return { label: 'Longão de Fim de Semana', bg: 'bg-amber-50 text-amber-700 border-amber-200' };
      case 'tempo_run':
        return { label: 'Ritmo / Tempo Run', bg: 'bg-orange-50 text-orange-700 border-orange-200' };
      case 'rodagem':
        return { label: 'Rodagem Aeróbica', bg: 'bg-sky-50 text-sky-700 border-sky-200' };
      case 'regenerativo':
        return { label: 'Regenerativo Leve', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'forca':
        return { label: 'Fortalecimento / Funcional', bg: 'bg-purple-50 text-purple-700 border-purple-200' };
      default:
        return { label: 'Descanso', bg: 'bg-slate-100 text-[#556B63] border-[#DCE7E2]' };
    }
  };

  return (
    <div className="mx-auto w-full max-w-md lg:max-w-6xl pb-24 lg:pb-10 px-4 lg:px-6 pt-4 lg:pt-6 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-6 lg:items-start space-y-4 lg:space-y-0">
      {/* Barra Lateral Esquerda (somente Desktop >= 1024px; no celular permanece idêntico com barra inferior) */}
      <aside className="hidden lg:flex lg:flex-col lg:sticky lg:top-20 space-y-4">
        {/* Menu de Navegação Desktop */}
        <nav
          aria-label="Navegação desktop"
          className="rounded-xl border border-[#DCE7E2] bg-white p-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-1"
        >
          <button
            type="button"
            onClick={() => setActiveBottomTab('feed')}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-extrabold transition-colors ${
              activeBottomTab === 'feed'
                ? 'bg-[#ECFDF5] text-[#059669]'
                : 'text-[#556B63] hover:bg-[#F6FAF8] hover:text-[#142620]'
            }`}
          >
            <Home className="h-4 w-4 shrink-0" />
            Início (Feed)
          </button>

          <button
            type="button"
            onClick={() => setActiveBottomTab('plan')}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-extrabold transition-colors ${
              activeBottomTab === 'plan'
                ? 'bg-[#ECFDF5] text-[#059669]'
                : 'text-[#556B63] hover:bg-[#F6FAF8] hover:text-[#142620]'
            }`}
          >
            <Calendar className="h-4 w-4 shrink-0" />
            Planilha de Treinos
          </button>

          <button
            type="button"
            onClick={() => setActiveBottomTab('journey')}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-extrabold transition-colors ${
              activeBottomTab === 'journey'
                ? 'bg-[#ECFDF5] text-[#059669]'
                : 'text-[#556B63] hover:bg-[#F6FAF8] hover:text-[#142620]'
            }`}
          >
            <Compass className="h-4 w-4 shrink-0" />
            Terra-Média
          </button>

          <button
            type="button"
            onClick={() => setActiveBottomTab('profile')}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-extrabold transition-colors ${
              activeBottomTab === 'profile'
                ? 'bg-[#ECFDF5] text-[#059669]'
                : 'text-[#556B63] hover:bg-[#F6FAF8] hover:text-[#142620]'
            }`}
          >
            <img
              src={athlete.avatarUrl}
              alt="Você"
              className={`h-4 w-4 rounded-full object-cover shrink-0 ${
                activeBottomTab === 'profile' ? 'ring-2 ring-[#059669]' : 'ring-1 ring-[#DCE7E2]'
              }`}
            />
            Você (Perfil)
          </button>

          <div className="pt-2 mt-1 border-t border-[#DCE7E2]">
            <button
              type="button"
              onClick={() => handleStartFreeRun(true)}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#059669] hover:bg-[#047857] py-2.5 px-3 text-xs font-extrabold text-white shadow-sm transition-all active:scale-[0.99]"
            >
              <Play className="h-4 w-4 fill-white" />
              Iniciar Corrida (GPS)
            </button>
          </div>
        </nav>

        {/* Resumo do Atleta fixo na barra lateral do Desktop */}
        <div className="rounded-xl border border-[#DCE7E2] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
          <div className="flex items-center gap-3">
            <img
              src={athlete.avatarUrl}
              alt={athlete.name}
              className="h-11 w-11 rounded-full object-cover ring-2 ring-[#059669]/30 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold text-[#142620] truncate">{athlete.name}</p>
              <p className="text-[11px] text-[#556B63] truncate flex items-center gap-1 mt-0.5">
                <Trophy className="h-3 w-3 text-[#059669] shrink-0" />
                {athlete.targetRace}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[#DCE7E2] border-t border-[#DCE7E2] pt-2.5 text-center">
            <div className="pr-1">
              <span className="text-[9px] uppercase font-bold text-[#556B63] block">Alvo</span>
              <p className="text-[11px] font-bold text-[#142620] truncate mt-0.5">{athlete.targetDistance}</p>
            </div>
            <div className="px-1">
              <span className="text-[9px] uppercase font-bold text-[#556B63] block">Semana</span>
              <p className="text-xs font-black text-[#142620] tabular-nums mt-0.5">{totalKm.toFixed(1)}k</p>
            </div>
            <div className="pl-1">
              <span className="text-[9px] uppercase font-bold text-[#556B63] block">VDOT</span>
              <p className="text-xs font-black text-[#059669] tabular-nums mt-0.5">{athlete.paceZones.vdot}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowZones(!showZones)}
            className="w-full flex items-center justify-between rounded-lg bg-[#F6FAF8] hover:bg-slate-100 border border-[#DCE7E2] px-2.5 py-2 text-[11px] font-semibold text-[#142620] transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-[#059669]" />
              Zonas de Ritmo
            </span>
            <ChevronRight className={`h-3.5 w-3.5 text-[#556B63] transition-transform ${showZones ? 'rotate-90' : ''}`} />
          </button>

          {showZones && (
            <div className="space-y-1 rounded-lg bg-[#F6FAF8] p-2.5 text-[11px] border border-[#DCE7E2]">
              <div className="flex justify-between py-0.5">
                <span className="text-emerald-700 font-semibold">Z1</span>
                <span className="text-[#142620] font-mono font-semibold">{athlete.paceZones.z1_recovery}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-sky-700 font-semibold">Z2</span>
                <span className="text-[#142620] font-mono font-semibold">{athlete.paceZones.z2_aerobic}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-amber-700 font-semibold">Z3</span>
                <span className="text-[#142620] font-mono font-semibold">{athlete.paceZones.z3_tempo}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-orange-600 font-semibold">Z4</span>
                <span className="text-[#142620] font-mono font-semibold">{athlete.paceZones.z4_threshold}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-[#059669] font-bold">Z5</span>
                <span className="text-[#142620] font-mono font-bold">{athlete.paceZones.z5_interval}</span>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Coluna Principal */}
      <div className="min-w-0 space-y-4">
      {/* Card de Perfil do Atleta - visível no celular/tablet e oculto no desktop (já está na barra lateral) e na aba "Você" */}
      {activeBottomTab !== 'profile' && (
      <div className="lg:hidden rounded-xl border border-[#DCE7E2] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex items-center gap-3.5">
          <img
            src={athlete.avatarUrl}
            alt={athlete.name}
            className="h-14 w-14 rounded-full object-cover ring-2 ring-[#059669]/30"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold text-[#059669] uppercase tracking-wider">Atleta PassoLargo</span>
              {athlete.initialWeightKg !== undefined && (
                <span className="text-[11px] font-semibold text-[#556B63] bg-[#F6FAF8] border border-[#DCE7E2] px-2 py-0.5 rounded-full">
                  {athlete.initialWeightKg} kg
                </span>
              )}
            </div>
            <h2 className="text-lg font-extrabold text-[#142620] truncate">{athlete.name}</h2>
            <div className="flex items-center gap-1.5 text-xs text-[#556B63] mt-0.5">
              <Trophy className="h-3.5 w-3.5 text-[#059669] shrink-0" />
              <span className="truncate font-medium">{athlete.targetRace}</span>
            </div>
          </div>
        </div>

        {/* Faixa de Métricas Horizontais Strava */}
        <div className="mt-4 grid grid-cols-3 divide-x divide-[#DCE7E2] border-t border-[#DCE7E2] pt-3.5">
          <div className="pr-2 text-center">
            <span className="text-[10px] uppercase font-semibold text-[#556B63] block">Objetivo</span>
            <p className="text-xs font-bold text-[#142620] mt-0.5 truncate">{athlete.targetDistance}</p>
          </div>
          <div className="px-2 text-center">
            <span className="text-[10px] uppercase font-semibold text-[#556B63] block">Km na Semana</span>
            <p className="text-sm font-black text-[#142620] tabular-nums mt-0.5">{totalKm.toFixed(1)} km</p>
          </div>
          <div className="pl-2 text-center">
            <span className="text-[10px] uppercase font-semibold text-[#556B63] block">VDOT Base</span>
            <p className="text-sm font-black text-[#059669] tabular-nums mt-0.5">{athlete.paceZones.vdot}</p>
          </div>
        </div>

        {/* Botão de Zonas de Pace */}
        <button
          onClick={() => setShowZones(!showZones)}
          className="mt-3.5 w-full flex items-center justify-between rounded-lg bg-[#F6FAF8] hover:bg-slate-100 border border-[#DCE7E2] px-3 py-2 text-xs font-semibold text-[#142620] transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-[#059669]" />
            Minhas Zonas de Ritmo (Pace)
          </span>
          <ChevronRight className={`h-4 w-4 text-[#556B63] transition-transform ${showZones ? 'rotate-90' : ''}`} />
        </button>

        {/* Tabela expansível de Zonas */}
        {showZones && (
          <div className="mt-2.5 space-y-1.5 rounded-lg bg-[#F6FAF8] p-3 text-xs border border-[#DCE7E2]">
            <div className="flex justify-between items-center text-[#556B63] pb-1.5 border-b border-[#DCE7E2] text-[10px] uppercase font-bold">
              <span>Zona de Treino (5k: {athlete.personalRecords['5k'] || '--:--'})</span>
              <span>Ritmo Alvo</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-emerald-700 font-semibold">Z1 - Regenerativo</span>
              <span className="text-[#142620] font-mono font-semibold">{athlete.paceZones.z1_recovery}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-sky-700 font-semibold">Z2 - Rodagem Aeróbica</span>
              <span className="text-[#142620] font-mono font-semibold">{athlete.paceZones.z2_aerobic}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-amber-700 font-semibold">Z3 - Ritmo Prova (Tempo)</span>
              <span className="text-[#142620] font-mono font-semibold">{athlete.paceZones.z3_tempo}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-orange-600 font-semibold">Z4 - Limiar de Lactato</span>
              <span className="text-[#142620] font-mono font-semibold">{athlete.paceZones.z4_threshold}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[#059669] font-bold">Z5 - Tiros / VO2max</span>
              <span className="text-[#142620] font-mono font-bold">{athlete.paceZones.z5_interval}</span>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Aviso Inteligente de Domingo: gerar planilha da próxima semana com base na semana anterior */}
      {showSundayNextWeekPrompt && (
        <div className="rounded-xl border border-[#059669]/35 bg-gradient-to-br from-[#ECFDF5] to-white p-4 shadow-xs space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#059669] text-white shrink-0 shadow-xs">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="space-y-1 min-w-0">
              <h3 className="text-xs font-extrabold text-[#142620]">
                Domingo! Gerar planilha da próxima semana?
              </h3>
              <p className="text-[11px] text-[#556B63] leading-relaxed">
                Deseja gerar a planilha de{' '}
                <strong className="text-[#142620]">
                  {formatShortBr(nextMondayIso)} a {formatShortBr(nextSundayIso)}
                </strong>{' '}
                com base nos{' '}
                <strong className="text-[#059669]">
                  {currentWeekCompleted.length} treino(s) ({currentWeekCompletedKm.toFixed(1)} km)
                </strong>{' '}
                realizados nesta semana?
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleConfirmGenerateNextWeek(nextMondayIso, 1)}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] py-2 px-3 text-[11px] font-extrabold text-white shadow-xs transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Sim, gerar planilha
            </button>
            <button
              type="button"
              onClick={handleDismissSundayPrompt}
              className="rounded-lg border border-[#DCE7E2] bg-white hover:bg-[#F6FAF8] py-2 px-3 text-[11px] font-bold text-[#556B63] transition-colors"
            >
              Agora não
            </button>
          </div>
        </div>
      )}

      {activeBottomTab === 'profile' ? (
        /* ABA VOCÊ: PERFIL, GRÁFICO 12 SEMANAS E SEQUÊNCIA ESTILO STRAVA */
        <ProfileProgressView
          athlete={athlete}
          workouts={workouts}
          onUpdateJourney={onUpdateJourney}
          onUpdateAthlete={onUpdateAthlete}
          onOpenThirdPerson={(wk) =>
            setThirdPersonActivity({ workout: wk, justCompleted: false })
          }
        />
      ) : activeBottomTab === 'journey' ? (
        /* ABA JORNADA: MAPA ILUSTRADO ESTILO THE CONQUEROR */
        <JourneyMapView
          athlete={athlete}
          allAthletes={allAthletes || []}
          workouts={workouts}
          onUpdateJourney={onUpdateJourney}
        />
      ) : activeBottomTab === 'feed' ? (
        /* ABA INÍCIO: FEED DE ATIVIDADES REALIZADAS */
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#556B63] flex items-center gap-1.5">
              <Footprints className="h-3.5 w-3.5 text-[#059669]" />
              Feed de Atividades ({completedFeed.length})
            </h3>
            <button
              type="button"
              onClick={() => setActiveBottomTab('plan')}
              className="text-[11px] font-bold text-[#059669] hover:underline"
            >
              Ver Planilha →
            </button>
          </div>

          {completedFeed.length === 0 ? (
            <div className="rounded-xl border border-[#DCE7E2] bg-white p-6 text-center space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#059669]">
                <Footprints className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-[#142620]">
                  Nenhuma atividade registrada ainda
                </p>
                <p className="text-xs text-[#556B63]">
                  Toque no botão central <strong>Correr</strong> para iniciar uma corrida livre no app ou abra sua <strong>Planilha</strong>.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleStartFreeRun(true)}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] py-2.5 px-3 text-xs font-extrabold text-white shadow-xs transition-colors"
                >
                  <Play className="h-3.5 w-3.5 fill-white" />
                  Correr Agora
                </button>
                <button
                  type="button"
                  onClick={() => setActiveBottomTab('plan')}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] hover:bg-slate-200/70 py-2.5 px-3 text-xs font-bold text-[#142620] transition-colors"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#059669]" />
                  Ver Planilha
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 items-start">
              {completedFeed.map((item) => {
                const srcBadge = getActivitySourceBadge(item);
                const dist = item.log?.distanceKm ?? item.estimatedDistanceKm ?? 0;
                const dur = item.log?.durationMinutes ?? 0;
                const pace = item.log?.avgPace || '--:-- /km';
                const isOwnActivity = item.athleteId === athlete.id;
                const author = feedAthletesById.get(item.athleteId) || {
                  id: item.athleteId,
                  name: 'Atleta PassoLargo',
                  avatarUrl: athlete.avatarUrl,
                };

                const mediaUrls = item.log?.mediaUrls || [];

                return (
                  <article
                    key={item.id}
                    onClick={() => setViewingActivityId(item.id)}
                    className="rounded-xl border border-[#DCE7E2] hover:border-[#059669]/40 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3 cursor-pointer transition-colors"
                  >
                    {/* Topo do Card de Atividade */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={author.avatarUrl}
                          alt={author.name}
                          className="h-9 w-9 rounded-full object-cover ring-1 ring-[#DCE7E2] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-extrabold text-[#142620] truncate">
                              {author.name}
                            </p>
                            {isOwnActivity && (
                              <span className="rounded-full bg-[#ECFDF5] border border-[#059669]/25 px-1.5 py-0.2 text-[9px] font-bold text-[#059669] shrink-0">
                                Você
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#556B63]">
                            {formatDateFullBr(item.scheduledDate)}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold shrink-0 ${srcBadge.cls}`}
                      >
                        {srcBadge.label}
                      </span>
                    </div>

                    {/* Título */}
                    <div>
                      <h4 className="text-sm font-extrabold text-[#142620] leading-snug">
                        {item.title}
                      </h4>
                    </div>

                    {/* Métricas principais */}
                    <div className="grid grid-cols-3 divide-x divide-[#DCE7E2] rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] py-2.5 text-center">
                      <div className="px-1">
                        <span className="text-[10px] uppercase font-bold text-[#556B63] block">
                          Distância
                        </span>
                        <span className="text-sm font-black text-[#142620] tabular-nums">
                          {Number(dist).toFixed(2)} km
                        </span>
                      </div>
                      <div className="px-1">
                        <span className="text-[10px] uppercase font-bold text-[#556B63] block">
                          Pace
                        </span>
                        <span className="text-sm font-black text-[#059669] font-mono tabular-nums">
                          {pace.replace(' /km', '')}
                        </span>
                      </div>
                      <div className="px-1">
                        <span className="text-[10px] uppercase font-bold text-[#556B63] block">
                          Tempo
                        </span>
                        <span className="text-sm font-black text-[#142620] tabular-nums inline-flex items-center gap-0.5">
                          <Clock className="h-3 w-3 text-[#556B63]" />
                          {dur > 0 ? `${dur}m` : '--'}
                        </span>
                      </div>
                    </div>

                    {/* Extras: Modalidade / Elevação / Trilha / FC média / RPE / Feedback */}
                    {(item.log?.activityType ||
                      (item.log?.elevationGainM && item.log.elevationGainM > 0) ||
                      (item.log?.elevationLossM && item.log.elevationLossM > 0) ||
                      item.log?.avgHeartRate ||
                      item.log?.rpeEffort ||
                      item.log?.athleteFeedback) && (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#556B63]">
                          {(() => {
                            const sportOpt = getActivitySportOption(item.log?.activityType);
                            if (!sportOpt) return null;
                            return (
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-[#DCE7E2] px-2 py-0.5 font-bold text-[#142620]">
                                <span>{sportOpt.emoji}</span>
                                {sportOpt.label}
                              </span>
                            );
                          })()}
                          {item.log?.elevationGainM !== undefined && item.log.elevationGainM > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF5] border border-[#059669]/25 px-2 py-0.5 font-bold text-[#064E3B]">
                              <TrendingUp className="h-3 w-3 text-[#059669]" />
                              +{item.log.elevationGainM}m
                            </span>
                          )}
                          {item.log?.elevationLossM !== undefined && item.log.elevationLossM > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-[#DCE7E2] px-2 py-0.5 font-bold text-[#556B63]">
                              <TrendingDown className="h-3 w-3" />
                              -{item.log.elevationLossM}m
                            </span>
                          )}
                          {item.log?.activityType === 'corrida_trilha' &&
                            (() => {
                              const terrainOpt = getTrailTerrainOption(item.log?.trailTerrain);
                              const diffOpt = getTrailDifficultyOption(item.log?.trailDifficulty);
                              return (
                                <>
                                  {terrainOpt && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 font-bold text-amber-800">
                                      <span>{terrainOpt.emoji}</span>
                                      {terrainOpt.label}
                                    </span>
                                  )}
                                  {diffOpt && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-[#064E3B] px-2 py-0.5 font-bold text-white">
                                      {diffOpt.label}
                                    </span>
                                  )}
                                </>
                              );
                            })()}
                          {item.log?.avgHeartRate && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 font-bold text-rose-700">
                              <HeartPulse className="h-3 w-3" />
                              {item.log.avgHeartRate} bpm
                            </span>
                          )}
                          {item.log?.rpeEffort !== undefined && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF5] border border-[#059669]/25 px-2 py-0.5 font-bold text-[#059669]">
                              RPE {item.log.rpeEffort}/10
                            </span>
                          )}
                        </div>

                        {item.log?.athleteFeedback && (
                          <p className="text-xs text-[#142620] italic leading-relaxed">
                            &ldquo;{item.log.athleteFeedback}&rdquo;
                          </p>
                        )}
                      </div>
                    )}

                    {/* Fotos / Mídias anexadas à atividade */}
                    {mediaUrls.length > 0 && (
                      <div
                        className={`grid gap-1.5 ${
                          mediaUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                        }`}
                      >
                        {mediaUrls.slice(0, 4).map((url, idx) => (
                          <img
                            key={idx}
                            src={url}
                            alt={`Foto ${idx + 1} de ${item.title}`}
                            className={`w-full rounded-lg border border-[#DCE7E2] object-cover ${
                              mediaUrls.length === 1 ? 'max-h-56' : 'h-32'
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    {/* Ações rápidas no Feed (Editar, Adicionar mídia e Excluir ficam nos 3 pontinhos ao clicar na atividade) */}
                    {isOwnActivity && (
                      <div
                        className="flex items-center justify-end gap-1.5 pt-1 border-t border-[#DCE7E2]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setThirdPersonActivity({ workout: item, justCompleted: false })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-[#064E3B]/30 bg-[#064E3B] hover:bg-[#047857] px-2.5 py-1 text-[11px] font-bold text-white transition-colors"
                          title="Ver seu personagem em 3ª pessoa na estrada da Terra-Média"
                        >
                          <Compass className="h-3 w-3 text-emerald-300" />
                          Na Estrada
                        </button>
                        <button
                          type="button"
                          disabled={sharingWorkoutId === item.id}
                          onClick={() => void handleShareActivity(item)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#059669]/30 bg-[#ECFDF5] hover:bg-[#059669] hover:text-white disabled:opacity-50 px-2.5 py-1 text-[11px] font-bold text-[#059669] transition-colors"
                        >
                          <Share2 className="h-3 w-3" />
                          {sharingWorkoutId === item.id ? 'Gerando...' : 'Compartilhar'}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        /* ABA PLANILHA: CALENDÁRIO SEMANAL + TREINO DO DIA */
        <div className="space-y-4 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start lg:space-y-0">
          {/* Calendário Semanal (acompanha data real + navegação de semanas) */}
      <div className="lg:col-span-5 lg:sticky lg:top-20 rounded-xl border border-[#DCE7E2] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#142620] min-w-0">
            <Calendar className="h-3.5 w-3.5 text-[#059669] shrink-0" />
            <span className="truncate">Semana ({weekRangeLabel})</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {weekOffset !== 0 && (
              <button
                type="button"
                onClick={() => {
                  setWeekOffset(0);
                  setSelectedDate(todayIso);
                }}
                className="rounded-md border border-[#059669]/30 bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669] hover:bg-[#059669] hover:text-white transition-colors"
              >
                Hoje
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setWeekOffset((w) => w - 1);
                setSelectedDate('');
              }}
              className="rounded-md border border-[#DCE7E2] bg-[#F6FAF8] p-1 text-[#556B63] hover:text-[#142620] transition-colors"
              title="Semana anterior"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setWeekOffset((w) => w + 1);
                setSelectedDate('');
              }}
              className="rounded-md border border-[#DCE7E2] bg-[#F6FAF8] p-1 text-[#556B63] hover:text-[#142620] transition-colors"
              title="Próxima semana"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((d) => {
            const isSelected = effectiveSelectedDate === d.date;
            const isToday = d.date === todayIso;
            const dayWorkout = athleteWorkouts.find((w) => w.scheduledDate === d.date);
            const visualStatus = getWorkoutDayVisualStatus(dayWorkout, d.date, todayIso);

            let tileCls = 'bg-[#F6FAF8] text-[#142620] hover:bg-slate-200/70 border border-[#DCE7E2]';
            let labelCls = 'text-[#556B63]';
            let dotCls = 'bg-slate-300';

            if (isSelected) {
              if (visualStatus === 'missed') {
                tileCls = 'bg-rose-600 text-white font-bold shadow-sm border border-rose-600';
                labelCls = 'text-white/90';
                dotCls = 'bg-white';
              } else {
                tileCls = 'bg-[#059669] text-white font-bold shadow-sm border border-[#059669]';
                labelCls = 'text-white/90';
                dotCls = visualStatus === 'rest' ? 'bg-white/50' : 'bg-white';
              }
            } else if (visualStatus === 'completed') {
              tileCls = 'bg-emerald-50 text-emerald-900 border border-emerald-300 hover:bg-emerald-100/80';
              labelCls = 'text-emerald-700';
              dotCls = 'bg-emerald-500';
            } else if (visualStatus === 'missed') {
              tileCls = 'bg-rose-50 text-rose-800 border border-rose-300 hover:bg-rose-100/80';
              labelCls = 'text-rose-600';
              dotCls = 'bg-rose-500';
            } else if (visualStatus === 'pending_today' || visualStatus === 'upcoming') {
              dotCls = 'bg-[#059669]';
            }

            return (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelectedDate(d.date)}
                className={`relative flex flex-col items-center justify-center py-2 rounded-lg transition-all ${tileCls} ${
                  isToday && !isSelected ? 'ring-2 ring-[#059669]/45' : ''
                }`}
              >
                <span className={`text-[10px] uppercase font-semibold ${labelCls}`}>
                  {d.label}
                </span>
                <span className="text-xs font-extrabold mt-0.5 tabular-nums">{d.dayNum}</span>
                <div className="mt-1 h-1.5 w-1.5 rounded-full">
                  <div className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 px-0.5 text-[10px] text-[#556B63]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Executado
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Não realizado
            </span>
          </div>
          <span className="font-semibold">
            {completedCount}/{scheduledNonRestCount > 0 ? scheduledNonRestCount : 7} concluídos
          </span>
        </div>
      </div>

      {/* Card de Treino do Dia (Estilo Activity Card do Strava) */}
      <div className="lg:col-span-7">
      {currentWorkout ? (
        <div className="rounded-xl border border-[#DCE7E2] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span
                className={`inline-block rounded-md border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  getWorkoutBadge(currentWorkout.type).bg
                }`}
              >
                {getWorkoutBadge(currentWorkout.type).label}
              </span>
              <h3 className="text-lg font-extrabold text-[#142620] mt-1.5 leading-snug">{currentWorkout.title}</h3>
              {currentWorkout.estimatedDistanceKm > 0 && (
                <p className="text-xs text-[#556B63] flex items-center gap-1 mt-1 font-medium">
                  <Footprints className="h-3.5 w-3.5 text-[#059669]" />
                  Distância Estimada: <strong className="text-[#142620]">~{currentWorkout.estimatedDistanceKm} km</strong>
                </p>
              )}
            </div>

            {currentWorkoutVisualStatus === 'completed' && (
              <span className="flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700 shrink-0">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Concluído
              </span>
            )}
            {currentWorkoutVisualStatus === 'missed' && (
              <span className="flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700 shrink-0">
                <XCircle className="h-3.5 w-3.5" />
                Não realizado
              </span>
            )}
          </div>

          {/* Ritmo Alvo Dinâmico */}
          {targetPace && currentWorkout.type !== 'descanso' && currentWorkout.type !== 'forca' && (
            <div className={`flex items-center justify-between rounded-lg border p-3.5 ${targetPace.bgColor}`}>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white border border-[#DCE7E2] shadow-xs">
                  <Flame className={`h-5 w-5 ${targetPace.accent}`} />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#556B63] block">
                    {targetPace.label}
                  </span>
                  <span className={`text-base font-black font-mono tracking-tight ${targetPace.accent}`}>
                    {targetPace.pace}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-[#142620] bg-white px-2.5 py-1 rounded-md border border-[#DCE7E2] font-bold block tabular-nums">
                  VDOT {athlete.paceZones.vdot}
                </span>
                <span className="text-[9px] text-[#556B63] mt-0.5 block">{targetPace.desc}</span>
              </div>
            </div>
          )}

          {/* Blocos do Treino */}
          <div className="space-y-2.5 pt-1">
            {currentWorkout.blocks.warmup && (
              <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#142620] mb-1">
                  <Flame className="h-4 w-4 text-amber-500" />
                  1. Aquecimento
                </div>
                <p className="text-xs text-[#556B63] leading-relaxed">
                  {currentWorkout.blocks.warmup}
                </p>
              </div>
            )}

            {currentWorkout.blocks.main && (
              <div className="rounded-lg border border-[#059669]/30 border-l-4 border-l-[#059669] bg-[#F0FDF4] p-4">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#059669] mb-1.5">
                  <Zap className="h-4 w-4 text-[#059669]" />
                  2. Treino Principal
                </div>
                <p className="text-xs font-semibold text-[#142620] leading-relaxed whitespace-pre-line">
                  {currentWorkout.blocks.main}
                </p>
              </div>
            )}

            {currentWorkout.blocks.cooldown && (
              <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#142620] mb-1">
                  <Wind className="h-4 w-4 text-sky-600" />
                  3. Volta à Calma / Desaquecimento
                </div>
                <p className="text-xs text-[#556B63] leading-relaxed">
                  {currentWorkout.blocks.cooldown}
                </p>
              </div>
            )}
          </div>

          {/* Observações do Treinador */}
          {currentWorkout.coachNotes && (
            <div className="flex items-start gap-2.5 rounded-lg bg-[#F6FAF8] border border-[#DCE7E2] p-3.5 text-xs text-[#556B63]">
              <Info className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#142620] block mb-0.5">Dica do Treinador:</strong>
                {currentWorkout.coachNotes}
              </div>
            </div>
          )}

          {/* Dados do Treino Executado */}
          {currentWorkout.log && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 space-y-2.5">
              <span className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider">Resultado Registrado</span>
              <div className="grid grid-cols-3 divide-x divide-emerald-200 bg-white rounded-lg border border-emerald-200 p-2.5 text-center">
                <div>
                  <span className="text-[10px] text-[#556B63] block">Distância</span>
                  <span className="text-xs font-black text-[#142620] tabular-nums">{currentWorkout.log.distanceKm} km</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#556B63] block">Pace Médio</span>
                  <span className="text-xs font-black text-[#059669] tabular-nums">{currentWorkout.log.avgPace}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#556B63] block">Esforço RPE</span>
                  <span className="text-xs font-black text-[#142620] tabular-nums">{currentWorkout.log.rpeEffort}/10</span>
                </div>
              </div>

              {currentWorkout.log.painLevel !== 'none' && (
                <div className="flex items-center gap-1.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-lg">
                  <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>Dor relatada ({currentWorkout.log.painLevel}): {currentWorkout.log.painLocation}</span>
                </div>
              )}

              {currentWorkout.log.athleteFeedback && (
                <p className="text-xs text-[#142620] italic pt-0.5">
                  "{currentWorkout.log.athleteFeedback}"
                </p>
              )}
            </div>
          )}

          {/* Ações do Treino: Executar no App (GPS), Enviar p/ Garmin ou Registrar Manualmente */}
          {currentWorkout.type !== 'descanso' ? (
            <div className="space-y-2.5 pt-1">
              {currentWorkout.status !== 'completed' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setRunnerWorkout(currentWorkout)}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#059669] hover:bg-[#047857] py-3 text-xs font-extrabold text-white shadow-sm transition-all active:scale-[0.99]"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    Iniciar Treino no App (GPS)
                  </button>

                  <div className={`grid gap-2 ${athlete.intervalsApiKey ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {athlete.intervalsApiKey && (
                      <button
                        type="button"
                        disabled={isSendingToGarmin}
                        onClick={() => void handleSendWorkoutToGarmin()}
                        className="flex items-center justify-center gap-1.5 rounded-lg border border-[#059669]/35 bg-[#ECFDF5] hover:bg-[#059669] hover:text-white disabled:opacity-60 py-2.5 px-3 text-[11px] font-bold text-[#059669] transition-all"
                      >
                        <Watch className={`h-3.5 w-3.5 ${isSendingToGarmin ? 'animate-spin' : ''}`} />
                        {isSendingToGarmin ? 'Enviando...' : 'Enviar p/ Garmin'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setEditingWorkout(currentWorkout)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] hover:bg-slate-200/70 py-2.5 px-3 text-[11px] font-bold text-[#142620] transition-all"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                      Registrar Manual
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartFreeRun(false)}
                    className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#059669]/40 bg-white hover:bg-[#ECFDF5]/60 py-2 text-[11px] font-bold text-[#059669] transition-colors"
                  >
                    <Play className="h-3 w-3" />
                    Prefere correr sem planilha? Iniciar Corrida Livre (GPS)
                  </button>

                  {garminCardMsg && (
                    <div
                      className={`rounded-lg border px-3 py-2.5 text-[11px] space-y-2 ${
                        garminCardMsg.type === 'ok'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      <p className="font-semibold">{garminCardMsg.text}</p>
                      {garminCardMsg.type === 'ok' && onSyncActivities && (
                        <button
                          type="button"
                          disabled={isImportingGarmin}
                          onClick={() => void handleImportCompletedFromGarmin()}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#059669] hover:bg-[#047857] disabled:opacity-60 px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors"
                        >
                          <RefreshCw className={`h-3 w-3 ${isImportingGarmin ? 'animate-spin' : ''}`} />
                          {isImportingGarmin ? 'Buscando no Garmin...' : 'Já concluí no Garmin • Incorporar agora'}
                        </button>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingWorkout(currentWorkout)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] py-2.5 px-3 text-xs font-bold text-[#142620] hover:bg-slate-200/70 transition-all active:scale-[0.99]"
                    >
                      <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                      Editar Dados
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCompletedWorkout(currentWorkout)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 py-2.5 px-3 text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white transition-all active:scale-[0.99]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir Realizado
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartFreeRun(false)}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#059669] hover:bg-[#047857] py-2.5 text-xs font-extrabold text-white shadow-sm transition-all active:scale-[0.99]"
                  >
                    <Play className="h-3.5 w-3.5 fill-white" />
                    Iniciar Corrida Livre no App (GPS)
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleStartFreeRun(false)}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#059669] hover:bg-[#047857] py-3 text-xs font-extrabold text-white shadow-sm transition-all active:scale-[0.99]"
            >
              <Play className="h-4 w-4 fill-white" />
              Iniciar Corrida Livre no App (GPS)
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-[#DCE7E2] bg-white p-6 text-center text-[#556B63] space-y-3">
          <Calendar className="mx-auto h-8 w-8 text-slate-300" />
          <p className="text-xs font-medium">Nenhum treino prescrito para este dia.</p>
          {onGenerateNextWeek && weekWorkouts.length === 0 && weekDays[0] && (
            <button
              type="button"
              onClick={() => handleConfirmGenerateNextWeek(weekDays[0].date)}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#059669]/35 bg-[#ECFDF5] hover:bg-[#059669] hover:text-white py-2.5 px-3 text-xs font-extrabold text-[#059669] transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              Gerar Planilha desta Semana (baseada na anterior)
            </button>
          )}
          <button
            type="button"
            onClick={() => handleStartFreeRun(false)}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#059669] hover:bg-[#047857] py-3 text-xs font-extrabold text-white shadow-sm transition-all active:scale-[0.99]"
          >
            <Play className="h-4 w-4 fill-white" />
            Iniciar Corrida Livre no App (GPS)
          </button>
        </div>
      )}
        </div>
        </div>
      )}
      </div>

      {/* Barra Fixa de Rodapé (somente celular/tablet; no desktop a navegação fica na barra lateral esquerda) */}
      <nav
        aria-label="Navegação principal"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#DCE7E2] bg-white/95 backdrop-blur-md shadow-[0_-2px_10px_rgba(0,0,0,0.05)]"
      >
        <div className="mx-auto max-w-md grid grid-cols-5 items-end px-1.5 pt-1.5 pb-2">
          <button
            type="button"
            onClick={() => {
              setActiveBottomTab('feed');
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              activeBottomTab === 'feed'
                ? 'text-[#059669]'
                : 'text-[#556B63] hover:text-[#142620]'
            }`}
          >
            <Home className="h-5 w-5" />
            <span className="text-[10px] font-bold whitespace-nowrap">Início</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveBottomTab('plan');
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              activeBottomTab === 'plan'
                ? 'text-[#059669]'
                : 'text-[#556B63] hover:text-[#142620]'
            }`}
          >
            <Calendar className="h-5 w-5" />
            <span className="text-[10px] font-bold whitespace-nowrap">Planilha</span>
          </button>

          <button
            type="button"
            onClick={() => handleStartFreeRun(true)}
            className="flex flex-col items-center justify-center -mt-5 group"
            title="Iniciar Corrida Livre no App (GPS)"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#059669] group-hover:bg-[#047857] text-white shadow-lg ring-4 ring-white transition-transform active:scale-95">
              <Play className="h-5 w-5 fill-white ml-0.5" />
            </span>
            <span className="mt-1 text-[10px] font-extrabold text-[#059669] whitespace-nowrap">Correr</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveBottomTab('journey');
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              activeBottomTab === 'journey'
                ? 'text-[#059669]'
                : 'text-[#556B63] hover:text-[#142620]'
            }`}
          >
            <Compass className="h-5 w-5" />
            <span className="text-[10px] font-bold whitespace-nowrap">Terra-Média</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveBottomTab('profile');
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
              activeBottomTab === 'profile'
                ? 'text-[#059669]'
                : 'text-[#556B63] hover:text-[#142620]'
            }`}
          >
            <img
              src={athlete.avatarUrl}
              alt="Você"
              className={`h-5 w-5 rounded-full object-cover ${
                activeBottomTab === 'profile'
                  ? 'ring-2 ring-[#059669]'
                  : 'ring-1 ring-[#DCE7E2]'
              }`}
            />
            <span className="text-[10px] font-bold whitespace-nowrap">Você</span>
          </button>
        </div>
      </nav>

      {editingWorkout && (
        <WorkoutFeedbackModal
          workout={editingWorkout}
          onClose={() => setEditingWorkout(null)}
          onSave={handleSaveFeedback}
        />
      )}

      {runnerWorkout && (
        <LiveWorkoutRunnerModal
          workout={runnerWorkout}
          targetPaceLabel={runnerWorkout.id === currentWorkout?.id ? targetPace?.label : undefined}
          targetPaceText={runnerWorkout.id === currentWorkout?.id ? targetPace?.pace : undefined}
          onClose={() => setRunnerWorkout(null)}
          onComplete={handleSaveFeedback}
        />
      )}

      {thirdPersonActivity && (
        <ThirdPersonJourneyModal
          athlete={athlete}
          allWorkouts={workouts}
          activity={thirdPersonActivity.workout}
          isJustCompleted={thirdPersonActivity.justCompleted}
          onClose={() => setThirdPersonActivity(null)}
          onOpenFullMap={() => setActiveBottomTab('journey')}
        />
      )}

      {(() => {
        if (!viewingActivityId) return null;
        const viewed = workouts.find((w) => w.id === viewingActivityId);
        if (!viewed) return null;
        const isOwn = viewed.athleteId === athlete.id;
        const author = feedAthletesById.get(viewed.athleteId) || {
          id: viewed.athleteId,
          name: 'Atleta PassoLargo',
          avatarUrl: athlete.avatarUrl,
        };
        return (
          <ActivityDetailModal
            workout={viewed}
            authorName={author.name}
            authorAvatarUrl={author.avatarUrl}
            isOwnActivity={isOwn}
            sourceBadge={getActivitySourceBadge(viewed)}
            dateLabel={formatDateFullBr(viewed.scheduledDate)}
            isSharing={sharingWorkoutId === viewed.id}
            onClose={() => setViewingActivityId(null)}
            onEdit={(wk) => setEditingWorkout(wk)}
            onDelete={(wk) => {
              setViewingActivityId(null);
              handleDeleteCompletedWorkout(wk);
            }}
            onUpdateMedia={handleUpdateActivityMedia}
            onShare={(wk) => void handleShareActivity(wk)}
            onOpenThirdPerson={(wk) =>
              setThirdPersonActivity({ workout: wk, justCompleted: false })
            }
          />
        );
      })()}
    </div>
  );
}
