'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AthleteProfile, Workout } from '@/types';
import {
  DEFAULT_JOURNEY_ROUTE_ID,
  DEFAULT_JOURNEY_START_DATE,
  getJourneyRouteById,
  getMiddleEarthAvatarById,
  getThirdPersonSceneForLandmark,
  JourneyCheckpoint,
  MIDDLE_EARTH_AVATARS,
} from '@/lib/journeyData';
import { shareThirdPersonCard } from '@/lib/shareCard';
import { Compass, Flag, MapPin, Share2, Sparkles, X } from 'lucide-react';

interface ThirdPersonJourneyModalProps {
  athlete: AthleteProfile;
  allWorkouts: Workout[];
  activity: Workout;
  isJustCompleted?: boolean;
  onClose: () => void;
  onOpenFullMap: () => void;
}

export function ThirdPersonJourneyModal({
  athlete,
  allWorkouts,
  activity,
  isJustCompleted = false,
  onClose,
  onOpenFullMap,
}: ThirdPersonJourneyModalProps) {
  const [isSharing, setIsSharing] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const historyPushedRef = useRef(false);

  const routeId = athlete.paceZones.journey?.routeId || DEFAULT_JOURNEY_ROUTE_ID;
  const startedAt = athlete.paceZones.journey?.startedAt || DEFAULT_JOURNEY_START_DATE;
  const route = getJourneyRouteById(routeId);

  const chosenAvatar =
    getMiddleEarthAvatarById(athlete.paceZones.journey?.avatarId) || MIDDLE_EARTH_AVATARS[0];
  const displayName = athlete.paceZones.journey?.avatarName?.trim() || athlete.name;

  // Calcula o progresso acumulado do atleta na rota (incluindo a atividade atual se recém-concluída)
  const { totalKm, pct, currentCp, nextCp, remainingToNext } = useMemo(() => {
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
    const total = Number(sumKm.toFixed(2));
    const progressPct = Math.min(100, Math.round(Math.max(0, Math.min(1, total / route.totalKm)) * 100));

    let cur: JourneyCheckpoint = route.checkpoints[0];
    let nxt: JourneyCheckpoint | null = null;
    for (const cp of route.checkpoints) {
      if (total >= cp.km) {
        cur = cp;
      } else if (!nxt) {
        nxt = cp;
      }
    }

    const rem = nxt ? Math.max(0, Number((nxt.km - total).toFixed(1))) : 0;
    return {
      totalKm: total,
      pct: progressPct,
      currentCp: cur,
      nextCp: nxt,
      remainingToNext: rem,
    };
  }, [allWorkouts, athlete.id, startedAt, activity, route]);

  // Escolhe o cenário 32-bit em 3ª pessoa correspondente ao trecho atual
  const scene = useMemo(
    () => getThirdPersonSceneForLandmark((nextCp ?? currentCp).landmark),
    [currentCp, nextCp]
  );

  const runDist = activity.log?.distanceKm ?? activity.estimatedDistanceKm ?? 0;
  const runPace = activity.log?.avgPace || '--:-- /km';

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
      const res = await shareThirdPersonCard({
        sceneImageUrl: scene.imageUrl,
        backAvatarUrl: chosenAvatar.backImageUrl,
        routeName: route.name,
        athleteName: displayName,
        runTitle: activity.title,
        runDistanceKm: Number(runDist),
        runPace,
        totalJourneyKm: totalKm,
        routeTotalKm: route.totalKm,
        pct,
        currentCheckpointTitle: currentCp.title,
        nextCheckpointTitle: nextCp?.title,
        remainingToNextKm: remainingToNext,
      });
      if (res === 'downloaded') {
        setShareNote('Imagem 3ª pessoa salva! Pronta para postar nos Stories ou X.');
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
        {/* Cenário 32-bit em 3ª pessoa (estrada à frente) */}
        <img
          src={scene.imageUrl}
          alt={scene.regionLabel}
          className="absolute inset-0 h-full w-full object-cover select-none"
        />

        {/* Degradê sutil no topo e na base para leitura perfeita do HUD */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#021812]/85 via-[#021812]/40 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-[#021812]/95 via-[#021812]/65 to-transparent" />

        {/* Cabeçalho translúcido */}
        <div className="relative z-10 flex items-start justify-between gap-2 px-4 pt-4">
          <div className="space-y-0.5 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#059669]/90 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm">
              <Sparkles className="h-3 w-3" />
              {isJustCompleted ? 'Avanço na Jornada!' : 'Onde você está'}
            </span>
            <h3 className="text-sm font-black text-white drop-shadow truncate pt-0.5">
              {route.name}
            </h3>
            <p className="text-[11px] font-semibold text-emerald-200 drop-shadow truncate flex items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0" />
              {scene.regionLabel}
            </p>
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

        {/* Personagem 32-bit DE COSTAS na estrada encarando o horizonte */}
        <div className="pointer-events-none relative z-10 flex-1 flex flex-col items-center justify-end pb-3">
          <div className="relative flex flex-col items-center">
            <img
              src={chosenAvatar.backImageUrl}
              alt={`${chosenAvatar.label} olhando a estrada`}
              className="h-44 w-44 sm:h-48 sm:w-48 object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.55)]"
            />
            {/* Sombra de contato no piso da estrada */}
            <div className="-mt-4 h-4 w-24 rounded-full bg-black/45 blur-[3px]" />
          </div>
        </div>

        {/* HUD inferior translúcido */}
        <div className="relative z-10 px-4 pb-5 space-y-2.5">
          {shareNote && (
            <div className="rounded-lg border border-emerald-400/40 bg-[#064E3B]/90 px-3 py-1.5 text-[11px] font-semibold text-emerald-100 text-center">
              {shareNote}
            </div>
          )}

          <div className="rounded-2xl border border-emerald-300/25 bg-[#042F2E]/70 backdrop-blur-md p-3.5 text-white space-y-2.5 shadow-lg">
            {/* Destaque da corrida */}
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-extrabold text-emerald-300 truncate">
                +{Number(runDist).toFixed(2)} km • {activity.title}
              </span>
              <span className="font-mono font-bold text-emerald-100 shrink-0">
                {runPace}
              </span>
            </div>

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
              {isSharing ? 'Gerando...' : 'Compartilhar'}
            </button>
            <button
              type="button"
              onClick={() => {
                handleClose();
                onOpenFullMap();
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/15 hover:bg-white/25 backdrop-blur-xs py-2.5 px-3 text-xs font-extrabold text-white transition-colors"
            >
              <Compass className="h-3.5 w-3.5 text-emerald-300" />
              Ver no Mapa
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
