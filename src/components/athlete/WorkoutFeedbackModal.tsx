'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivitySportType,
  TrailDifficultyLevel,
  TrailTerrainType,
  Workout,
  WorkoutLog,
} from '@/types';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Clock,
  Navigation,
  TrendingUp,
  TrendingDown,
  Mountain,
} from 'lucide-react';
import {
  ACTIVITY_SPORT_OPTIONS,
  TRAIL_DIFFICULTY_OPTIONS,
  TRAIL_TERRAIN_OPTIONS,
} from '@/lib/garminSync';

interface WorkoutFeedbackModalProps {
  workout: Workout;
  onClose: () => void;
  onSave: (log: WorkoutLog) => void;
}

export function WorkoutFeedbackModal({ workout, onClose, onSave }: WorkoutFeedbackModalProps) {
  const existingLog = workout.log;
  const [activityType, setActivityType] = useState<ActivitySportType>(
    existingLog?.activityType ?? (workout.type === 'forca' ? 'musculacao' : 'corrida')
  );
  const [distanceKm, setDistanceKm] = useState<string>(
    existingLog !== undefined ? String(existingLog.distanceKm) : ''
  );
  const [durationMinutes, setDurationMinutes] = useState<string>(
    existingLog !== undefined ? String(existingLog.durationMinutes) : ''
  );
  const [elevationGainStr, setElevationGainStr] = useState<string>(
    existingLog?.elevationGainM !== undefined ? String(existingLog.elevationGainM) : ''
  );
  const [elevationLossStr, setElevationLossStr] = useState<string>(
    existingLog?.elevationLossM !== undefined ? String(existingLog.elevationLossM) : ''
  );
  const [trailTerrain, setTrailTerrain] = useState<TrailTerrainType | undefined>(
    existingLog?.trailTerrain
  );
  const [trailDifficulty, setTrailDifficulty] = useState<TrailDifficultyLevel | undefined>(
    existingLog?.trailDifficulty
  );
  const [trailHydration, setTrailHydration] = useState<string>(existingLog?.trailHydration ?? '');
  const [trailGear, setTrailGear] = useState<string>(existingLog?.trailGear ?? '');
  const [rpeEffort, setRpeEffort] = useState<number>(existingLog?.rpeEffort ?? 7);
  const [painLevel, setPainLevel] = useState<'none' | 'mild' | 'moderate' | 'severe'>(
    existingLog?.painLevel ?? 'none'
  );
  const [painLocation, setPainLocation] = useState<string>(existingLog?.painLocation ?? '');
  const [feedback, setFeedback] = useState<string>(existingLog?.athleteFeedback ?? '');
  const historyPushedRef = useRef(false);
  const ignoreNextPopRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!historyPushedRef.current) {
      window.history.pushState({ pacerunOverlay: 'feedback' }, '');
      historyPushedRef.current = true;
    }

    const handlePopState = () => {
      if (ignoreNextPopRef.current) {
        ignoreNextPopRef.current = false;
        return;
      }
      if (!historyPushedRef.current) return;
      historyPushedRef.current = false;
      onClose();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [onClose]);

  const handleCloseClean = () => {
    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      ignoreNextPopRef.current = true;
      window.history.back();
    }
    onClose();
  };

  const dist = parseFloat(distanceKm.replace(',', '.'));
  const dur = parseFloat(durationMinutes.replace(',', '.'));
  let calculatedPace = '--:-- /km';

  if (!isNaN(dist) && dist > 0 && !isNaN(dur) && dur > 0) {
    const totalSeconds = dur * 60;
    const secPerKm = totalSeconds / dist;
    const paceMins = Math.floor(secPerKm / 60);
    const paceSecs = Math.round(secPerKm % 60);
    if (paceSecs === 60) {
      calculatedPace = `${paceMins + 1}:00 /km`;
    } else {
      calculatedPace = `${paceMins}:${paceSecs < 10 ? '0' : ''}${paceSecs} /km`;
    }
  }

  const rpeDescriptions: Record<number, { text: string }> = {
    1: { text: 'Extremamente Leve (quase repouso)' },
    2: { text: 'Muito Fácil (conversa contínua)' },
    3: { text: 'Fácil (confortável)' },
    4: { text: 'Moderado Leve (respiração cadenciada)' },
    5: { text: 'Moderado (esforço perceptível)' },
    6: { text: 'Moderado Intenso (frases curtas)' },
    7: { text: 'Forte (foco exigido)' },
    8: { text: 'Muito Forte (limiar/tiros pesados)' },
    9: { text: 'Quase Máximo (respiração ofegante)' },
    10: { text: 'Máximo Exaustivo (sprint final/teste)' },
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const gainNum = parseFloat(elevationGainStr.replace(',', '.'));
    const lossNum = parseFloat(elevationLossStr.replace(',', '.'));
    const safeGain = Number.isFinite(gainNum) && gainNum >= 0 ? Math.round(gainNum) : undefined;
    const safeLoss = Number.isFinite(lossNum) && lossNum >= 0 ? Math.round(lossNum) : undefined;
    const isTrail = activityType === 'corrida_trilha';

    const newLog: WorkoutLog = {
      id: existingLog?.id || `log-${Date.now()}`,
      workoutId: workout.id,
      completedAt: existingLog?.completedAt || new Date().toISOString(),
      distanceKm: !isNaN(dist) && dist >= 0 ? Number(dist.toFixed(2)) : 0,
      durationMinutes: !isNaN(dur) && dur >= 0 ? Number(dur.toFixed(2)) : 0,
      avgPace: calculatedPace,
      avgHeartRate: existingLog?.avgHeartRate,
      rpeEffort,
      painLevel,
      painLocation: painLevel !== 'none' ? painLocation : undefined,
      athleteFeedback: feedback,
      activityType,
      elevationGainM: safeGain,
      elevationLossM: safeLoss,
      trailTerrain: isTrail ? trailTerrain : undefined,
      trailDifficulty: isTrail ? trailDifficulty : undefined,
      trailHydration: isTrail && trailHydration.trim() ? trailHydration.trim() : undefined,
      trailGear: isTrail && trailGear.trim() ? trailGear.trim() : undefined,
    };
    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      ignoreNextPopRef.current = true;
      window.history.back();
    }
    onSave(newLog);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-xs transition-all animate-in fade-in">
      <div className="w-full max-w-lg rounded-t-2xl sm:rounded-xl border border-[#DCE7E2] bg-white p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-[#DCE7E2]">
          <div>
            <span className="text-[11px] font-bold text-[#059669] uppercase tracking-wider">
              {existingLog ? 'Editar Atividade' : 'Registrar Atividade'}
            </span>
            <h3 className="text-lg font-extrabold text-[#142620]">{workout.title}</h3>
          </div>
          <button
            type="button"
            onClick={handleCloseClean}
            className="rounded-lg p-1.5 text-[#556B63] hover:bg-[#F6FAF8] hover:text-[#142620] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Tipo de atividade */}
          <div>
            <label className="block text-xs font-bold text-[#142620] mb-2">
              Tipo de atividade
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {ACTIVITY_SPORT_OPTIONS.map((opt) => {
                const isSelected = activityType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActivityType(opt.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-left text-xs font-bold transition-all ${
                      isSelected
                        ? 'border-[#059669] bg-[#ECFDF5] text-[#064E3B] shadow-xs'
                        : 'border-[#DCE7E2] bg-[#F6FAF8] text-[#142620] hover:border-[#059669]/40'
                    }`}
                  >
                    <span className="text-sm leading-none">{opt.emoji}</span>
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Distância e Tempo */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-3.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#556B63]">
                <Navigation className="h-3.5 w-3.5 text-[#059669]" /> Distância (km)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="mt-1.5 w-full bg-transparent text-xl font-black text-[#142620] focus:outline-none tabular-nums"
                placeholder="0.00"
                required
              />
            </div>

            <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-3.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#556B63]">
                <Clock className="h-3.5 w-3.5 text-[#059669]" /> Duração (minutos)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="mt-1.5 w-full bg-transparent text-xl font-black text-[#142620] focus:outline-none tabular-nums"
                placeholder="0.00"
                required
              />
            </div>
          </div>

          {/* Ritmo Médio Calculado */}
          <div className="flex items-center justify-between rounded-lg bg-[#ECFDF5] border border-[#059669]/25 px-4 py-3">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-[#059669]" />
              <span className="text-xs font-bold text-[#142620]">Ritmo Médio (Pace)</span>
            </div>
            <span className="text-base font-black text-[#059669] font-mono tabular-nums">{calculatedPace}</span>
          </div>

          {/* Elevação (Ganho D+ / Perda D-) */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-3.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#556B63]">
                <TrendingUp className="h-3.5 w-3.5 text-[#059669]" /> Ganho Elev. (D+ m)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={elevationGainStr}
                onChange={(e) => setElevationGainStr(e.target.value)}
                className="mt-1.5 w-full bg-transparent text-xl font-black text-[#142620] placeholder-slate-400 focus:outline-none tabular-nums"
                placeholder="0"
              />
            </div>

            <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-3.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#556B63]">
                <TrendingDown className="h-3.5 w-3.5 text-[#556B63]" /> Perda Elev. (D- m)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={elevationLossStr}
                onChange={(e) => setElevationLossStr(e.target.value)}
                className="mt-1.5 w-full bg-transparent text-xl font-black text-[#142620] placeholder-slate-400 focus:outline-none tabular-nums"
                placeholder="0"
              />
            </div>
          </div>

          {/* Campos específicos para Corrida em Trilha */}
          {activityType === 'corrida_trilha' && (
            <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5]/60 p-4 space-y-3.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#064E3B]">
                <Mountain className="h-4 w-4 text-[#059669]" />
                Detalhes da Corrida em Trilha
              </div>

              {/* Tipo de terreno */}
              <div>
                <label className="block text-xs font-bold text-[#142620] mb-1.5">
                  Tipo de terreno
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {TRAIL_TERRAIN_OPTIONS.map((opt) => {
                    const isSelected = trailTerrain === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTrailTerrain(isSelected ? undefined : opt.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-all ${
                          isSelected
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

              {/* Dificuldade técnica */}
              <div>
                <label className="block text-xs font-bold text-[#142620] mb-1.5">
                  Dificuldade técnica
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {TRAIL_DIFFICULTY_OPTIONS.map((opt) => {
                    const isSelected = trailDifficulty === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTrailDifficulty(isSelected ? undefined : opt.id)}
                        className={`rounded-lg border py-1.5 text-xs font-bold transition-all ${
                          isSelected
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
              <div>
                <label className="block text-xs font-bold text-[#142620] mb-1">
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
              <div>
                <label className="block text-xs font-bold text-[#142620] mb-1">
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

          {/* Escala de Percepção de Esforço (Borg RPE 1-10) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#142620]">
                Percepção Subjetiva de Esforço (Borg RPE)
              </label>
              <span className="text-xs font-black text-[#059669]">{rpeEffort} / 10</span>
            </div>
            <p className="text-xs text-[#556B63] mb-2.5">
              {rpeDescriptions[rpeEffort]?.text}
            </p>
            <div className="grid grid-cols-10 gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                const isSelected = rpeEffort === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRpeEffort(num)}
                    className={`h-9 rounded-lg text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-[#059669] text-white shadow-sm scale-105'
                        : 'bg-[#F6FAF8] border border-[#DCE7E2] text-[#556B63] hover:bg-slate-200 hover:text-[#142620]'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dores ou desconfortos */}
          <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-4">
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#142620] mb-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Sentiu dores ou incômodos anormais?
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { key: 'none', label: 'Nenhuma' },
                { key: 'mild', label: 'Leve' },
                { key: 'moderate', label: 'Moderada' },
                { key: 'severe', label: 'Forte' },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setPainLevel(item.key as any)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all ${
                    painLevel === item.key
                      ? item.key === 'none'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-rose-600 border-rose-600 text-white'
                      : 'bg-white border-[#DCE7E2] text-[#556B63] hover:text-[#142620]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {painLevel !== 'none' && (
              <div className="mt-3">
                <input
                  type="text"
                  value={painLocation}
                  onChange={(e) => setPainLocation(e.target.value)}
                  placeholder="Onde sentiu a dor? (Ex: Joelho direito, canela, tendão...)"
                  className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs text-[#142620] placeholder-slate-400 focus:outline-none focus:border-rose-500"
                  required
                />
              </div>
            )}
          </div>

          {/* Comentários ao Treinador */}
          <div>
            <label className="block text-xs font-bold text-[#142620] mb-1">
              Feedback / Como você se sentiu hoje?
            </label>
            <textarea
              rows={3}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Ex: Treino fluiu bem, consegui manter 4:15 nos tiros. O vento estava contra na volta..."
              className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-3 text-xs text-[#142620] placeholder-slate-400 focus:border-[#059669] focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={handleCloseClean}
              className="flex-1 rounded-lg border border-[#DCE7E2] bg-white py-3 text-xs font-bold text-[#556B63] hover:bg-[#F6FAF8] hover:text-[#142620] transition-all"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-[2] flex items-center justify-center gap-2 rounded-lg bg-[#059669] hover:bg-[#047857] py-3 text-xs font-bold text-white shadow-sm active:scale-[0.99] transition-all"
            >
              <CheckCircle2 className="h-4 w-4" />
              Salvar Atividade
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
