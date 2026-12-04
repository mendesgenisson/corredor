'use client';

import React, { useState } from 'react';
import { AthleteProfile, Workout } from '@/types';
import { getAthleteActiveWeek } from '@/lib/weekUtils';
import {
  X,
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Flame,
  Wind,
  ShieldAlert,
  Footprints,
  Watch,
  Send,
  Loader2,
  AlertCircle,
  KeyRound,
} from 'lucide-react';

interface AthleteWeeklyPlanModalProps {
  athlete: AthleteProfile;
  workouts: Workout[];
  onClose: () => void;
  onPrescribeForDate: (athleteId: string, date: string) => void;
  onUpdateAthlete: (updatedAthlete: AthleteProfile) => void;
}

function formatShortBr(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function getWorkoutBadge(type: string) {
  switch (type) {
    case 'intervalado':
      return { label: 'Tiros / Intervalado', cls: 'bg-[#FFF2EC] text-[#FC4C02] border-[#FC4C02]/30' };
    case 'longao':
      return { label: 'Longão', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'tempo_run':
      return { label: 'Tempo Run', cls: 'bg-orange-50 text-orange-700 border-orange-200' };
    case 'rodagem':
      return { label: 'Rodagem Aeróbica', cls: 'bg-sky-50 text-sky-700 border-sky-200' };
    case 'regenerativo':
      return { label: 'Regenerativo', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'forca':
      return { label: 'Fortalecimento', cls: 'bg-purple-50 text-purple-700 border-purple-200' };
    default:
      return { label: 'Descanso', cls: 'bg-slate-100 text-[#6D6D78] border-[#E5E5EA]' };
  }
}

export function AthleteWeeklyPlanModal({
  athlete,
  workouts,
  onClose,
  onPrescribeForDate,
  onUpdateAthlete,
}: AthleteWeeklyPlanModalProps) {
  const [intervalsAthleteId, setIntervalsAthleteId] = useState(
    athlete.intervalsAthleteId || '0'
  );
  const [intervalsApiKey, setIntervalsApiKey] = useState(
    athlete.intervalsApiKey || ''
  );
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const athleteWorkouts = workouts.filter((w) => w.athleteId === athlete.id);
  const weekDays = getAthleteActiveWeek(athleteWorkouts);

  const weekDatesSet = new Set(weekDays.map((d) => d.date));
  const weekWorkouts = athleteWorkouts.filter((w) => weekDatesSet.has(w.scheduledDate));
  const totalPlannedKm =
    Math.round(weekWorkouts.reduce((acc, w) => acc + (w.estimatedDistanceKm || 0), 0) * 10) / 10;

  const strengthCount = weekWorkouts.filter((w) => w.type === 'forca').length;
  const activeMethodLabel =
    athlete.paceZones.method === 'hybrid_auto'
      ? 'Híbrido IA • VDOT'
      : athlete.paceZones.method === 'norwegian_singles'
      ? 'Norueguês Sub-Limiar'
      : athlete.paceZones.method === 'pyramidal_to_polarized'
      ? athlete.paceZones.phase === 'polarized_peak'
        ? '80/20 Polarizado'
        : '80/20 Piramidal'
      : athlete.paceZones.method === 'jack_daniels_vdot'
      ? 'Jack Daniels VDOT'
      : null;
  const cycleWeekLabel = athlete.paceZones.cycleWeek
    ? athlete.paceZones.cycleWeek === 4
      ? 'Ciclo 3:1 • S4 Deload'
      : `Ciclo 3:1 • S${athlete.paceZones.cycleWeek}`
    : null;

  const weekRangeLabel =
    weekDays.length === 7
      ? `${formatShortBr(weekDays[0].date)} a ${formatShortBr(weekDays[6].date)}`
      : '';

  const exportWeekToGarmin = async (idToUse: string, keyToUse: string, shouldSaveCreds: boolean) => {
    setExportError(null);
    setExportSuccess(null);

    if (!keyToUse.trim()) {
      setShowKeyForm(true);
      return;
    }

    if (weekWorkouts.length === 0) {
      setExportError('Não há treinos nesta semana para enviar ao Garmin.');
      return;
    }

    setIsExporting(true);
    try {
      const response = await fetch('/api/intervals/workouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          athleteId: idToUse.trim() || '0',
          apiKey: keyToUse.trim(),
          workouts: weekWorkouts,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setExportError(data.error || 'Erro ao enviar treinos para o Intervals.icu.');
        setIsExporting(false);
        return;
      }

      if (shouldSaveCreds) {
        onUpdateAthlete({
          ...athlete,
          intervalsAthleteId: idToUse.trim() || '0',
          intervalsApiKey: keyToUse.trim(),
        });
      }

      setShowKeyForm(false);
      setExportSuccess(
        data.message ||
          `${data.exportedCount} treinos enviados ao Intervals.icu para sincronização com o relógio Garmin.`
      );
    } catch {
      setExportError('Não foi possível conectar ao servidor para enviar os treinos.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 backdrop-blur-xs">
      <div className="w-full max-w-3xl rounded-xl border border-[#E5E5EA] bg-white shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#E5E5EA] bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={athlete.avatarUrl}
              alt={athlete.name}
              className="h-12 w-12 rounded-full object-cover ring-2 ring-[#FC4C02]/30 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-black text-[#242428] truncate">{athlete.name}</h3>
                {athlete.athleteLevel && (
                  <span className="rounded-full bg-[#FC4C02]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#FC4C02]">
                    {athlete.athleteLevel}
                  </span>
                )}
                <span className="rounded bg-[#F7F7FA] border border-[#E5E5EA] px-2 py-0.5 text-[10px] font-bold text-[#242428] tabular-nums">
                  VDOT {athlete.paceZones.vdot}
                </span>
                {activeMethodLabel && (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    {activeMethodLabel}
                  </span>
                )}
                {cycleWeekLabel && (
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                    {cycleWeekLabel}
                  </span>
                )}
                {strengthCount > 0 && (
                  <span className="rounded-full bg-purple-50 border border-purple-200 px-2 py-0.5 text-[10px] font-bold text-purple-700">
                    {strengthCount}x Força/Plio
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6D6D78] mt-0.5">
                <span className="inline-flex items-center gap-1 font-semibold text-[#242428]">
                  <Calendar className="h-3.5 w-3.5 text-[#FC4C02]" />
                  Treino da Semana ({weekRangeLabel})
                </span>
                <span>•</span>
                <span>
                  <strong className="text-[#FC4C02] tabular-nums">{weekWorkouts.length}</strong> treinos
                </span>
                <span>•</span>
                <span>
                  Volume planejado: <strong className="text-[#242428] tabular-nums">{totalPlannedKm} km</strong>
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6D6D78] hover:bg-[#F7F7FA] hover:text-[#242428] transition-colors shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Barra de Sincronização com Garmin (via Intervals.icu) */}
        <div className="px-6 py-3 border-b border-[#E5E5EA] bg-[#FFF2EC]/40 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-[#242428]">
              <Watch className="h-4 w-4 text-[#FC4C02] shrink-0" />
              <span>
                <strong>Sincronizar com Relógio Garmin</strong>{' '}
                <span className="text-[#6D6D78]">(via Intervals.icu)</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowKeyForm((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5EA] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#6D6D78] hover:text-[#242428] transition-colors"
              >
                <KeyRound className="h-3 w-3 text-[#FC4C02]" />
                {athlete.intervalsApiKey ? 'Configurar chave' : 'Inserir chave'}
              </button>

              <button
                type="button"
                disabled={isExporting || weekWorkouts.length === 0}
                onClick={() => {
                  const key = athlete.intervalsApiKey || intervalsApiKey;
                  const id = athlete.intervalsAthleteId || intervalsAthleteId || '0';
                  if (!key.trim()) {
                    setShowKeyForm(true);
                    return;
                  }
                  void exportWeekToGarmin(id, key, false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FC4C02] hover:bg-[#E34402] disabled:opacity-50 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs active:scale-95 transition-all"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Enviando ao Garmin...
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    Enviar Semana para Garmin (Intervals.icu)
                  </>
                )}
              </button>
            </div>
          </div>

          {showKeyForm && (
            <div className="rounded-lg border border-[#E5E5EA] bg-white p-3 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#6D6D78] mb-1">
                    Athlete ID
                  </label>
                  <input
                    type="text"
                    value={intervalsAthleteId}
                    onChange={(e) => setIntervalsAthleteId(e.target.value)}
                    placeholder="0 ou i12345"
                    className="w-full rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] px-2.5 py-1.5 text-xs text-[#242428] focus:border-[#FC4C02] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-[#6D6D78] mb-1">
                    API Key (Intervals.icu)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={intervalsApiKey}
                      onChange={(e) => setIntervalsApiKey(e.target.value)}
                      placeholder="Cole a API Key de Settings → Developer Settings"
                      className="flex-1 rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] px-2.5 py-1.5 text-xs text-[#242428] focus:border-[#FC4C02] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isExporting || !intervalsApiKey.trim()}
                      onClick={() =>
                        void exportWeekToGarmin(intervalsAthleteId, intervalsApiKey, true)
                      }
                      className="shrink-0 rounded-lg bg-[#FC4C02] hover:bg-[#E34402] disabled:opacity-50 px-3 py-1.5 text-xs font-bold text-white transition-colors"
                    >
                      Salvar e Enviar
                    </button>
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-[#6D6D78]">
                No Intervals.icu (gratuito), conecte o Garmin Connect em <strong>Settings → Connections</strong> e copie sua API Key em <strong>Developer Settings</strong>.
              </p>
            </div>
          )}

          {exportSuccess && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{exportSuccess}</span>
            </div>
          )}

          {exportError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{exportError}</span>
            </div>
          )}
        </div>

        {/* Lista dos 7 dias */}
        <div className="p-5 overflow-y-auto bg-[#F7F7FA] space-y-3">
          {weekDays.map((day) => {
            const workout = weekWorkouts.find((w) => w.scheduledDate === day.date);

            if (!workout) {
              return (
                <div
                  key={day.date}
                  className="rounded-xl border border-dashed border-[#E5E5EA] bg-white/80 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-16 shrink-0">
                      <span className="text-xs font-extrabold text-[#242428] block">{day.label}</span>
                      <span className="text-[11px] font-mono text-[#6D6D78]">{formatShortBr(day.date)}</span>
                    </div>
                    <span className="text-xs font-medium text-[#6D6D78]">Dia livre / Descanso</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPrescribeForDate(athlete.id, day.date)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] hover:border-[#FC4C02] hover:text-[#FC4C02] px-2.5 py-1.5 text-[11px] font-bold text-[#242428] transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Prescrever
                  </button>
                </div>
              );
            }

            const badge = getWorkoutBadge(workout.type);
            const isDone = workout.status === 'completed';

            return (
              <div
                key={day.date}
                className="rounded-xl border border-[#E5E5EA] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <div className="w-16 shrink-0 rounded-lg bg-[#FFF2EC] border border-[#FC4C02]/20 py-1.5 text-center">
                      <span className="text-[10px] font-bold uppercase text-[#FC4C02] block">
                        {day.label}
                      </span>
                      <span className="text-xs font-black text-[#242428] font-mono">
                        {formatShortBr(day.date)}
                      </span>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {workout.estimatedDistanceKm > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#242428]">
                            <Footprints className="h-3 w-3 text-[#FC4C02]" />
                            ~{workout.estimatedDistanceKm} km
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-extrabold text-[#242428] mt-1">{workout.title}</h4>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold self-start sm:self-center shrink-0 ${
                      isDone
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {isDone ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Concluído
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5" />
                        Pendente
                      </>
                    )}
                  </span>
                </div>

                {/* 3 Blocos */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg bg-[#F7F7FA] border border-[#E5E5EA] p-2.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-amber-700 mb-1">
                      <Wind className="h-3 w-3" />
                      Aquecimento
                    </span>
                    <p className="text-[11px] text-[#242428] leading-snug">{workout.blocks.warmup}</p>
                  </div>

                  <div className="rounded-lg bg-[#FFF2EC]/50 border border-[#FC4C02]/20 p-2.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[#FC4C02] mb-1">
                      <Flame className="h-3 w-3" />
                      Principal
                    </span>
                    <p className="text-[11px] text-[#242428] font-medium leading-snug">
                      {workout.blocks.main}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#F7F7FA] border border-[#E5E5EA] p-2.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-700 mb-1">
                      <ShieldAlert className="h-3 w-3" />
                      Desaquecimento
                    </span>
                    <p className="text-[11px] text-[#242428] leading-snug">{workout.blocks.cooldown}</p>
                  </div>
                </div>

                {workout.coachNotes && (
                  <p className="text-[11px] text-[#6D6D78] bg-[#F7F7FA] rounded-lg px-3 py-2 border border-[#E5E5EA]">
                    <strong className="text-[#242428]">Observação:</strong> {workout.coachNotes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
