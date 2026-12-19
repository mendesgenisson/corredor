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
  getThirdPersonSceneForAchievement,
  getThirdPersonSceneForLandmark,
  JourneyAchievement,
  JourneyCheckpoint,
  MIDDLE_EARTH_AVATARS,
  sampleRouteAtKm,
} from '@/lib/journeyData';
import { shareJourneyCard, shareThirdPersonCard } from '@/lib/shareCard';
import { Compass, Eye, Flag, MapPin, Share2, Sparkles, X } from 'lucide-react';

interface ThirdPersonJourneyModalProps {
  athlete: AthleteProfile;
  allWorkouts: Workout[];
  activity?: Workout | null;
  focusAchievement?: JourneyAchievement | null;
  isJustCompleted?: boolean;
  onClose: () => void;
  onOpenFullMap: () => void;
}

export function ThirdPersonJourneyModal({
  athlete,
  allWorkouts,
  activity = null,
  focusAchievement = null,
  isJustCompleted = false,
  onClose,
  onOpenFullMap,
}: ThirdPersonJourneyModalProps) {
  const [viewMode, setViewMode] = useState<'road' | 'map'>('road');
  const [isSharing, setIsSharing] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const historyPushedRef = useRef(false);
  const mapSvgRef = useRef<SVGSVGElement | null>(null);

  const savedRouteId = athlete.paceZones.journey?.routeId;
  const startedAt = athlete.paceZones.journey?.startedAt || DEFAULT_JOURNEY_START_DATE;

  const chosenAvatar =
    getMiddleEarthAvatarById(athlete.paceZones.journey?.avatarId) || MIDDLE_EARTH_AVATARS[0];
  const displayName = athlete.paceZones.journey?.avatarName?.trim() || athlete.name;

  // Calcula o progresso acumulado e o livro sequencial ativo do atleta
  const { route, totalKm, pct, currentCp, nextCp, remainingToNext } = useMemo(() => {
    const byId = new Map<string, Workout>();
    allWorkouts
      .filter((w) => w.athleteId === athlete.id && w.status === 'completed' && w.scheduledDate >= startedAt)
      .forEach((w) => byId.set(w.id, w));

    if (
      activity &&
      activity.athleteId === athlete.id &&
      activity.status === 'completed' &&
      activity.scheduledDate >= startedAt
    ) {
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
    const total = bookProg.bookKm;
    const progressPct = Math.min(
      100,
      Math.round(Math.max(0, Math.min(1, total / resolvedRoute.totalKm)) * 100)
    );

    let cur: JourneyCheckpoint = resolvedRoute.checkpoints[0];
    let nxt: JourneyCheckpoint | null = null;
    for (const cp of resolvedRoute.checkpoints) {
      if (total >= cp.km) {
        cur = cp;
      } else if (!nxt) {
        nxt = cp;
      }
    }

    const rem = nxt ? Math.max(0, Number((nxt.km - total).toFixed(1))) : 0;
    return {
      route: resolvedRoute,
      totalKm: total,
      pct: progressPct,
      currentCp: cur,
      nextCp: nxt,
      remainingToNext: rem,
    };
  }, [allWorkouts, athlete.id, startedAt, activity, savedRouteId]);

  // Determina a conquista de história do livro em foco (ou a mais recente já alcançada pelo atleta)
  const activeBookAchievement = useMemo(
    () => focusAchievement ?? getLatestUnlockedRouteAchievement(route, totalKm),
    [focusAchievement, route, totalKm]
  );

  // Escolhe o cenário 32-bit em 3ª pessoa correspondente à conquista/localização atual
  const scene = useMemo(() => {
    if (activeBookAchievement) {
      return getThirdPersonSceneForAchievement(
        activeBookAchievement,
        (nextCp ?? currentCp).landmark
      );
    }
    return getThirdPersonSceneForLandmark((nextCp ?? currentCp).landmark);
  }, [activeBookAchievement, currentCp, nextCp]);

  const svgPathD = useMemo(() => buildSmoothSvgPath(getRoutePolyline(route)), [route]);
  const mapMarkerKm = focusAchievement ? focusAchievement.km : totalKm;
  const runnerSample = useMemo(() => sampleRouteAtKm(route, mapMarkerKm), [route, mapMarkerKm]);
  const runnerPx = Math.max(28, Math.min(332, runnerSample.point.x));
  const runnerPy = Math.max(36, Math.min(606, runnerSample.point.y - 22));

  const runDist = activity ? (activity.log?.distanceKm ?? activity.estimatedDistanceKm ?? 0) : totalKm;
  const runPace = activity?.log?.avgPace || (activeBookAchievement?.bookRef ?? route.eraTag);

  // Intercepta botão Voltar do Android
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (!historyPushedRef.current) {
      window.history.pushState({ pacerunThirdPerson: true }, '');
      historyPushedRef.current = true;
    }

    const handlePopState = () => {
      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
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

  const handleClose = () => {
    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      window.history.back();
    }
    onClose();
  };

  const handleShareScene = async () => {
    if (isSharing) return;
    setIsSharing(true);
    setShareNote(null);
    try {
      const res =
        viewMode === 'map'
          ? await shareJourneyCard({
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
            })
          : await shareThirdPersonCard({
              sceneImageUrl: scene.imageUrl,
              backAvatarUrl: chosenAvatar.backImageUrl,
              routeName: route.name,
              athleteName: displayName,
              runTitle: activity?.title || activeBookAchievement?.title || currentCp.title,
              runDistanceKm: Number(runDist),
              runPace,
              totalJourneyKm: totalKm,
              routeTotalKm: route.totalKm,
              pct,
              currentCheckpointTitle: activeBookAchievement?.title || currentCp.title,
              nextCheckpointTitle: nextCp?.title,
              remainingToNextKm: remainingToNext,
            });
      if (res === 'downloaded') {
        setShareNote(
          viewMode === 'map'
            ? 'Imagem do mapa salva! Pronta para postar nos Stories ou X.'
            : 'Imagem 3ª pessoa salva! Pronta para postar nos Stories ou X.'
        );
        setTimeout(() => setShareNote(null), 3500);
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setShareNote('Não foi possível gerar a imagem agora.');
        setTimeout(() => setShareNote(null), 3000);
      }
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 backdrop-blur-xs sm:p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Sua posição na Terra-Média em 3ª pessoa"
    >
      <div
        className="relative w-full h-[100dvh] sm:h-[90dvh] sm:max-w-[420px] sm:rounded-3xl overflow-hidden bg-[#042F2E] shadow-2xl flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fundo: Cena 3ª Pessoa OU Mapa 32-bit Completo na mesma tela */}
        {viewMode === 'road' ? (
          <img
            src={scene.imageUrl}
            alt={scene.regionLabel}
            className="absolute inset-0 h-full w-full object-cover select-none"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0C1915]">
            <svg
              ref={mapSvgRef}
              viewBox="0 0 360 640"
              preserveAspectRatio="xMidYMid slice"
              className="h-full w-full block select-none"
              role="img"
              aria-label={`Mapa 32-bit da rota ${route.name}`}
            >
              <defs>
                <filter id="tp-map-shadow" x="-30%" y="-30%" width="160%" height="160%">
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
                style={{ imageRendering: 'pixelated' }}
              />
              <rect width="360" height="640" fill="#0C0A09" opacity="0.14" />

              {/* Trilha */}
              <path
                d={svgPathD}
                fill="none"
                stroke="#1C1917"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.6"
              />
              <path
                d={svgPathD}
                fill="none"
                stroke="#FEF3C7"
                strokeWidth="3.5"
                strokeDasharray="6 7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={svgPathD}
                fill="none"
                stroke="#10B981"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={100}
                strokeDasharray="100"
                strokeDashoffset={100 - runnerSample.pathFraction * 100}
              />
              <path
                d={svgPathD}
                fill="none"
                stroke="#A7F3D0"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={100}
                strokeDasharray="100"
                strokeDashoffset={100 - runnerSample.pathFraction * 100}
              />

              {/* Pinos dos marcos */}
              {route.checkpoints.map((cp) => {
                const pt = cp.point;
                const unlocked = totalKm >= cp.km;
                const isFinish = cp.km === route.totalKm;
                const isVolcano = cp.icon === 'volcano';
                const pinFill = isVolcano
                  ? unlocked
                    ? '#EA580C'
                    : '#DC2626'
                  : unlocked
                    ? '#059669'
                    : '#D97706';
                const side = cp.labelSide;
                const tx = side === 'left' ? -14 : side === 'right' ? 14 : 0;
                const ty =
                  side === 'bottom'
                    ? isFinish
                      ? 28
                      : 21
                    : side === 'top'
                      ? -19
                      : 1;
                const anchor =
                  side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle';

                return (
                  <g key={`tp-cp-${cp.km}`} transform={`translate(${pt.x}, ${pt.y})`}>
                    <ellipse cx="0" cy="1" rx="5" ry="2" fill="#0C0A09" opacity="0.45" />
                    <g
                      transform={`scale(${isFinish ? 1.1 : 0.92})`}
                      filter="url(#tp-map-shadow)"
                    >
                      <path
                        d="M 0 0 C -6 -7 -10.5 -12.5 -10.5 -18.5 A 10.5 10.5 0 1 1 10.5 -18.5 C 10.5 -12.5 6 -7 0 0 Z"
                        fill={pinFill}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <circle cx="0" cy="-18.5" r="3.6" fill="#FFFFFF" />
                    </g>
                    <g transform={`translate(${tx}, ${ty})`}>
                      <text
                        x="0"
                        y="0"
                        textAnchor={anchor}
                        fontSize="9"
                        fontWeight="900"
                        fill="#FFFFFF"
                        stroke="#1C1917"
                        strokeWidth="3.6"
                        paintOrder="stroke"
                      >
                        {cp.mapLabel}
                      </text>
                      <text
                        x="0"
                        y="9.5"
                        textAnchor={anchor}
                        fontSize="7.6"
                        fontWeight="900"
                        fill={unlocked ? '#6EE7B7' : '#FDE68A'}
                        stroke="#1C1917"
                        strokeWidth="3"
                        paintOrder="stroke"
                      >
                        {cp.km.toLocaleString('pt-BR')} km
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Personagem 32-bit no ponto exato do mapa */}
              <g
                transform={`translate(${runnerPx}, ${runnerPy})`}
                filter="url(#tp-map-shadow)"
              >
                <ellipse cx="0" cy="20" rx="11" ry="3.2" fill="#0C0A09" opacity="0.45" />
                <image
                  href={`${chosenAvatar.imageUrl}?v=3`}
                  x="-22"
                  y="-22"
                  width="44"
                  height="44"
                  preserveAspectRatio="xMidYMid meet"
                />
                <rect x="-38" y="-35" width="76" height="13.5" rx="6.75" fill="#064E3B" opacity="0.94" />
                <text
                  x="0"
                  y="-25.8"
                  textAnchor="middle"
                  fontSize="7.6"
                  fontWeight="800"
                  fill="#FFFFFF"
                >
                  {displayName.slice(0, 8)} • {totalKm.toFixed(1)}k
                </text>
              </g>
            </svg>
          </div>
        )}

        {/* Degradê sutil no topo e na base para leitura perfeita do HUD */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#021812]/85 via-[#021812]/40 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-[#021812]/95 via-[#021812]/65 to-transparent" />

        {/* Cabeçalho translúcido */}
        <div className="relative z-10 flex items-start justify-between gap-2 px-4 pt-4">
          <div className="space-y-0.5 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#059669]/90 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm">
              <Sparkles className="h-3 w-3" />
              {focusAchievement
                ? `${focusAchievement.badgeEmoji} Conquista Alcançada`
                : isJustCompleted
                  ? 'Avanço na Jornada!'
                  : 'Onde você está'}
            </span>
            <h3 className="text-sm font-black text-white drop-shadow truncate pt-0.5">
              {route.name}
            </h3>
            <p className="text-[11px] font-semibold text-emerald-200 drop-shadow truncate flex items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0" />
              {scene.regionLabel}
            </p>
            {activeBookAchievement?.bookRef && (
              <p className="text-[10px] font-bold text-amber-200 drop-shadow truncate">
                📖 {activeBookAchievement.bookRef}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/45 hover:bg-black/65 border border-white/20 text-white backdrop-blur-xs transition-colors shrink-0"
            aria-label="Fechar cena"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Personagem 32-bit DE COSTAS na estrada (apenas no modo 3ª pessoa) */}
        <div className="pointer-events-none relative z-10 flex-1 flex flex-col items-center justify-end pb-3">
          {viewMode === 'road' && (
            <div className="relative flex flex-col items-center">
              <img
                src={chosenAvatar.backImageUrl}
                alt={`${chosenAvatar.label} olhando a estrada`}
                className="h-44 w-44 sm:h-48 sm:w-48 object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.55)]"
              />
              {/* Sombra de contato no piso da estrada */}
              <div className="-mt-4 h-4 w-24 rounded-full bg-black/45 blur-[3px]" />
            </div>
          )}
        </div>

        {/* HUD inferior translúcido */}
        <div className="relative z-10 px-4 pb-5 space-y-2.5">
          {shareNote && (
            <div className="rounded-lg border border-emerald-400/40 bg-[#064E3B]/90 px-3 py-1.5 text-[11px] font-semibold text-emerald-100 text-center">
              {shareNote}
            </div>
          )}

          <div className="rounded-2xl border border-emerald-300/25 bg-[#042F2E]/70 backdrop-blur-md p-3.5 text-white space-y-2.5 shadow-lg">
            {/* Destaque da corrida OU história da localização alcançada */}
            {activity ? (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-extrabold text-emerald-300 truncate">
                  +{Number(runDist).toFixed(2)} km • {activity.title}
                </span>
                <span className="font-mono font-bold text-emerald-100 shrink-0">
                  {runPace}
                </span>
              </div>
            ) : activeBookAchievement ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-extrabold text-amber-200 truncate">
                    {activeBookAchievement.badgeEmoji} {activeBookAchievement.title}
                  </span>
                  <span className="font-mono font-bold text-emerald-200 shrink-0">
                    {activeBookAchievement.km.toLocaleString('pt-BR')} km
                  </span>
                </div>
                <p className="text-[11px] text-emerald-100/90 leading-snug line-clamp-2">
                  {activeBookAchievement.subtitle}
                </p>
              </div>
            ) : null}

            {/* Quilometragem total na rota */}
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="text-lg font-black tabular-nums">
                  {totalKm.toFixed(1)}
                </span>
                <span className="text-xs font-bold text-emerald-200/90">
                  {' '}
                  / {route.totalKm.toLocaleString('pt-BR')} km
                </span>
              </div>
              <span className="rounded-md bg-[#10B981] px-2 py-0.5 text-[11px] font-black text-white tabular-nums">
                {pct}%
              </span>
            </div>

            {/* Barra de progresso */}
            <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#6EE7B7] transition-all duration-700"
                style={{ width: `${Math.max(pct, totalKm > 0 ? 4 : 0)}%` }}
              />
            </div>

            {/* Próximo marco */}
            <p className="text-[11px] text-emerald-100/95 flex items-center gap-1.5">
              <Flag className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              {pct >= 100 ? (
                <span>
                  Destino alcançado: <strong>{currentCp.title}</strong>!
                </span>
              ) : (
                <span>
                  Rumo a <strong>{nextCp?.title}</strong> • Faltam{' '}
                  <strong>{remainingToNext.toLocaleString('pt-BR')} km</strong>
                </span>
              )}
            </p>
          </div>

          {/* Botões de ação */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isSharing}
              onClick={() => void handleShareScene()}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-60 py-2.5 px-3 text-xs font-extrabold text-white shadow-md transition-colors"
            >
              <Share2 className="h-3.5 w-3.5" />
              {isSharing
                ? 'Gerando...'
                : viewMode === 'map'
                  ? 'Compartilhar Mapa'
                  : 'Compartilhar'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'road' ? 'map' : 'road'))}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/15 hover:bg-white/25 backdrop-blur-xs py-2.5 px-3 text-xs font-extrabold text-white transition-colors"
            >
              {viewMode === 'road' ? (
                <>
                  <Compass className="h-3.5 w-3.5 text-emerald-300" />
                  Ver no Mapa
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 text-emerald-300" />
                  Ver 3ª Pessoa
                </>
              )}
            </button>
          </div>
          {viewMode === 'map' && (
            <button
              type="button"
              onClick={() => {
                handleClose();
                onOpenFullMap();
              }}
              className="w-full text-center text-[11px] font-bold text-emerald-200 hover:text-white underline underline-offset-2 pt-0.5 transition-colors"
            >
              Abrir aba completa Terra-Média (rotas, grupos e conquistas) →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
