'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AthleteProfile, Workout } from '@/types';
import {
  buildSmoothSvgPath,
  DEFAULT_JOURNEY_START_DATE,
  getActiveBookRouteForTotalKm,
  getBookProgressForTotalKm,
  getJourneyRouteById,
  getLatestUnlockedRouteAchievement,
  getMiddleEarthAvatarById,
  getRoutePolyline,
  getSideScrollingSceneUrl,
  getThirdPersonSceneForAchievement,
  getThirdPersonSceneForLandmark,
  JourneyCheckpoint,
  MIDDLE_EARTH_AVATARS,
  sampleRouteAtKm,
} from '@/lib/journeyData';
import { getActivitySportOption } from '@/lib/garminSync';
import {
  shareActivityCard,
  shareJourneyCard,
  shareSideRunnerCard,
  shareThirdPersonCard,
} from '@/lib/shareCard';
import { BarChart3, Compass, Eye, Flame, Loader2, Share2, Sparkles, X } from 'lucide-react';

type ShareStyleId = 'classic' | 'side_runner' | 'third_person' | 'map';

interface ActivitySharePickerModalProps {
  athlete: AthleteProfile;
  allWorkouts: Workout[];
  activity: Workout;
  dateLabel: string;
  sourceLabel: string;
  onClose: () => void;
}

