'use client';

import React, { useEffect, useState } from 'react';
import { ActivitySportType, TrailDifficultyLevel, TrailTerrainType, Workout } from '@/types';
import {
  ACTIVITY_SPORT_OPTIONS,
  TRAIL_DIFFICULTY_OPTIONS,
  TRAIL_TERRAIN_OPTIONS,
} from '@/lib/garminSync';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flame,
  HeartPulse,
  Mountain,
  Navigation,
  TrendingDown,
  TrendingUp,
  Watch,
  X,
} from 'lucide-react';

interface GarminSyncConfirmModalProps {
  pendingWorkouts: Workout[];
  onConfirm: (confirmedWorkout: Workout) => void;
  onDiscard: (discardedWorkout: Workout) => void;
  onCloseAll: () => void;
}

function formatPaceFromInputs(distanceKm: number, durationMin: number): string {
  if (!Number.isFinite(distanceKm) || !Number.isFinite(durationMin) || distanceKm <= 0 || durationMin <= 0) {
    return '--:-- /km';
  }
  const secPerKm = Math.round((durationMin * 60) / distanceKm);
  const mins = Math.floor(secPerKm / 60);
  const secs = secPerKm % 60;
  return `${mins}:${secs.toString().padStart(2, '0')} /km`;
}

function formatDateBr(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
}

