'use client';

import React, { useState } from 'react';
import { AthleteProfile, Workout, WorkoutLog } from '@/types';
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
  Trash2
} from 'lucide-react';
import { WorkoutFeedbackModal } from './WorkoutFeedbackModal';
import { HealthSyncCard } from './HealthSyncCard';
import { LiveWorkoutRunnerModal } from './LiveWorkoutRunnerModal';
import {
  formatIsoDateLocal,
  getWeekDaysWithOffset,
  getWorkoutDayVisualStatus,
} from '@/lib/weekUtils';

interface AthleteViewProps {
  athlete: AthleteProfile;
  workouts: Workout[];
  onUpdateWorkout: (workout: Workout) => void;
  onDeleteWorkout?: (workoutId: string) => void;
  onSyncActivities?: () => Promise<void> | void;
}

export function AthleteView({ athlete, workouts, onUpdateWorkout, onDeleteWorkout, onSyncActivities }: AthleteViewProps) {
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [runnerWorkout, setRunnerWorkout] = useState<Workout | null>(null);
  const [showZones, setShowZones] = useState(false);
  const [isSendingToGarmin, setIsSendingToGarmin] = useState(false);
  const [isImportingGarmin, setIsImportingGarmin] = useState(false);
  const [garminCardMsg, setGarminCardMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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
    const targetWorkout = runnerWorkout ?? currentWorkout;
    if (!targetWorkout) return;
    const updated: Workout = {
      ...targetWorkout,
      estimatedDistanceKm:
        targetWorkout.estimatedDistanceKm > 0
          ? targetWorkout.estimatedDistanceKm
          : log.distanceKm,
      status: 'completed',
      log,
    };
    onUpdateWorkout(updated);
    setIsModalOpen(false);
    setRunnerWorkout(null);
  };

  const handleDeleteCompletedWorkout = () => {
    if (!currentWorkout) return;
    const isAdHocRun =
      currentWorkout.id.startsWith('wk-free-') || currentWorkout.id.startsWith('wk-garmin-');

    const msg = isAdHocRun
      ? `Excluir permanentemente a atividade "${currentWorkout.title}"?`
      : `Excluir o registro realizado de "${currentWorkout.title}"? A prescrição da planilha será mantida como pendente.`;

    if (!window.confirm(msg)) return;

    if (isAdHocRun && onDeleteWorkout) {
      onDeleteWorkout(currentWorkout.id);
    } else {
      const { log: _removedLog, ...rest } = currentWorkout;
      void _removedLog;
      onUpdateWorkout({
        ...rest,
        status: 'pending',
      });
    }
  };

  const handleStartFreeRun = () => {
    const runDate = effectiveSelectedDate || todayIso;
    const freeWorkout: Workout = {
      id: `wk-free-${Date.now()}`,
      athleteId: athlete.id,
      scheduledDate: runDate,
      title: 'Corrida Livre (PaceRun GPS)',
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
    <div className="mx-auto w-full max-w-md pb-24 px-4 pt-4 space-y-4">
      {/* Card de Perfil do Atleta - Estilo Strava */}
      <div className="rounded-xl border border-[#DCE7E2] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex items-center gap-3.5">
          <img
            src={athlete.avatarUrl}
            alt={athlete.name}
            className="h-14 w-14 rounded-full object-cover ring-2 ring-[#059669]/30"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold text-[#059669] uppercase tracking-wider">Atleta PaceRun</span>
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

      {/* Card Saúde & Wearables (Health Connect / Apple HealthKit) */}
      <HealthSyncCard athlete={athlete} onSyncActivities={onSyncActivities} />

      {/* Calendário Semanal (acompanha data real + navegação de semanas) */}
      <div className="rounded-xl border border-[#DCE7E2] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-2.5">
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
                      onClick={() => setIsModalOpen(true)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] hover:bg-slate-200/70 py-2.5 px-3 text-[11px] font-bold text-[#142620] transition-all"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                      Registrar Manual
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartFreeRun}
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
                      onClick={() => setIsModalOpen(true)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] py-2.5 px-3 text-xs font-bold text-[#142620] hover:bg-slate-200/70 transition-all active:scale-[0.99]"
                    >
                      <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                      Editar Dados
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteCompletedWorkout}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 py-2.5 px-3 text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white transition-all active:scale-[0.99]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir Realizado
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartFreeRun}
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
              onClick={handleStartFreeRun}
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
          <button
            type="button"
            onClick={handleStartFreeRun}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#059669] hover:bg-[#047857] py-3 text-xs font-extrabold text-white shadow-sm transition-all active:scale-[0.99]"
          >
            <Play className="h-4 w-4 fill-white" />
            Iniciar Corrida Livre no App (GPS)
          </button>
        </div>
      )}

      {isModalOpen && currentWorkout && (
        <WorkoutFeedbackModal
          workout={currentWorkout}
          onClose={() => setIsModalOpen(false)}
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
    </div>
  );
}
