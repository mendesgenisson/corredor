'use client';

import React, { useMemo, useState } from 'react';
import { AthleteJourneyConfig, AthleteProfile, Workout } from '@/types';
import {
  DEFAULT_JOURNEY_ROUTE_ID,
  DEFAULT_JOURNEY_START_DATE,
  getMiddleEarthAvatarById,
} from '@/lib/journeyData';
import { formatIsoDateLocal, getWeekDaysWithOffset } from '@/lib/weekUtils';
import { EditProfileModal } from './EditProfileModal';
import {
  Activity,
  BarChart3,
  Check,
  Clock,
  Compass,
  Flame,
  Footprints,
  Pencil,
  Share2,
  Trophy,
  X,
} from 'lucide-react';

interface ProfileProgressViewProps {
  athlete: AthleteProfile;
  workouts: Workout[];
  onUpdateJourney?: (config: AthleteJourneyConfig) => void;
  onUpdateAthlete?: (updatedAthlete: AthleteProfile) => void;
  onOpenThirdPerson?: (workout: Workout) => void;
}

interface WeekBucket {
  index: number;
  startIso: string;
  endIso: string;
  rangeLabel: string;
  monthShort: string;
  distanceKm: number;
  durationMin: number;
  count: number;
}

const MONTH_NAMES_PT = [
  'jan.',
  'fev.',
  'mar.',
  'abr.',
  'mai.',
  'jun.',
  'jul.',
  'ago.',
  'set.',
  'out.',
  'nov.',
  'dez.',
];

const DEFAULT_BIO =
  'O sofrimento é uma pedra de afiar para uma mente forte. — J.R.R. Tolkien';