export function ActivitySharePickerModal({
  athlete,
  allWorkouts,
  activity,
  dateLabel,
  sourceLabel,
  onClose,
}: ActivitySharePickerModalProps) {
  const [generatingStyle, setGeneratingStyle] = useState<ShareStyleId | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const mapSvgRef = useRef<SVGSVGElement | null>(null);
  const historyPushedRef = useRef(false);
  const ignoreNextPopRef = useRef(false);

  const savedRouteId = athlete.paceZones.journey?.routeId;
  const startedAt = athlete.paceZones.journey?.startedAt || DEFAULT_JOURNEY_START_DATE;
  const chosenAvatar =
    getMiddleEarthAvatarById(athlete.paceZones.journey?.avatarId) || MIDDLE_EARTH_AVATARS[0];
  const displayName = athlete.paceZones.journey?.avatarName?.trim() || athlete.name;

  const dist = Number(activity.log?.distanceKm ?? activity.estimatedDistanceKm ?? 0);
  const dur = Number(activity.log?.durationMinutes ?? 0);
  const pace = activity.log?.avgPace || '--:-- /km';
  const sportOpt = getActivitySportOption(activity.log?.activityType);

  const { route, totalKm, pct, currentCp, nextCp, remainingToNext, scene } = useMemo(() => {
    const byId = new Map<string, Workout>();
    allWorkouts
      .filter((w) => w.athleteId === athlete.id && w.status === 'completed' && w.scheduledDate >= startedAt)
      .forEach((w) => byId.set(w.id, w));
    if (activity.athleteId === athlete.id && activity.status === 'completed' && activity.scheduledDate >= startedAt) {
      byId.set(activity.id, activity);
    }

    const sumKm = Array.from(byId.values()).reduce(
      (acc, w) => acc + (w.log?.distanceKm ?? w.estimatedDistanceKm ?? 0),
      0
    );
    const rawTotal = Number(sumKm.toFixed(2));
    const resolvedRoute =
      savedRouteId && savedRouteId !== 'jornada_completa_anel'
        ? getJourneyRouteById(savedRouteId)
        : getActiveBookRouteForTotalKm(rawTotal);

    const bookProg = getBookProgressForTotalKm(resolvedRoute.id, rawTotal);
    const bookKm = bookProg.bookKm;
    const progressPct = Math.min(
      100,
      Math.round(Math.max(0, Math.min(1, bookKm / resolvedRoute.totalKm)) * 100)
    );

    let cur: JourneyCheckpoint = resolvedRoute.checkpoints[0];
    let nxt: JourneyCheckpoint | null = null;
    for (const cp of resolvedRoute.checkpoints) {
      if (bookKm >= cp.km) {
        cur = cp;
      } else if (!nxt) {
        nxt = cp;
      }
    }

    const rem = nxt ? Math.max(0, Number((nxt.km - bookKm).toFixed(1))) : 0;
    const latestAch = getLatestUnlockedRouteAchievement(resolvedRoute, bookKm);
    const resolvedScene = latestAch
      ? getThirdPersonSceneForAchievement(latestAch, (nxt ?? cur).landmark)
      : getThirdPersonSceneForLandmark((nxt ?? cur).landmark);

    return {
      route: resolvedRoute,
      totalKm: bookKm,
      pct: progressPct,
      currentCp: cur,
      nextCp: nxt,
      remainingToNext: rem,
      scene: resolvedScene,
    };
  }, [allWorkouts, athlete.id, startedAt, activity, savedRouteId]);

  const svgPathD = useMemo(() => buildSmoothSvgPath(getRoutePolyline(route)), [route]);
  const runnerSample = useMemo(() => sampleRouteAtKm(route, totalKm), [route, totalKm]);
  const runnerPx = Math.max(28, Math.min(332, runnerSample.point.x));
  const runnerPy = Math.max(36, Math.min(606, runnerSample.point.y - 22));
  const sideSpriteUrl = chosenAvatar.sideImageUrl || `${chosenAvatar.imageUrl}?v=3`;
  const sideSceneUrl = getSideScrollingSceneUrl(scene.imageUrl);

  // Botão Voltar do Android fecha o modal sem sair do app
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (!historyPushedRef.current) {
      window.history.pushState({ pacerunOverlay: 'sharePicker' }, '');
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

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseClean();
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCloseClean = () => {
    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      ignoreNextPopRef.current = true;
      window.history.back();
    }
    onClose();
  };

  const handleSelectStyle = async (style: ShareStyleId) => {
    if (generatingStyle) return;
    setGeneratingStyle(style);
    setStatusMsg(null);
    try {
      let res: 'shared' | 'downloaded';
      if (style === 'classic') {
        res = await shareActivityCard({
          athleteName: athlete.name,
          title: activity.title,
          dateLabel,
          distanceKm: dist,
          durationMinutes: dur,
          avgPace: pace,
          rpe: activity.log?.rpeEffort,
          sourceLabel,
        });
      } else if (style === 'side_runner') {
        res = await shareSideRunnerCard({
          sceneImageUrl: sideSceneUrl,
          sideAvatarUrl: sideSpriteUrl,
          routeName: route.name,
          athleteName: displayName,
          guildName: athlete.paceZones.journey?.groupName,
          runTitle: activity.title,
          dateLabel,
          sportLabel: sportOpt?.label,
          runDistanceKm: dist,
          durationMinutes: dur,
          runPace: pace,
          elevationGainM: activity.log?.elevationGainM,
          avgHeartRate: activity.log?.avgHeartRate,
          rpe: activity.log?.rpeEffort,
          totalJourneyKm: totalKm,
          routeTotalKm: route.totalKm,
          pct,
        });
      } else if (style === 'third_person') {
        res = await shareThirdPersonCard({
          sceneImageUrl: scene.imageUrl,
          backAvatarUrl: chosenAvatar.backImageUrl,
          routeName: route.name,
          athleteName: displayName,
          guildName: athlete.paceZones.journey?.groupName,
          runTitle: activity.title,
          runDistanceKm: dist,
          runPace: pace,
          totalJourneyKm: totalKm,
          routeTotalKm: route.totalKm,
          pct,
          currentCheckpointTitle: currentCp.title,
          nextCheckpointTitle: nextCp?.title,
          remainingToNextKm: remainingToNext,
        });
      } else {
        res = await shareJourneyCard({
          routeName: route.name,
          eraTag: route.eraTag,
          athleteName: displayName,
          completedKm: totalKm,
          totalKm: route.totalKm,
          pct,
          currentCheckpointTitle: currentCp.title,
          nextCheckpointTitle: nextCp?.title,
          remainingToNextKm: remainingToNext,
          svgElement: mapSvgRef.current,
        });
      }

      if (res === 'downloaded') {
        setStatusMsg('Imagem salva! Pronta para postar nos Stories, Instagram, X ou WhatsApp.');
        setTimeout(() => setStatusMsg(null), 3500);
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setStatusMsg('Não foi possível gerar a imagem agora.');
        setTimeout(() => setStatusMsg(null), 3000);
      }
    } finally {
      setGeneratingStyle(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs sm:p-4"
      onClick={handleCloseClean}
      role="dialog"
      aria-modal="true"
      aria-label="Escolher estilo de compartilhamento"
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#DCE7E2] bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2 bg-[#064E3B] px-4 py-3.5 text-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Share2 className="h-4 w-4 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold truncate">Compartilhar Atividade</h3>
              <p className="text-[11px] text-emerald-200 truncate">
                {activity.title} • {dist.toFixed(2)} km
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseClean}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Grade de 4 estilos de compartilhamento */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <p className="text-xs font-semibold text-[#556B63]">
            Escolha o visual que deseja gerar (formato Stories 9:16):
          </p>

          {statusMsg && (
            <div className="rounded-lg border border-[#059669]/30 bg-[#ECFDF5] px-3 py-2 text-[11px] font-bold text-[#064E3B] text-center">
              {statusMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {/* Opção 1: Clássico (Dados da Corrida) */}
            <button
              type="button"
              disabled={generatingStyle !== null}
              onClick={() => void handleSelectStyle('classic')}
              className="group relative flex flex-col overflow-hidden rounded-xl border-2 border-[#DCE7E2] hover:border-[#059669] bg-white text-left transition-all active:scale-[0.98] disabled:opacity-60"
            >
              <div className="relative h-32 w-full bg-gradient-to-br from-[#064E3B] via-[#047857] to-[#059669] p-3 flex flex-col justify-between text-white">
                <span className="inline-flex items-center gap-1 self-start rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-extrabold uppercase">
                  <BarChart3 className="h-2.5 w-2.5" /> Clássico
                </span>
                <div>
                  <p className="text-lg font-black tabular-nums leading-none">
                    {dist.toFixed(2)} km
                  </p>
                  <p className="text-[10px] font-mono text-emerald-200 mt-1">
                    {pace} • {dur > 0 ? `${dur}m` : '--'}
                  </p>
                </div>
                {generatingStyle === 'classic' && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-white" />
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <p className="text-xs font-extrabold text-[#142620]">Dados da Corrida</p>
                <p className="text-[10px] text-[#556B63] leading-snug mt-0.5">
                  Card limpo só com distância, pace e tempo.
                </p>
              </div>
            </button>

            {/* Opção 2: Personalizado — Personagem de Lado Correndo + Dados Flutuantes */}
            <button
              type="button"
              disabled={generatingStyle !== null}
              onClick={() => void handleSelectStyle('side_runner')}
              className="group relative flex flex-col overflow-hidden rounded-xl border-2 border-amber-400/80 hover:border-[#059669] bg-white text-left transition-all active:scale-[0.98] disabled:opacity-60 shadow-xs"
            >
              <div className="relative h-32 w-full overflow-hidden bg-[#04231C]">
                <img
                  src={sideSceneUrl}
                  alt="Cenário corrida lateral"
                  className="absolute inset-0 h-full w-full object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#021812]/90 via-[#021812]/30 to-[#021812]/65" />
                {/* Mini dados flutuantes no preview */}
                <span className="absolute top-2 left-2 rounded-md border border-emerald-300/60 bg-[#042F2E]/80 px-1.5 py-0.5 text-[9px] font-black text-white backdrop-blur-xs">
                  {dist.toFixed(1)} km
                </span>
                <span className="absolute top-2 right-2 rounded-md border border-amber-300/60 bg-[#042F2E]/80 px-1.5 py-0.5 text-[9px] font-black text-amber-200 backdrop-blur-xs">
                  {pace.replace(' /km', '')}
                </span>
                <img
                  src={sideSpriteUrl}
                  alt="Correndo de lado"
                  className="absolute bottom-1 left-1/2 -translate-x-1/2 h-20 w-20 object-contain drop-shadow-lg"
                />
                <span className="absolute bottom-1.5 left-2 inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[8px] font-black uppercase text-[#142620]">
                  <Sparkles className="h-2.5 w-2.5" /> Novo
                </span>
                {generatingStyle === 'side_runner' && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-white" />
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <p className="text-xs font-extrabold text-[#142620] flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  Correndo de Lado
                </p>
                <p className="text-[10px] text-[#556B63] leading-snug mt-0.5">
                  Personagem detalhado em ação + dados flutuando.
                </p>
              </div>
            </button>

            {/* Opção 3: 3ª Pessoa na Estrada */}
            <button
              type="button"
              disabled={generatingStyle !== null}
              onClick={() => void handleSelectStyle('third_person')}
              className="group relative flex flex-col overflow-hidden rounded-xl border-2 border-[#DCE7E2] hover:border-[#059669] bg-white text-left transition-all active:scale-[0.98] disabled:opacity-60"
            >
              <div className="relative h-32 w-full overflow-hidden bg-[#042F2E]">
                <img
                  src={scene.imageUrl}
                  alt="Estrada 3ª pessoa"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#021812]/80 via-transparent to-[#021812]/40" />
                <img
                  src={chosenAvatar.backImageUrl}
                  alt="3ª pessoa"
                  className="absolute bottom-1 left-1/2 -translate-x-1/2 h-20 w-20 object-contain drop-shadow-lg"
                />
                {generatingStyle === 'third_person' && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-white" />
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <p className="text-xs font-extrabold text-[#142620] flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5 text-[#059669] shrink-0" />
                  3ª Pessoa na Estrada
                </p>
                <p className="text-[10px] text-[#556B63] leading-snug mt-0.5">
                  Personagem de costas encarando a Terra-Média.
                </p>
              </div>
            </button>

            {/* Opção 4: Com o Mapa */}
            <button
              type="button"
              disabled={generatingStyle !== null}
              onClick={() => void handleSelectStyle('map')}
              className="group relative flex flex-col overflow-hidden rounded-xl border-2 border-[#DCE7E2] hover:border-[#059669] bg-white text-left transition-all active:scale-[0.98] disabled:opacity-60"
            >
              <div className="relative h-32 w-full overflow-hidden bg-[#0C1915]">
                <img
                  src={route.backgroundImage}
                  alt={route.name}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#021812]/80 via-transparent to-[#021812]/40" />
                <span className="absolute bottom-2 left-2 right-2 rounded-md bg-[#064E3B]/85 px-2 py-0.5 text-[9px] font-extrabold text-white truncate text-center">
                  {route.shortName} • {pct}%
                </span>
                {generatingStyle === 'map' && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-white" />
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <p className="text-xs font-extrabold text-[#142620] flex items-center gap-1">
                  <Compass className="h-3.5 w-3.5 text-[#059669] shrink-0" />
                  Mapa da Jornada
                </p>
                <p className="text-[10px] text-[#556B63] leading-snug mt-0.5">
                  Sua posição exata no mapa 32-bit da Terra-Média.
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* SVG oculto para exportar o card do Mapa 32-bit com a posição do personagem */}
      <div className="pointer-events-none fixed -left-[9999px] -top-[9999px] w-[360px] h-[640px] opacity-0">
        <svg
          ref={mapSvgRef}
          viewBox="0 0 360 640"
          width="360"
          height="640"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <filter id="sp-map-shadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#1C1917" floodOpacity="0.45" />
            </filter>
          </defs>
          <image
            href={route.backgroundImage}
            x="0"
            y="0"
            width="360"
            height="640"
            preserveAspectRatio="xMidYMid slice"
          />
          <rect width="360" height="640" fill="#0C0A09" opacity="0.14" />
          <path d={svgPathD} fill="none" stroke="#1C1917" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
          <path d={svgPathD} fill="none" stroke="#FEF3C7" strokeWidth="3.5" strokeDasharray="6 7" strokeLinecap="round" strokeLinejoin="round" />
          <path d={svgPathD} fill="none" stroke="#10B981" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray="100" strokeDashoffset={100 - runnerSample.pathFraction * 100} />
          <path d={svgPathD} fill="none" stroke="#A7F3D0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray="100" strokeDashoffset={100 - runnerSample.pathFraction * 100} />
          {route.checkpoints.map((cp) => {
            const unlocked = totalKm >= cp.km;
            const isFinish = cp.km === route.totalKm;
            const pinFill = cp.icon === 'volcano'
              ? unlocked ? '#EA580C' : '#DC2626'
              : unlocked ? '#059669' : '#D97706';
            const side = cp.labelSide;
            const tx = side === 'left' ? -14 : side === 'right' ? 14 : 0;
            const ty = side === 'bottom' ? 22 : side === 'top' ? -19 : 1;
            const anchor = side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle';
            return (
              <g key={`sp-cp-${cp.km}`} transform={`translate(${cp.point.x}, ${cp.point.y})`}>
                <g transform={`scale(${isFinish ? 1.08 : 0.92})`} filter="url(#sp-map-shadow)">
                  <path d="M 0 0 C -6 -7 -10.5 -12.5 -10.5 -18.5 A 10.5 10.5 0 1 1 10.5 -18.5 C 10.5 -12.5 6 -7 0 0 Z" fill={pinFill} stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx="0" cy="-18.5" r="3.6" fill="#FFFFFF" />
                </g>
                <g transform={`translate(${tx}, ${ty})`}>
                  <text x="0" y="0" textAnchor={anchor} fontSize="9" fontWeight="900" fill="#FFFFFF" stroke="#1C1917" strokeWidth="3.6" paintOrder="stroke">
                    {cp.mapLabel}
                  </text>
                </g>
              </g>
            );
          })}
          <g transform={`translate(${runnerPx}, ${runnerPy})`} filter="url(#sp-map-shadow)">
            <ellipse cx="0" cy="20" rx="11" ry="3.2" fill="#0C0A09" opacity="0.45" />
            <image href={`${chosenAvatar.imageUrl}?v=3`} x="-22" y="-22" width="44" height="44" preserveAspectRatio="xMidYMid meet" />
            <rect x="-38" y="-35" width="76" height="13.5" rx="6.75" fill="#064E3B" opacity="0.94" />
            <text x="0" y="-25.8" textAnchor="middle" fontSize="7.6" fontWeight="800" fill="#FFFFFF">
              {displayName.slice(0, 8)} • {totalKm.toFixed(1)}k
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