export function GarminSyncConfirmModal({
  pendingWorkouts,
  onConfirm,
  onDiscard,
  onCloseAll,
}: GarminSyncConfirmModalProps) {
  const current = pendingWorkouts[0];
  const [title, setTitle] = useState(current?.title || '');
  const [distanceStr, setDistanceStr] = useState(
    current?.log?.distanceKm !== undefined ? String(current.log.distanceKm) : ''
  );
  const [durationStr, setDurationStr] = useState(
    current?.log?.durationMinutes !== undefined ? String(current.log.durationMinutes) : ''
  );
  const [rpe, setRpe] = useState<number>(current?.log?.rpeEffort ?? 6);
  const [feedback, setFeedback] = useState(current?.log?.athleteFeedback || '');
  const [activityType, setActivityType] = useState<ActivitySportType | ''>(
    current?.log?.activityType || ''
  );
  const [elevationGainStr, setElevationGainStr] = useState(
    current?.log?.elevationGainM !== undefined ? String(current.log.elevationGainM) : ''
  );
  const [elevationLossStr, setElevationLossStr] = useState(
    current?.log?.elevationLossM !== undefined ? String(current.log.elevationLossM) : ''
  );
  const [trailTerrain, setTrailTerrain] = useState<TrailTerrainType | undefined>(
    current?.log?.trailTerrain
  );
  const [trailDifficulty, setTrailDifficulty] = useState<TrailDifficultyLevel | undefined>(
    current?.log?.trailDifficulty
  );
  const [trailHydration, setTrailHydration] = useState(current?.log?.trailHydration || '');
  const [trailGear, setTrailGear] = useState(current?.log?.trailGear || '');
  const [typeError, setTypeError] = useState(false);

  // Atualiza os campos quando avançar para a próxima corrida pendente da fila
  useEffect(() => {
    if (!current) return;
    setTitle(current.title || 'Atividade Garmin');
    setDistanceStr(
      current.log?.distanceKm !== undefined ? String(current.log.distanceKm) : ''
    );
    setDurationStr(
      current.log?.durationMinutes !== undefined ? String(current.log.durationMinutes) : ''
    );
    setRpe(current.log?.rpeEffort ?? 6);
    setFeedback(current.log?.athleteFeedback || '');
    setActivityType(current.log?.activityType || '');
    setElevationGainStr(
      current.log?.elevationGainM !== undefined ? String(current.log.elevationGainM) : ''
    );
    setElevationLossStr(
      current.log?.elevationLossM !== undefined ? String(current.log.elevationLossM) : ''
    );
    setTrailTerrain(current.log?.trailTerrain);
    setTrailDifficulty(current.log?.trailDifficulty);
    setTrailHydration(current.log?.trailHydration || '');
    setTrailGear(current.log?.trailGear || '');
    setTypeError(false);
  }, [current?.id, current?.log?.id]);

  if (!current) return null;

  const distNum = parseFloat(distanceStr.replace(',', '.'));
  const durNum = parseFloat(durationStr.replace(',', '.'));
  const computedPace = formatPaceFromInputs(distNum, durNum);
  const isMatchedToPlan = !current.id.startsWith('wk-garmin-') && !current.id.startsWith('w-garmin-');
  const wasTypeAutoDetected = Boolean(current.log?.activityType);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityType) {
      setTypeError(true);
      return;
    }
    const safeDist = Number.isFinite(distNum) && distNum >= 0 ? Number(distNum.toFixed(2)) : 0;
    const safeDur = Number.isFinite(durNum) && durNum >= 0 ? Number(durNum.toFixed(2)) : 0;
    const gainNum = parseFloat(elevationGainStr.replace(',', '.'));
    const lossNum = parseFloat(elevationLossStr.replace(',', '.'));
    const safeGain = Number.isFinite(gainNum) && gainNum >= 0 ? Math.round(gainNum) : undefined;
    const safeLoss = Number.isFinite(lossNum) && lossNum >= 0 ? Math.round(lossNum) : undefined;
    const isTrail = activityType === 'corrida_trilha';

    const updated: Workout = {
      ...current,
      title: title.trim() || current.title,
      type:
        activityType === 'musculacao'
          ? 'forca'
          : current.type,
      estimatedDistanceKm:
        current.estimatedDistanceKm > 0 ? current.estimatedDistanceKm : safeDist,
      status: 'completed',
      log: {
        id: current.log?.id || `log-garmin-${Date.now()}`,
        workoutId: current.id,
        completedAt: current.log?.completedAt || new Date().toISOString(),
        distanceKm: safeDist,
        durationMinutes: safeDur,
        avgPace: computedPace !== '--:-- /km' ? computedPace : (current.log?.avgPace || '--:-- /km'),
        avgHeartRate: current.log?.avgHeartRate,
        rpeEffort: rpe,
        painLevel: current.log?.painLevel || 'none',
        athleteFeedback: feedback.trim() || undefined,
        activityType,
        elevationGainM: safeGain,
        elevationLossM: safeLoss,
        trailTerrain: isTrail ? trailTerrain : undefined,
        trailDifficulty: isTrail ? trailDifficulty : undefined,
        trailHydration: isTrail && trailHydration.trim() ? trailHydration.trim() : undefined,
        trailGear: isTrail && trailGear.trim() ? trailGear.trim() : undefined,
        mediaUrls: current.log?.mediaUrls,
      },
    };

    onConfirm(updated);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Confirmar atividade sincronizada"
    >
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-2xl border border-[#DCE7E2] bg-white shadow-2xl overflow-hidden">
        {/* Topo */}
        <div className="flex items-center justify-between gap-2 bg-[#064E3B] px-4 py-3 text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Watch className="h-4 w-4 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate">
                Confirmar Atividade Sincronizada
              </p>
              <p className="text-[10px] text-emerald-200 font-semibold">
                {pendingWorkouts.length > 1
                  ? `Atividade 1 de ${pendingWorkouts.length} pendentes`
                  : 'Revise os dados antes de gravar no PassoLargo'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseAll}
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
            aria-label="Fechar confirmação"
            title="Decidir depois"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Formulário editável */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* Badges de data + vínculo com planilha */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-[#F6FAF8] border border-[#DCE7E2] px-2.5 py-0.5 text-[11px] font-bold text-[#142620]">
              Data: {formatDateBr(current.scheduledDate)}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                isMatchedToPlan
                  ? 'bg-[#ECFDF5] border-[#059669]/30 text-[#059669]'
                  : 'bg-sky-50 border-sky-200 text-sky-700'
              }`}
            >
              {isMatchedToPlan ? 'Vinculada ao treino da planilha' : 'Corrida avulsa (Garmin)'}
            </span>
          </div>

          {/* Tipo de Atividade (preenchido automaticamente se veio do relógio, ou solicita escolha) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-[#142620]">
                Tipo de atividade
              </label>
              {wasTypeAutoDetected ? (
                <span className="rounded-full bg-[#ECFDF5] border border-[#059669]/25 px-2 py-0.5 text-[9px] font-extrabold text-[#059669]">
                  Detectado automaticamente
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 border border-amber-300 px-2 py-0.5 text-[9px] font-extrabold text-amber-800">
                  Escolha a modalidade
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {ACTIVITY_SPORT_OPTIONS.map((opt) => {
                const selected = activityType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setActivityType(opt.id);
                      setTypeError(false);
                    }}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-left text-[11px] font-bold transition-all ${
                      selected
                        ? 'border-[#059669] bg-[#ECFDF5] text-[#064E3B] ring-1 ring-[#059669]'
                        : 'border-[#DCE7E2] bg-[#F6FAF8] text-[#556B63] hover:border-[#059669]/40 hover:text-[#142620]'
                    }`}
                  >
                    <span className="text-sm leading-none">{opt.emoji}</span>
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {typeError && (
              <p className="flex items-center gap-1 text-[11px] font-bold text-rose-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                Selecione o tipo de atividade antes de gravar.
              </p>
            )}
          </div>

          {/* Título */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#556B63] block">
              Nome da atividade
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] px-3 py-2 text-xs font-bold text-[#142620] focus:border-[#059669] focus:bg-white focus:outline-none"
              required
            />
          </div>

          {/* Distância e Duração editáveis */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#DCE7E2] bg-[#F6FAF8] p-3 space-y-1">
              <label className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#556B63]">
                <Navigation className="h-3 w-3 text-[#059669]" />
                Distância (km)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={distanceStr}
                onChange={(e) => setDistanceStr(e.target.value)}
                className="w-full bg-transparent text-lg font-black text-[#142620] focus:outline-none tabular-nums"
                required
              />
            </div>

            <div className="rounded-xl border border-[#DCE7E2] bg-[#F6FAF8] p-3 space-y-1">
              <label className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#556B63]">
                <Clock className="h-3 w-3 text-[#059669]" />
                Duração (min)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={durationStr}
                onChange={(e) => setDurationStr(e.target.value)}
                className="w-full bg-transparent text-lg font-black text-[#142620] focus:outline-none tabular-nums"
                required
              />
            </div>
          </div>

          {/* Pace calculado + FC média */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#059669]/25 bg-[#ECFDF5] px-3.5 py-2.5">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#064E3B]">
              <Flame className="h-4 w-4 text-[#059669]" />
              Pace Médio
            </span>
            <div className="flex items-center gap-2">
              {current.log?.avgHeartRate && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  <HeartPulse className="h-3 w-3" />
                  {current.log.avgHeartRate} bpm
                </span>
              )}
              <span className="font-mono text-sm font-black text-[#059669] tabular-nums">
                {computedPace}
              </span>
            </div>
          </div>

          {/* Elevação (D+ / D-) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#DCE7E2] bg-[#F6FAF8] p-3 space-y-1">
              <label className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#556B63]">
                <TrendingUp className="h-3 w-3 text-[#059669]" />
                Ganho Elev. (D+ m)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={elevationGainStr}
                onChange={(e) => setElevationGainStr(e.target.value)}
                placeholder="0"
                className="w-full bg-transparent text-base font-black text-[#142620] placeholder-slate-400 focus:outline-none tabular-nums"
              />
            </div>

            <div className="rounded-xl border border-[#DCE7E2] bg-[#F6FAF8] p-3 space-y-1">
              <label className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#556B63]">
                <TrendingDown className="h-3 w-3 text-[#556B63]" />
                Perda Elev. (D- m)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={elevationLossStr}
                onChange={(e) => setElevationLossStr(e.target.value)}
                placeholder="0"
                className="w-full bg-transparent text-base font-black text-[#142620] placeholder-slate-400 focus:outline-none tabular-nums"
              />
            </div>
          </div>

          {/* Campos específicos para Corrida em Trilha */}
          {activityType === 'corrida_trilha' && (
            <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5]/60 p-3.5 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#064E3B]">
                <Mountain className="h-4 w-4 text-[#059669]" />
                Detalhes da Corrida em Trilha
              </div>

              {/* Terreno */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#142620] block">
                  Tipo de terreno
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {TRAIL_TERRAIN_OPTIONS.map((opt) => {
                    const selected = trailTerrain === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTrailTerrain(selected ? undefined : opt.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                          selected
                            ? 'border-[#059669] bg-[#059669] text-white shadow-xs'
                            : 'border-[#DCE7E2] bg-white text-[#142620] hover:border-[#059669]/50'
                        }`}
                      >
                        <span>{opt.emoji}</span>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Nível técnico / dificuldade */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#142620] block">
                  Dificuldade técnica
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {TRAIL_DIFFICULTY_OPTIONS.map((opt) => {
                    const selected = trailDifficulty === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTrailDifficulty(selected ? undefined : opt.id)}
                        className={`rounded-lg border py-1.5 text-[11px] font-bold transition-all ${
                          selected
                            ? 'border-[#064E3B] bg-[#064E3B] text-white shadow-xs'
                            : 'border-[#DCE7E2] bg-white text-[#556B63] hover:text-[#142620]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hidratação / Nutrição */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#142620] block">
                  Hidratação e nutrição (opcional)
                </label>
                <input
                  type="text"
                  value={trailHydration}
                  onChange={(e) => setTrailHydration(e.target.value)}
                  placeholder="Ex: 1L água + 2 géis de carboidrato"
                  className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] placeholder-slate-400 focus:border-[#059669] focus:outline-none"
                />
              </div>

              {/* Equipamento / Tênis */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#142620] block">
                  Tênis / equipamento (opcional)
                </label>
                <input
                  type="text"
                  value={trailGear}
                  onChange={(e) => setTrailGear(e.target.value)}
                  placeholder="Ex: Tênis de trilha + colete + bastões"
                  className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] placeholder-slate-400 focus:border-[#059669] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Percepção de Esforço (RPE) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-[#142620]">Esforço percebido (RPE)</span>
              <span className="font-black text-[#059669]">{rpe} / 10</span>
            </div>
            <div className="grid grid-cols-10 gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRpe(val)}
                  className={`rounded-md py-1.5 text-[11px] font-extrabold transition-colors ${
                    rpe === val
                      ? 'bg-[#059669] text-white shadow-xs'
                      : 'border border-[#DCE7E2] bg-[#F6FAF8] text-[#556B63] hover:text-[#142620]'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

          {/* Comentário opcional */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#556B63] block">
              Como você se sentiu? (opcional)
            </label>
            <textarea
              rows={2}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Ex: Ritmo encaixou bem, sensação leve..."
              className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:bg-white focus:outline-none resize-none"
            />
          </div>

          {/* Ações */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onDiscard(current)}
              className="rounded-xl border border-[#DCE7E2] bg-[#F6FAF8] hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-3.5 py-2.5 text-xs font-bold text-[#556B63] transition-colors"
            >
              Ignorar
            </button>
            <button
              type="submit"
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] py-2.5 px-4 text-xs font-extrabold text-white shadow-sm transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirmar e Gravar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