function formatDurationHuman(totalMinutes: number): string {
  const mins = Math.round(totalMinutes);
  if (mins <= 0) return '0min';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}min`;
  return m === 0 ? `${h}h 0min` : `${h}h ${m}min`;
}

function formatWeekRangePt(startIso: string, endIso: string): string {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const sMonth = MONTH_NAMES_PT[(sm || 1) - 1] || '';
  const eMonth = MONTH_NAMES_PT[(em || 1) - 1] || '';
  if (sm === em && sy === ey) {
    return `${sd} – ${ed} de ${eMonth} de ${ey}`;
  }
  return `${sd} de ${sMonth} – ${ed} de ${eMonth} de ${ey}`;
}

export function ProfileProgressView({
  athlete,
  workouts,
  onUpdateJourney,
  onUpdateAthlete,
  onOpenThirdPerson,
}: ProfileProgressViewProps) {
  const [subTab, setSubTab] = useState<'progress' | 'activities' | 'zones'>('progress');
  const [metric, setMetric] = useState<'distance' | 'duration'>('distance');
  const [selectedWeekIdx, setSelectedWeekIdx] = useState<number>(11); // última semana (atual)
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [draftBio, setDraftBio] = useState(athlete.paceZones.journey?.bio ?? DEFAULT_BIO);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const currentBio = athlete.paceZones.journey?.bio?.trim() || DEFAULT_BIO;
  const activeAvatar = getMiddleEarthAvatarById(athlete.paceZones.journey?.avatarId);

  const myCompletedWorkouts = useMemo(
    () =>
      workouts
        .filter((w) => w.athleteId === athlete.id && w.status === 'completed')
        .sort((a, b) => {
          const aTime = a.log?.completedAt || `${a.scheduledDate}T00:00:00Z`;
          const bTime = b.log?.completedAt || `${b.scheduledDate}T00:00:00Z`;
          return bTime.localeCompare(aTime);
        }),
    [workouts, athlete.id]
  );

  // Últimas 12 semanas (índice 0 = 11 semanas atrás ... índice 11 = semana atual)
  const last12Weeks = useMemo<WeekBucket[]>(() => {
    const buckets: WeekBucket[] = [];
    for (let i = 0; i < 12; i += 1) {
      const offset = i - 11;
      const days = getWeekDaysWithOffset(offset);
      const startIso = days[0].date;
      const endIso = days[6].date;
      const dateSet = new Set(days.map((d) => d.date));

      let dist = 0;
      let dur = 0;
      let count = 0;
      for (const w of myCompletedWorkouts) {
        if (dateSet.has(w.scheduledDate)) {
          dist += w.log?.distanceKm ?? w.estimatedDistanceKm ?? 0;
          dur += w.log?.durationMinutes ?? 0;
          count += 1;
        }
      }

      const monthIdx = Number(endIso.split('-')[1]) - 1;
      buckets.push({
        index: i,
        startIso,
        endIso,
        rangeLabel: formatWeekRangePt(startIso, endIso),
        monthShort: (MONTH_NAMES_PT[monthIdx] || '').replace('.', '').toUpperCase(),
        distanceKm: Number(dist.toFixed(2)),
        durationMin: Math.round(dur),
        count,
      });
    }
    return buckets;
  }, [myCompletedWorkouts]);

  // Sequência de semanas consecutivas treinando (atual e recorde)
  const { currentStreakWeeks, bestStreakWeeks } = useMemo(() => {
    // Avalia as últimas 52 semanas
    const activeFlags: boolean[] = [];
    for (let offset = -51; offset <= 0; offset += 1) {
      const days = getWeekDaysWithOffset(offset);
      const set = new Set(days.map((d) => d.date));
      const hasRun = myCompletedWorkouts.some((w) => set.has(w.scheduledDate));
      activeFlags.push(hasRun);
    }

    let best = 0;
    let running = 0;
    for (const active of activeFlags) {
      if (active) {
        running += 1;
        if (running > best) best = running;
      } else {
        running = 0;
      }
    }

    // Sequência atual: se a semana atual ainda não tem treino, permite contar a partir da semana passada
    let current = 0;
    let idx = activeFlags.length - 1;
    if (!activeFlags[idx] && idx > 0 && activeFlags[idx - 1]) {
      idx -= 1;
    }
    while (idx >= 0 && activeFlags[idx]) {
      current += 1;
      idx -= 1;
    }

    return { currentStreakWeeks: current, bestStreakWeeks: best };
  }, [myCompletedWorkouts]);

  // Calendário de bolinhas do mês atual (igual ao card Sequência do Strava)
  const monthCalendar = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayIso = formatIsoDateLocal(now);
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0=Dom..6=Sab
    const mondayLeadingBlanks = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const completedDates = new Set(myCompletedWorkouts.map((w) => w.scheduledDate));
    const cells: Array<{
      key: string;
      dayNum: number | null;
      isToday: boolean;
      hasWorkout: boolean;
    }> = [];

    for (let b = 0; b < mondayLeadingBlanks; b += 1) {
      cells.push({ key: `blank-${b}`, dayNum: null, isToday: false, hasWorkout: false });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        key: iso,
        dayNum: d,
        isToday: iso === todayIso,
        hasWorkout: completedDates.has(iso),
      });
    }
    return {
      monthLabel: MONTH_NAMES_PT[month] || '',
      cells,
    };
  }, [myCompletedWorkouts]);

  // Totais gerais do atleta
  const totals = useMemo(() => {
    const km = myCompletedWorkouts.reduce(
      (acc, w) => acc + (w.log?.distanceKm ?? w.estimatedDistanceKm ?? 0),
      0
    );
    const mins = myCompletedWorkouts.reduce((acc, w) => acc + (w.log?.durationMinutes ?? 0), 0);
    return {
      km: Number(km.toFixed(1)),
      mins: Math.round(mins),
      count: myCompletedWorkouts.length,
    };
  }, [myCompletedWorkouts]);

  const selectedWeek = last12Weeks[selectedWeekIdx] || last12Weeks[11];

  // Geometria do gráfico SVG (12 semanas)
  const chartValues = last12Weeks.map((w) =>
    metric === 'distance' ? w.distanceKm : w.durationMin
  );
  const rawMax = Math.max(...chartValues, 0);
  const yMax =
    metric === 'distance'
      ? Math.max(10, Math.ceil(rawMax / 5) * 5)
      : Math.max(60, Math.ceil(rawMax / 30) * 30);

  const chartW = 320;
  const chartH = 148;
  const padL = 10;
  const padR = 54;
  const padT = 14;
  const padB = 24;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const chartPoints = last12Weeks.map((w, idx) => {
    const val = metric === 'distance' ? w.distanceKm : w.durationMin;
    const x = padL + (idx / 11) * plotW;
    const y = padT + plotH - (yMax > 0 ? (val / yMax) * plotH : 0);
    return { x, y, val, week: w };
  });

  const linePath = chartPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    chartPoints.length > 0
      ? `${linePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  // Etiquetas de mês únicas no eixo X
  const monthMarkers = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ label: string; x: number }> = [];
    chartPoints.forEach((pt, idx) => {
      if (!seen.has(pt.week.monthShort) && (idx === 0 || idx >= 2)) {
        seen.add(pt.week.monthShort);
        out.push({ label: pt.week.monthShort, x: pt.x });
      }
    });
    return out;
  }, [chartPoints]);

  const handleSaveBio = () => {
    if (onUpdateJourney) {
      const existing = athlete.paceZones.journey;
      onUpdateJourney({
        routeId: existing?.routeId || DEFAULT_JOURNEY_ROUTE_ID,
        startedAt: existing?.startedAt || DEFAULT_JOURNEY_START_DATE,
        avatarId: existing?.avatarId,
        avatarName: existing?.avatarName,
        groupCode: existing?.groupCode,
        groupName: existing?.groupName,
        groupRole: existing?.groupRole,
        bio: draftBio.trim() || undefined,
      });
    }
    setIsEditingBio(false);
  };

  const handleShareProfile = async () => {
    const shareText = `Confira meu perfil de corrida no PassoLargo! 🏃‍♂️🌿\n${athlete.name} • ${totals.count} atividades • ${totals.km} km acumulados • Sequência: ${currentStreakWeeks} sem.\nhttps://corredor-three.vercel.app`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${athlete.name} • PassoLargo`,
          text: shareText,
          url: 'https://corredor-three.vercel.app',
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareText);
        setShareFeedback('Resumo do perfil copiado!');
        setTimeout(() => setShareFeedback(null), 2500);
      } catch {
        // ignora
      }
    }
  };

  const formatDateBr = (iso: string) => {
    const p = iso.slice(0, 10).split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho do Perfil estilo Strava "Você" */}
      <div className="rounded-xl border border-[#DCE7E2] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3.5">
        <div className="flex items-center gap-3.5">
          <div className="relative shrink-0">
            <img
              src={athlete.avatarUrl}
              alt={athlete.name}
              className="h-16 w-16 rounded-full object-cover ring-2 ring-[#059669]/35"
            />
            {activeAvatar && (
              <div
                className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-[#FBF6E8] border-2 border-white shadow-sm flex items-center justify-center overflow-hidden"
                title={`Personagem: ${activeAvatar.label}`}
              >
                <img
                  src={`${activeAvatar.imageUrl}?v=3`}
                  alt={activeAvatar.label}
                  className="h-6 w-6 object-contain"
                />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-black text-[#142620] truncate leading-tight">
              {athlete.name}
            </h2>
            <p className="text-xs font-semibold text-[#556B63] mt-0.5">
              {totals.count} {totals.count === 1 ? 'atividade' : 'atividades'} •{' '}
              <span className="text-[#059669] font-bold">{totals.km} km</span>
            </p>
            {athlete.paceZones.journey?.groupName && (
              <span className="inline-block mt-1 rounded-full bg-[#ECFDF5] border border-[#059669]/25 px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                Grupo: {athlete.paceZones.journey.groupName}
              </span>
            )}
          </div>
        </div>

        {/* Bio / Frase inspiradora editável */}
        {isEditingBio ? (
          <div className="space-y-2 rounded-lg border border-[#059669]/35 bg-[#F6FAF8] p-2.5">
            <textarea
              value={draftBio}
              onChange={(e) => setDraftBio(e.target.value)}
              rows={2}
              maxLength={140}
              placeholder="Escreva sua frase ou objetivo..."
              className="w-full rounded-md border border-[#DCE7E2] bg-white px-2.5 py-1.5 text-xs text-[#142620] focus:border-[#059669] focus:outline-none resize-none"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDraftBio(currentBio);
                  setIsEditingBio(false);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-[#DCE7E2] bg-white px-2.5 py-1 text-[11px] font-bold text-[#556B63]"
              >
                <X className="h-3 w-3" />
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveBio}
                className="inline-flex items-center gap-1 rounded-md bg-[#059669] hover:bg-[#047857] px-3 py-1 text-[11px] font-extrabold text-white"
              >
                <Check className="h-3 w-3" />
                Salvar Bio
              </button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#374B44] leading-relaxed italic">
            &ldquo;{currentBio}&rdquo;
          </p>
        )}

        {/* Botões Editar perfil / Compartilhar perfil */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              if (onUpdateAthlete) {
                setIsEditProfileOpen(true);
              } else {
                setDraftBio(currentBio);
                setIsEditingBio(true);
              }
            }}
            className="flex items-center justify-center gap-1.5 rounded-full border border-[#DCE7E2] bg-[#F6FAF8] hover:border-[#059669]/40 hover:text-[#059669] py-2 px-3 text-xs font-bold text-[#142620] transition-colors"
          >
            <Pencil className="h-3.5 w-3.5" />
            Editar perfil
          </button>
          <button
            type="button"
            onClick={() => void handleShareProfile()}
            className="flex items-center justify-center gap-1.5 rounded-full border border-[#DCE7E2] bg-[#F6FAF8] hover:border-[#059669]/40 hover:text-[#059669] py-2 px-3 text-xs font-bold text-[#142620] transition-colors"
          >
            <Share2 className="h-3.5 w-3.5" />
            Compartilhar perfil
          </button>
        </div>

        {shareFeedback && (
          <p className="text-center text-[11px] font-semibold text-[#059669]">{shareFeedback}</p>
        )}

        {/* Sub-abas: Progresso | Atividades | Zonas VDOT */}
        <div className="grid grid-cols-3 border-t border-[#DCE7E2] pt-2 -mx-4 px-2">
          <button
            type="button"
            onClick={() => setSubTab('progress')}
            className={`flex flex-col items-center gap-1 py-1.5 text-[11px] font-extrabold border-b-2 transition-colors ${
              subTab === 'progress'
                ? 'border-[#059669] text-[#059669]'
                : 'border-transparent text-[#556B63] hover:text-[#142620]'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Progresso
          </button>
          <button
            type="button"
            onClick={() => setSubTab('activities')}
            className={`flex flex-col items-center gap-1 py-1.5 text-[11px] font-extrabold border-b-2 transition-colors ${
              subTab === 'activities'
                ? 'border-[#059669] text-[#059669]'
                : 'border-transparent text-[#556B63] hover:text-[#142620]'
            }`}
          >
            <Activity className="h-4 w-4" />
            Atividades
          </button>
          <button
            type="button"
            onClick={() => setSubTab('zones')}
            className={`flex flex-col items-center gap-1 py-1.5 text-[11px] font-extrabold border-b-2 transition-colors ${
              subTab === 'zones'
                ? 'border-[#059669] text-[#059669]'
                : 'border-transparent text-[#556B63] hover:text-[#142620]'
            }`}
          >
            <Flame className="h-4 w-4" />
            Zonas VDOT
          </button>
        </div>
      </div>

      {subTab === 'progress' ? (
        <div className="space-y-4">
          <div className="space-y-4 lg:grid lg:grid-cols-12 lg:gap-4 lg:items-start lg:space-y-0">
          {/* Card 1: Gráfico Interativo das Últimas 12 Semanas */}
          <div className="lg:col-span-7 rounded-xl border border-[#DCE7E2] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#142620] leading-snug">
                  {selectedWeek?.rangeLabel}
                </p>
                <p className="text-[11px] text-[#556B63] mt-0.5">
                  {metric === 'distance' ? 'Distância' : 'Tempo'} • Últimas 12 semanas
                </p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black text-[#059669] tabular-nums">
                    {metric === 'distance'
                      ? `${selectedWeek.distanceKm.toFixed(1)} km`
                      : formatDurationHuman(selectedWeek.durationMin)}
                  </span>
                  <span className="text-[11px] font-semibold text-[#556B63]">
                    ({selectedWeek.count} {selectedWeek.count === 1 ? 'corrida' : 'corridas'})
                  </span>
                </div>
              </div>

              {/* Seletor Distância / Tempo */}
              <div className="inline-flex rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setMetric('distance')}
                  className={`rounded-md px-2 py-1 text-[10px] font-extrabold transition-colors ${
                    metric === 'distance'
                      ? 'bg-[#059669] text-white'
                      : 'text-[#556B63] hover:text-[#142620]'
                  }`}
                >
                  km
                </button>
                <button
                  type="button"
                  onClick={() => setMetric('duration')}
                  className={`rounded-md px-2 py-1 text-[10px] font-extrabold transition-colors ${
                    metric === 'duration'
                      ? 'bg-[#059669] text-white'
                      : 'text-[#556B63] hover:text-[#142620]'
                  }`}
                >
                  Tempo
                </button>
              </div>
            </div>

            {/* Gráfico SVG Interativo (toque em qualquer semana) */}
            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-auto block select-none"
                role="img"
                aria-label="Gráfico das últimas 12 semanas"
              >
                <defs>
                  <linearGradient id="progressAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#059669" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#059669" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Linhas horizontais de referência (0%, 50%, 100%) */}
                {[0, 0.5, 1].map((frac) => {
                  const y = padT + plotH - frac * plotH;
                  const val = yMax * frac;
                  const label =
                    metric === 'distance'
                      ? `${val.toFixed(0)} km`
                      : formatDurationHuman(val);
                  return (
                    <g key={frac}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={padL + plotW}
                        y2={y}
                        stroke="#DCE7E2"
                        strokeWidth="1"
                        strokeDasharray={frac === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={padL + plotW + 6}
                        y={y + 3}
                        fontSize="8.5"
                        fontWeight="700"
                        fill="#556B63"
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}

                {/* Área preenchida em esmeralda */}
                {areaPath && <path d={areaPath} fill="url(#progressAreaGrad)" />}

                {/* Linha principal */}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#059669"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Linha vertical da semana selecionada */}
                {chartPoints[selectedWeekIdx] && (
                  <line
                    x1={chartPoints[selectedWeekIdx].x}
                    y1={padT}
                    x2={chartPoints[selectedWeekIdx].x}
                    y2={padT + plotH}
                    stroke="#064E3B"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                )}

                {/* Pontos clicáveis de cada semana */}
                {chartPoints.map((pt, idx) => {
                  const isSel = idx === selectedWeekIdx;
                  return (
                    <g
                      key={pt.week.startIso}
                      onClick={() => setSelectedWeekIdx(idx)}
                      className="cursor-pointer"
                    >
                      {/* Área de toque invisível vertical inteira */}
                      <rect
                        x={pt.x - plotW / 24}
                        y={padT}
                        width={plotW / 12}
                        height={plotH + 14}
                        fill="transparent"
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel ? 5.5 : 3.2}
                        fill={isSel ? '#064E3B' : '#FFFFFF'}
                        stroke="#059669"
                        strokeWidth={isSel ? 2.5 : 2}
                      />
                    </g>
                  );
                })}

                {/* Rótulos de mês no eixo X */}
                {monthMarkers.map((m) => (
                  <text
                    key={`${m.label}-${m.x}`}
                    x={m.x}
                    y={chartH - 5}
                    fontSize="9"
                    fontWeight="800"
                    fill="#556B63"
                  >
                    {m.label}
                  </text>
                ))}
              </svg>
            </div>

            <p className="text-center text-[10px] text-[#556B63]">
              Toque em qualquer ponto do gráfico para inspecionar a semana.
            </p>
          </div>

          {/* Card 2: Sequência (Streak de Semanas + Calendário de Bolinhas do Mês) */}
          <div className="lg:col-span-5 rounded-xl border border-[#DCE7E2] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#142620]">Sequência</h3>
              <span className="text-[11px] font-bold text-[#059669] capitalize">
                Este mês ({monthCalendar.monthLabel})
              </span>
            </div>

            <div className="flex items-center justify-between gap-4">
              {/* Lado Esquerdo: Chama + Semanas Consecutivas */}
              <div className="flex flex-col items-center justify-center min-w-[104px] py-1">
                <div className="relative flex h-16 w-16 items-center justify-center">
                  <Flame
                    className={`h-14 w-14 ${
                      currentStreakWeeks > 0
                        ? 'text-[#059669] fill-[#10B981]/25'
                        : 'text-slate-300 fill-slate-100'
                    }`}
                  />
                  <span
                    className={`absolute top-6 text-lg font-black tabular-nums ${
                      currentStreakWeeks > 0 ? 'text-[#064E3B]' : 'text-[#556B63]'
                    }`}
                  >
                    {currentStreakWeeks}
                  </span>
                </div>
                <span className="text-xs font-extrabold text-[#142620] mt-0.5">
                  {currentStreakWeeks === 1 ? 'Semana' : 'Semanas'}
                </span>
                <span className="text-[10px] font-semibold text-[#556B63]">
                  Recorde: {bestStreakWeeks} sem.
                </span>
              </div>

              {/* Lado Direito: Mini Calendário de Bolinhas do Mês Atual */}
              <div className="flex-1 max-w-[200px]">
                <div className="grid grid-cols-7 gap-1.5 text-center mb-1.5">
                  {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, idx) => (
                    <span
                      key={idx}
                      className="text-[9px] font-extrabold text-[#556B63]"
                    >
                      {d}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5 place-items-center">
                  {monthCalendar.cells.map((cell) =>
                    cell.dayNum === null ? (
                      <span key={cell.key} className="h-3.5 w-3.5" />
                    ) : (
                      <span
                        key={cell.key}
                        title={`Dia ${cell.dayNum}${cell.hasWorkout ? ' • Treino concluído!' : ''}`}
                        className={`h-3.5 w-3.5 rounded-full transition-all ${
                          cell.hasWorkout
                            ? 'bg-[#059669] shadow-xs'
                            : 'bg-[#DCE7E2]/70'
                        } ${
                          cell.isToday
                            ? 'ring-2 ring-[#064E3B] ring-offset-1'
                            : ''
                        }`}
                      />
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
          </div>

          {/* Card 3: Resumo Acumulado */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-[#DCE7E2] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#556B63] flex items-center gap-1">
                <Footprints className="h-3.5 w-3.5 text-[#059669]" />
                Distância Total
              </span>
              <p className="text-xl font-black text-[#142620] mt-1 tabular-nums">
                {totals.km} <span className="text-xs font-bold text-[#556B63]">km</span>
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE7E2] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#556B63] flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#059669]" />
                Tempo Total
              </span>
              <p className="text-xl font-black text-[#142620] mt-1 tabular-nums">
                {formatDurationHuman(totals.mins)}
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE7E2] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#556B63] flex items-center gap-1">
                <Trophy className="h-3.5 w-3.5 text-[#059669]" />
                VDOT Base
              </span>
              <p className="text-xl font-black text-[#059669] mt-1 tabular-nums">
                {athlete.paceZones.vdot}
              </p>
            </div>
            <div className="rounded-xl border border-[#DCE7E2] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#556B63] flex items-center gap-1">
                <Activity className="h-3.5 w-3.5 text-[#059669]" />
                Treinos Feitos
              </span>
              <p className="text-xl font-black text-[#142620] mt-1 tabular-nums">
                {totals.count}
              </p>
            </div>
          </div>
        </div>
      ) : subTab === 'activities' ? (
        /* Sub-aba Atividades: histórico individual do atleta */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {myCompletedWorkouts.length === 0 ? (
            <div className="md:col-span-2 rounded-xl border border-[#DCE7E2] bg-white p-6 text-center text-xs text-[#556B63]">
              Você ainda não concluiu nenhuma atividade. Toque em <strong>Correr</strong> no rodapé para começar!
            </div>
          ) : (
            myCompletedWorkouts.map((wk) => {
              const dist = wk.log?.distanceKm ?? wk.estimatedDistanceKm ?? 0;
              const dur = wk.log?.durationMinutes ?? 0;
              const pace = wk.log?.avgPace || '--:-- /km';
              return (
                <div
                  key={wk.id}
                  className="rounded-xl border border-[#DCE7E2] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-[#556B63]">
                      {formatDateBr(wk.scheduledDate)}
                    </p>
                    <p className="text-xs font-extrabold text-[#142620] truncate">
                      {wk.title}
                    </p>
                    <p className="text-[11px] font-bold text-[#059669] tabular-nums mt-0.5">
                      {Number(dist).toFixed(2)} km • {pace} • {dur}m
                    </p>
                  </div>
                  {onOpenThirdPerson && (
                    <button
                      type="button"
                      onClick={() => onOpenThirdPerson(wk)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#064E3B] hover:bg-[#047857] px-2.5 py-1.5 text-[10px] font-extrabold text-white shrink-0 transition-colors"
                    >
                      <Compass className="h-3 w-3 text-emerald-300" />
                      Na Estrada
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Sub-aba Zonas VDOT */
        <div className="rounded-xl border border-[#DCE7E2] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#556B63]">
              Suas Zonas de Ritmo (Jack Daniels)
            </h3>
            <span className="rounded-full bg-[#ECFDF5] border border-[#059669]/25 px-2.5 py-0.5 text-[11px] font-black text-[#059669]">
              VDOT {athlete.paceZones.vdot}
            </span>
          </div>
          <div className="space-y-2 text-xs">
            {[
              { label: 'Z1 • Regenerativo', pace: athlete.paceZones.z1_recovery, cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
              { label: 'Z2 • Base Aeróbica (Easy)', pace: athlete.paceZones.z2_aerobic, cls: 'bg-sky-50 text-sky-800 border-sky-200' },
              { label: 'Z3 • Ritmo Maratona', pace: athlete.paceZones.z3_tempo, cls: 'bg-teal-50 text-teal-800 border-teal-200' },
              ...(athlete.paceZones.sub_threshold
                ? [{ label: 'Sub-Limiar (Norwegian)', pace: athlete.paceZones.sub_threshold, cls: 'bg-amber-50 text-amber-800 border-amber-200' }]
                : []),
              { label: 'Z4 • Limiar (Tempo Run)', pace: athlete.paceZones.z4_threshold, cls: 'bg-orange-50 text-orange-800 border-orange-200' },
              { label: 'Z5 • VO2max / Tiros', pace: athlete.paceZones.z5_interval, cls: 'bg-rose-50 text-rose-800 border-rose-200' },
            ].map((z) => (
              <div
                key={z.label}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 ${z.cls}`}
              >
                <span className="font-bold">{z.label}</span>
                <span className="font-mono font-black">{z.pace}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {isEditProfileOpen && onUpdateAthlete && (
        <EditProfileModal
          athlete={athlete}
          onClose={() => setIsEditProfileOpen(false)}
          onSave={(updated) => {
            onUpdateAthlete(updated);
            setIsEditProfileOpen(false);
            setShareFeedback('Perfil e cadastro atualizados com sucesso!');
            setTimeout(() => setShareFeedback(null), 3000);
          }}
        />
      )}
    </div>
  );
}
