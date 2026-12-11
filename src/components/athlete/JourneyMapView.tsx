'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AthleteJourneyConfig, AthleteProfile, Workout } from '@/types';
import {
  buildSmoothSvgPath,
  DEFAULT_JOURNEY_ROUTE_ID,
  DEFAULT_JOURNEY_START_DATE,
  getJourneyRouteById,
  JOURNEY_ROUTES,
  JourneyCheckpoint,
  samplePointAlongWaypoints,
} from '@/lib/journeyData';
import { TolkienLandmark } from './TolkienLandmarks';
import { formatIsoDateLocal } from '@/lib/weekUtils';
import {
  Award,
  CheckCircle2,
  Compass,
  Flag,
  MapPin,
  Maximize2,
  RotateCcw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

export interface JourneyParticipant {
  id: string;
  name: string;
  avatarUrl: string;
}

interface JourneyMapViewProps {
  athlete: AthleteProfile;
  allAthletes: JourneyParticipant[];
  workouts: Workout[];
  onUpdateJourney?: (config: AthleteJourneyConfig) => void;
}

interface RunnerStanding {
  id: string;
  name: string;
  firstName: string;
  avatarUrl: string;
  isCurrentUser: boolean;
  totalKm: number;
  progress01: number;
  pct: number;
  currentCheckpoint: JourneyCheckpoint;
  nextCheckpoint: JourneyCheckpoint | null;
}

export function JourneyMapView({
  athlete,
  allAthletes,
  workouts,
  onUpdateJourney,
}: JourneyMapViewProps) {
  const activeRouteId = athlete.paceZones.journey?.routeId || DEFAULT_JOURNEY_ROUTE_ID;
  const startedAt = athlete.paceZones.journey?.startedAt || DEFAULT_JOURNEY_START_DATE;
  const route = getJourneyRouteById(activeRouteId);

  const MIN_MAP_SCALE = 1;
  const MAX_MAP_SCALE = 2.5;

  const [selectedCheckpoint, setSelectedCheckpoint] = useState<JourneyCheckpoint | null>(null);
  const [animFactor, setAnimFactor] = useState(0);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);
  const [mapScale, setMapScale] = useState(1);
  const [mapTranslate, setMapTranslate] = useState({ x: 0, y: 0 });
  const fullscreenHistoryPushedRef = useRef(false);
  const mapStageRef = useRef<HTMLDivElement | null>(null);
  const pinchStateRef = useRef<{
    startDist: number;
    startScale: number;
  } | null>(null);
  const panStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const lastTapTimeRef = useRef<number>(0);

  const resetMapTransform = () => {
    setMapScale(1);
    setMapTranslate({ x: 0, y: 0 });
    pinchStateRef.current = null;
    panStateRef.current = null;
  };

  const clampTranslate = (x: number, y: number, scale: number) => {
    if (scale <= 1.01) return { x: 0, y: 0 };
    const rect = mapStageRef.current?.getBoundingClientRect();
    const maxX = ((rect?.width ?? 360) * (scale - 1)) / 2;
    const maxY = ((rect?.height ?? 600) * (scale - 1)) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const handleFullscreenTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStateRef.current = {
        startDist: Math.hypot(dx, dy) || 1,
        startScale: mapScale,
      };
      panStateRef.current = null;
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapTimeRef.current < 280) {
        // Duplo toque alterna entre 1x e 1.8x
        if (mapScale > 1.05) {
          resetMapTransform();
        } else {
          setMapScale(1.8);
        }
        lastTapTimeRef.current = 0;
        return;
      }
      lastTapTimeRef.current = now;

      if (mapScale > 1.01) {
        panStateRef.current = {
          startX: e.touches[0].clientX,
          startY: e.touches[0].clientY,
          origX: mapTranslate.x,
          origY: mapTranslate.y,
        };
      }
    }
  };

  const handleFullscreenTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStateRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const rawScale =
        pinchStateRef.current.startScale * (dist / pinchStateRef.current.startDist);
      const nextScale = Math.max(MIN_MAP_SCALE, Math.min(MAX_MAP_SCALE, rawScale));
      setMapScale(nextScale);
      setMapTranslate((prev) => clampTranslate(prev.x, prev.y, nextScale));
    } else if (e.touches.length === 1 && panStateRef.current && mapScale > 1.01) {
      const dx = e.touches[0].clientX - panStateRef.current.startX;
      const dy = e.touches[0].clientY - panStateRef.current.startY;
      setMapTranslate(
        clampTranslate(
          panStateRef.current.origX + dx,
          panStateRef.current.origY + dy,
          mapScale
        )
      );
    }
  };

  const handleFullscreenTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStateRef.current = null;
    }
    if (e.touches.length === 0) {
      panStateRef.current = null;
      if (mapScale <= 1.03) {
        resetMapTransform();
      }
    }
  };

  // Botão "Voltar" do Android e trava de scroll quando o mapa estiver em tela cheia
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isMapFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (!fullscreenHistoryPushedRef.current) {
      window.history.pushState({ pacerunMapFullscreen: true }, '');
      fullscreenHistoryPushedRef.current = true;
    }

    const handlePopState = () => {
      if (fullscreenHistoryPushedRef.current) {
        fullscreenHistoryPushedRef.current = false;
        setIsMapFullscreen(false);
        resetMapTransform();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMapFullscreen(false);
        resetMapTransform();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMapFullscreen]);

  const handleCloseFullscreen = () => {
    setIsMapFullscreen(false);
    resetMapTransform();
    if (fullscreenHistoryPushedRef.current && typeof window !== 'undefined') {
      fullscreenHistoryPushedRef.current = false;
      window.history.back();
    }
  };

  // Anima suavemente o avanço do bonequinho ao abrir o mapa ou trocar de rota
  useEffect(() => {
    setAnimFactor(0);
    const frame = requestAnimationFrame(() => {
      setTimeout(() => setAnimFactor(1), 80);
    });
    return () => cancelAnimationFrame(frame);
  }, [activeRouteId, startedAt, workouts.length]);

  const participants = useMemo(() => {
    const map = new Map<string, JourneyParticipant>();
    map.set(athlete.id, {
      id: athlete.id,
      name: athlete.name,
      avatarUrl: athlete.avatarUrl,
    });
    allAthletes.forEach((a) => {
      map.set(a.id, a);
    });
    return Array.from(map.values());
  }, [athlete, allAthletes]);

  const standings = useMemo<RunnerStanding[]>(() => {
    return participants
      .map((p) => {
        const completedKm = workouts
          .filter(
            (w) =>
              w.athleteId === p.id &&
              w.status === 'completed' &&
              w.scheduledDate >= startedAt
          )
          .reduce((acc, w) => acc + (w.log?.distanceKm ?? w.estimatedDistanceKm ?? 0), 0);

        const totalKm = Number(completedKm.toFixed(2));
        const progress01 = Math.max(0, Math.min(1, totalKm / route.totalKm));
        const pct = Math.min(100, Math.round(progress01 * 100));

        let currentCp = route.checkpoints[0];
        let nextCp: JourneyCheckpoint | null = null;
        for (const cp of route.checkpoints) {
          if (totalKm >= cp.km) {
            currentCp = cp;
          } else if (!nextCp) {
            nextCp = cp;
          }
        }

        const firstName = p.name.trim().split(/\s+/)[0] || p.name;
        return {
          id: p.id,
          name: p.name,
          firstName,
          avatarUrl: p.avatarUrl,
          isCurrentUser: p.id === athlete.id,
          totalKm,
          progress01,
          pct,
          currentCheckpoint: currentCp,
          nextCheckpoint: nextCp,
        };
      })
      .sort((a, b) => b.totalKm - a.totalKm);
  }, [participants, workouts, startedAt, route, athlete.id]);

  const myStanding =
    standings.find((s) => s.isCurrentUser) ||
    standings[0];

  const svgPathD = useMemo(() => buildSmoothSvgPath(route.waypoints), [route.waypoints]);

  const handleSelectRoute = (nextRouteId: string) => {
    setSelectedCheckpoint(null);
    if (onUpdateJourney) {
      onUpdateJourney({ routeId: nextRouteId, startedAt });
    }
  };

  const handleToggleStartDate = () => {
    if (!onUpdateJourney) return;
    const todayIso = formatIsoDateLocal(new Date());
    if (startedAt === DEFAULT_JOURNEY_START_DATE) {
      onUpdateJourney({ routeId: activeRouteId, startedAt: todayIso });
    } else {
      onUpdateJourney({ routeId: activeRouteId, startedAt: DEFAULT_JOURNEY_START_DATE });
    }
  };

  const formatBrDate = (iso: string) => {
    const parts = iso.slice(0, 10).split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
  };

  const remainingToNext =
    myStanding?.nextCheckpoint
      ? Math.max(0, Number((myStanding.nextCheckpoint.km - myStanding.totalKm).toFixed(1)))
      : 0;

  const renderMapSvg = (idPrefix: 'inline' | 'full', isFull: boolean) => {
    const parchmentId = `${idPrefix}-parchmentGrad`;
    const riverId = `${idPrefix}-riverGrad`;
    const doomId = `${idPrefix}-doomGlow`;
    const shadowId = `${idPrefix}-pinShadow`;

    return (
      <svg
        viewBox="0 0 380 520"
        preserveAspectRatio="xMidYMid meet"
        className={
          isFull
            ? 'w-full h-full max-w-full max-h-full block select-none'
            : 'w-full h-auto block select-none'
        }
        role="img"
        aria-label={`Mapa ilustrado da jornada ${route.name}`}
      >
        <defs>
          <linearGradient id={parchmentId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop
              offset="0%"
              stopColor={
                route.themeStyle === 'mordor'
                  ? '#E7D8C9'
                  : route.themeStyle === 'gondor'
                    ? '#F5F1E3'
                    : '#F4F1E1'
              }
            />
            <stop offset="50%" stopColor="#FBF6E8" />
            <stop offset="100%" stopColor="#EFE5CC" />
          </linearGradient>
          <linearGradient id={riverId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.55" />
          </linearGradient>
          <radialGradient id={doomId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.65" />
            <stop offset="60%" stopColor="#EF4444" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
          </radialGradient>
          <filter id={shadowId} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#3B2F1E" floodOpacity="0.32" />
          </filter>
          {standings.map((s) => (
            <clipPath
              key={`${idPrefix}-clip-${s.id}`}
              id={`${idPrefix}-avatar-clip-${s.id.replace(/[^a-zA-Z0-9_-]/g, '')}`}
            >
              <circle cx="0" cy="0" r="14" />
            </clipPath>
          ))}
        </defs>

        {/* Fundo Pergaminho da Terra-Média */}
        <rect width="380" height="520" fill={`url(#${parchmentId})`} />
        {/* Moldura dupla de mapa antigo */}
        <rect
          x="6"
          y="6"
          width="368"
          height="508"
          rx="10"
          fill="none"
          stroke="#B8A37E"
          strokeWidth="1.5"
          opacity="0.7"
        />
        <rect
          x="10"
          y="10"
          width="360"
          height="500"
          rx="7"
          fill="none"
          stroke="#B8A37E"
          strokeWidth="0.75"
          strokeDasharray="4 3"
          opacity="0.6"
        />

        {/* Título Cartográfico Sutil */}
        <text
          x="190"
          y="504"
          textAnchor="middle"
          fontSize="9"
          fontWeight="800"
          letterSpacing="2.5"
          fill="#7C6848"
          opacity="0.75"
        >
          TERRA-MÉDIA • {route.eraTag.toUpperCase()}
        </text>

        {/* Montanhas Sombrias / Montanhas Brancas / Montanha da Perdição */}
        {route.themeStyle === 'mordor' && (
          <circle cx="190" cy="48" r="56" fill={`url(#${doomId})`} />
        )}
        <path
          d="M 10 120 L 66 56 L 128 120 Z"
          fill={route.themeStyle === 'mordor' ? '#78716C' : '#9CA3AF'}
          opacity="0.35"
        />
        <path
          d="M 94 120 L 190 22 L 286 120 Z"
          fill={route.themeStyle === 'mordor' ? '#57534E' : '#6B7280'}
          opacity="0.32"
        />
        <path
          d="M 248 120 L 320 50 L 370 120 Z"
          fill={route.themeStyle === 'mordor' ? '#78716C' : '#9CA3AF'}
          opacity="0.35"
        />
        {/* Traços cartográficos das montanhas estilo Tolkien */}
        <path
          d="M 168 44 L 190 22 L 212 44"
          fill="none"
          stroke={route.themeStyle === 'mordor' ? '#EA580C' : '#57534E'}
          strokeWidth="1.5"
          opacity="0.65"
        />

        {/* Rio Anduin / Bruinen */}
        <path
          d="M 8 216 Q 78 236, 132 276 T 274 310 T 372 280"
          fill="none"
          stroke={`url(#${riverId})`}
          strokeWidth="15"
          strokeLinecap="round"
        />

        {/* Os Argonath guardando o Rio Anduin em posição livre de sobreposição */}
        {route.argonathPos && (
          <g>
            <TolkienLandmark
              landmark="argonath"
              x={route.argonathPos.x}
              y={route.argonathPos.y}
              scale={0.92}
              unlocked
            />
            <text
              x={route.argonathPos.x}
              y={route.argonathPos.y + 21}
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="800"
              fontStyle="italic"
              fill="#5C4033"
              stroke="#FBF6E8"
              strokeWidth="2.8"
              paintOrder="stroke"
            >
              Os Argonath
            </text>
          </g>
        )}

        {/* Bosques da Terra-Média (Condado / Lothlórien / Fangorn) */}
        {[
          { x: 34, y: 152, s: 0.9 },
          { x: 54, y: 176, s: 0.75 },
          { x: 340, y: 146, s: 0.95 },
          { x: 348, y: 215, s: 0.8 },
          { x: 36, y: 342, s: 0.95 },
          { x: 56, y: 366, s: 0.75 },
          { x: 338, y: 345, s: 0.85 },
          { x: 344, y: 454, s: 0.9 },
          { x: 26, y: 444, s: 0.7 },
          { x: 188, y: 148, s: 0.75 },
          { x: 212, y: 392, s: 0.75 },
        ].map((t, idx) => (
          <g key={idx} transform={`translate(${t.x}, ${t.y}) scale(${t.s})`} opacity="0.78">
            <rect x="-2" y="4" width="4" height="8" rx="1" fill="#5C4033" />
            <polygon
              points="0,-16 -10,0 10,0"
              fill={route.themeStyle === 'mordor' ? '#4D7C0F' : '#059669'}
            />
            <polygon
              points="0,-9 -12,6 12,6"
              fill={route.themeStyle === 'mordor' ? '#3F6212' : '#047857'}
            />
          </g>
        ))}

        {/* Rosa dos Ventos clássica de Tolkien */}
        <g transform="translate(38, 38)" opacity="0.65">
          <circle cx="0" cy="0" r="14" fill="none" stroke="#7C6848" strokeWidth="1" />
          <polygon points="0,-11 3,0 0,3 -3,0" fill="#7C6848" />
          <polygon points="0,11 3,0 0,-3 -3,0" fill="#059669" />
          <polygon points="-10,0 0,-2.5 0,2.5" fill="#7C6848" opacity="0.6" />
          <polygon points="10,0 0,-2.5 0,2.5" fill="#7C6848" opacity="0.6" />
          <text x="0" y="-16" textAnchor="middle" fontSize="7" fontWeight="800" fill="#7C6848">
            N
          </text>
        </g>

        {/* Trilha antiga (sépia pontilhada) */}
        <path
          d={svgPathD}
          fill="none"
          stroke="#FFFBEB"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.7"
        />
        <path
          d={svgPathD}
          fill="none"
          stroke="#8B7355"
          strokeWidth="4"
          strokeDasharray="7 7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Trilha conquistada (verde esmeralda vibrante) */}
        <path
          d={svgPathD}
          fill="none"
          stroke="#059669"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - (myStanding?.progress01 ?? 0) * 100 * animFactor}
          style={{ transition: 'stroke-dashoffset 1100ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Elementos minimalistas de Tolkien posicionados ao lado de cada marco sem sobreposição */}
        {route.checkpoints.map((cp) => {
          const t = Math.max(0, Math.min(1, cp.km / route.totalKm));
          const pt = samplePointAlongWaypoints(route.waypoints, t);
          const unlocked = (myStanding?.totalKm ?? 0) >= cp.km;
          const isFinish = cp.km === route.totalKm;
          const lx = Math.max(28, Math.min(352, pt.x + cp.landmarkOffset.dx));
          const ly = Math.max(30, Math.min(482, pt.y + cp.landmarkOffset.dy));

          return (
            <TolkienLandmark
              key={`${idPrefix}-lm-${route.id}-${cp.km}`}
              landmark={cp.landmark}
              x={lx}
              y={ly}
              scale={isFinish ? 1.02 : 0.85}
              unlocked={unlocked}
            />
          );
        })}

        {/* Checkpoints clicáveis */}
        {route.checkpoints.map((cp) => {
          const t = Math.max(0, Math.min(1, cp.km / route.totalKm));
          const pt = samplePointAlongWaypoints(route.waypoints, t);
          const unlocked = (myStanding?.totalKm ?? 0) >= cp.km;
          const isFinish = cp.km === route.totalKm;
          const isVolcano = cp.icon === 'volcano';
          const isSelected = selectedCheckpoint?.km === cp.km;

          return (
            <g
              key={`${idPrefix}-cp-${cp.km}`}
              transform={`translate(${pt.x}, ${pt.y})`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedCheckpoint(cp);
              }}
              className="cursor-pointer"
            >
              {isFinish ? (
                <g filter={`url(#${shadowId})`}>
                  <circle
                    cx="0"
                    cy="0"
                    r={isSelected ? 19 : 16}
                    fill={
                      isVolcano
                        ? unlocked
                          ? '#EA580C'
                          : '#7C2D12'
                        : unlocked
                          ? '#059669'
                          : '#064E3B'
                    }
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  {isVolcano ? (
                    <>
                      <polygon points="-7,6 -2,-5 2,-5 7,6" fill="#FDE68A" />
                      <circle cx="0" cy="-7" r="2.5" fill="#F97316" />
                    </>
                  ) : (
                    <>
                      <path
                        d="M -6 5 L -6 -4 L -3 -4 L -3 -7 L 3 -7 L 3 -4 L 6 -4 L 6 5 Z"
                        fill="#FFFFFF"
                      />
                      <circle cx="0" cy="-10" r="2" fill="#FBBF24" />
                    </>
                  )}
                </g>
              ) : (
                <g filter={`url(#${shadowId})`}>
                  <circle
                    cx="0"
                    cy="0"
                    r={isSelected ? 11 : 9}
                    fill={unlocked ? '#059669' : '#FFFBEB'}
                    stroke={unlocked ? '#FFFFFF' : '#7C6848'}
                    strokeWidth="2.5"
                  />
                  {unlocked && <circle cx="0" cy="0" r="3.2" fill="#FFFFFF" />}
                </g>
              )}

              {/* Etiqueta curta em 2 linhas, posicionada no lado livre do marco */}
              {(() => {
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
                  <g transform={`translate(${tx}, ${ty})`}>
                    <text
                      x="0"
                      y="0"
                      textAnchor={anchor}
                      fontSize="9"
                      fontWeight="800"
                      fill="#3B2F1E"
                      stroke="#FBF6E8"
                      strokeWidth="3.5"
                      paintOrder="stroke"
                    >
                      {cp.mapLabel}
                    </text>
                    <text
                      x="0"
                      y="9.5"
                      textAnchor={anchor}
                      fontSize="7.5"
                      fontWeight="800"
                      fill={unlocked ? '#059669' : '#7C6848'}
                      stroke="#FBF6E8"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      {cp.km.toLocaleString('pt-BR')} km
                    </text>
                  </g>
                );
              })()}
            </g>
          );
        })}

        {/* Bonequinhos / Avatares dos Corredores (Você + Amigos) */}
        {standings.map((runner, idx) => {
          const animatedT = runner.progress01 * animFactor;
          const basePt = samplePointAlongWaypoints(route.waypoints, animatedT);
          const spreadOffset =
            standings.length > 1
              ? (idx - (standings.length - 1) / 2) * 18
              : 0;
          const px = Math.max(26, Math.min(354, basePt.x + spreadOffset));
          const py = Math.max(28, Math.min(492, basePt.y - 22));
          const safeClipId = `${idPrefix}-avatar-clip-${runner.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

          return (
            <g
              key={`${idPrefix}-runner-${runner.id}`}
              style={{
                transform: `translate(${px}px, ${py}px)`,
                transition: 'transform 1100ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              filter={`url(#${shadowId})`}
            >
              <polygon
                points="-5,12 5,12 0,21"
                fill={runner.isCurrentUser ? '#059669' : '#0284C7'}
              />
              <circle
                cx="0"
                cy="0"
                r="16.5"
                fill={runner.isCurrentUser ? '#059669' : '#0284C7'}
              />
              <circle cx="0" cy="0" r="14.5" fill="#FFFFFF" />
              <image
                href={runner.avatarUrl}
                x="-14"
                y="-14"
                width="28"
                height="28"
                preserveAspectRatio="xMidYMid slice"
                clipPath={`url(#${safeClipId})`}
              />

              {runner.isCurrentUser && (
                <g transform="translate(12, -12)">
                  <circle cx="0" cy="0" r="6.5" fill="#064E3B" stroke="#FFFFFF" strokeWidth="1.2" />
                  <image
                    href="/icons/elf-192.png"
                    x="-5"
                    y="-5"
                    width="10"
                    height="10"
                  />
                </g>
              )}

              {/* Nome + km acima do avatar para não tampar o marco abaixo */}
              <rect
                x="-34"
                y="-31"
                width="68"
                height="13.5"
                rx="6.75"
                fill={runner.isCurrentUser ? '#064E3B' : '#0369A1'}
                opacity="0.94"
              />
              <text
                x="0"
                y="-21.8"
                textAnchor="middle"
                fontSize="7.8"
                fontWeight="800"
                fill="#FFFFFF"
              >
                {runner.isCurrentUser ? 'Você' : runner.firstName.slice(0, 7)} • {runner.totalKm.toFixed(1)}k
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Seletor de Rotas Temáticas */}
      <div className="rounded-xl border border-[#DCE7E2] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Compass className="h-4 w-4 text-[#059669] shrink-0" />
            <h3 className="text-xs font-extrabold text-[#142620] truncate">
              Terra-Média • O Senhor dos Anéis
            </h3>
          </div>
          {onUpdateJourney && (
            <button
              type="button"
              onClick={handleToggleStartDate}
              className="inline-flex items-center gap-1 rounded-md border border-[#DCE7E2] bg-[#F6FAF8] hover:border-[#059669]/40 hover:text-[#059669] px-2 py-1 text-[10px] font-bold text-[#556B63] shrink-0 transition-colors"
              title="Alternar entre contar todo histórico ou começar do zero hoje"
            >
              <RotateCcw className="h-3 w-3" />
              {startedAt === DEFAULT_JOURNEY_START_DATE ? 'Começar de hoje' : 'Usar histórico'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {JOURNEY_ROUTES.map((r) => {
            const active = r.id === route.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleSelectRoute(r.id)}
                className={`rounded-lg border px-2 py-2 text-center transition-all ${
                  active
                    ? 'bg-[#059669] text-white border-[#059669] shadow-xs'
                    : 'bg-[#F6FAF8] text-[#142620] border-[#DCE7E2] hover:border-[#059669]/40'
                }`}
              >
                <span className="block text-[11px] font-extrabold leading-tight">
                  {r.shortName}
                </span>
              </button>
            );
          })}
        </div>

        {/* Progresso Atual */}
        {myStanding && (
          <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-3 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="inline-block rounded-full bg-[#ECFDF5] border border-[#059669]/25 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#059669] mb-1">
                  {route.eraTag}
                </span>
                <p className="text-xs font-extrabold text-[#142620]">{route.name}</p>
                <p className="text-[11px] text-[#556B63]">
                  Contando corridas desde {formatBrDate(startedAt)}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-sm font-black text-[#059669] tabular-nums">
                  {myStanding.totalKm.toFixed(1)}
                </span>
                <span className="text-[11px] font-bold text-[#556B63]">
                  {' '}
                  / {route.totalKm.toLocaleString('pt-BR')} km
                </span>
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-[#DCE7E2] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#059669] to-[#10B981] transition-all duration-1000 ease-out"
                style={{ width: `${Math.max(myStanding.pct * animFactor, myStanding.totalKm > 0 ? 3 : 0)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px]">
              {myStanding.pct >= 100 ? (
                <span className="inline-flex items-center gap-1 font-extrabold text-[#059669]">
                  <Award className="h-3.5 w-3.5" />
                  Concluído! Medalha: {route.medalTitle}
                </span>
              ) : (
                <span className="text-[#556B63]">
                  Faltam <strong className="text-[#142620]">{remainingToNext} km</strong> para{' '}
                  <strong className="text-[#059669]">{myStanding.nextCheckpoint?.title}</strong>
                </span>
              )}
              <span className="font-black text-[#142620] tabular-nums">{myStanding.pct}%</span>
            </div>
          </div>
        )}
      </div>

      {/* Mapa Ilustrado SVG Interativo */}
      <div className="rounded-xl border border-[#DCE7E2] bg-white p-3 shadow-[0_2px_8px_rgba(6,78,59,0.06)] space-y-2.5">
        <div
          onClick={() => setIsMapFullscreen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsMapFullscreen(true);
            }
          }}
          className="relative overflow-hidden rounded-xl border border-[#DCE7E2] cursor-zoom-in group"
          title="Toque para abrir o mapa em tela cheia"
        >
          {renderMapSvg('inline', false)}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsMapFullscreen(true);
            }}
            className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-[#064E3B]/85 hover:bg-[#064E3B] px-2.5 py-1 text-[10px] font-bold text-white shadow-md backdrop-blur-xs transition-transform active:scale-95"
            aria-label="Abrir mapa em tela cheia"
          >
            <Maximize2 className="h-3 w-3" />
            Tela cheia
          </button>
        </div>

        {/* Detalhe do Checkpoint tocado */}
        {selectedCheckpoint ? (
          <div className="flex items-start justify-between gap-2 rounded-lg border border-[#059669]/30 bg-[#ECFDF5] px-3 py-2.5 text-xs">
            <div className="flex items-start gap-2 min-w-0">
              <MapPin className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-extrabold text-[#142620]">
                  {selectedCheckpoint.title} • {selectedCheckpoint.km.toLocaleString('pt-BR')} km
                </p>
                <p className="text-[11px] text-[#556B63]">{selectedCheckpoint.subtitle}</p>
              </div>
            </div>
            {(myStanding?.totalKm ?? 0) >= selectedCheckpoint.km ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                <CheckCircle2 className="h-3 w-3" />
                Alcançado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#DCE7E2] px-2 py-0.5 text-[10px] font-bold text-[#556B63] shrink-0">
                <Flag className="h-3 w-3" />
                Faltam {Math.max(0, Number((selectedCheckpoint.km - (myStanding?.totalKm ?? 0)).toFixed(1))).toLocaleString('pt-BR')} km
              </span>
            )}
          </div>
        ) : (
          <p className="text-center text-[10px] text-[#556B63]">
            Toque no mapa para abrir em tela cheia ou em qualquer marco para ver detalhes.
          </p>
        )}

        {/* Etapas Ponto a Ponto (Escala Real) */}
        <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#556B63]">
              Distâncias Reais Ponto a Ponto
            </span>
            <span className="text-[10px] font-bold text-[#059669]">
              Total: {route.totalKm.toLocaleString('pt-BR')} km
            </span>
          </div>
          <div className="space-y-1.5">
            {route.checkpoints.map((cp, idx) => {
              const prevKm = idx > 0 ? route.checkpoints[idx - 1].km : 0;
              const legKm = cp.km - prevKm;
              const reached = (myStanding?.totalKm ?? 0) >= cp.km;
              return (
                <button
                  key={`${route.id}-leg-${cp.km}`}
                  type="button"
                  onClick={() => setSelectedCheckpoint(cp)}
                  className={`w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left transition-colors ${
                    reached
                      ? 'bg-white border-[#059669]/35 text-[#142620]'
                      : 'bg-white/60 border-[#DCE7E2] text-[#556B63] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        reached ? 'bg-[#059669]' : 'bg-slate-300'
                      }`}
                    />
                    <span className="text-[11px] font-bold truncate">{cp.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                    {idx > 0 && (
                      <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[9px] font-extrabold text-[#059669]">
                        +{legKm.toLocaleString('pt-BR')} km
                      </span>
                    )}
                    <span className="text-[10px] font-extrabold text-[#142620]">
                      {cp.km.toLocaleString('pt-BR')} km
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Ranking Compartilhado dos Amigos na Rota */}
      <div className="rounded-xl border border-[#DCE7E2] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#556B63] flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#059669]" />
            Sociedade nesta Rota ({standings.length})
          </h4>
          <span className="text-[10px] font-bold text-[#059669] inline-flex items-center gap-1">
            <Sparkles className="h-3 w-3" />
            {route.totalKm.toLocaleString('pt-BR')} km
          </span>
        </div>

        <div className="space-y-2">
          {standings.map((runner, index) => (
            <div
              key={runner.id}
              className={`rounded-lg border p-2.5 space-y-1.5 ${
                runner.isCurrentUser
                  ? 'border-[#059669]/35 bg-[#ECFDF5]/60'
                  : 'border-[#DCE7E2] bg-[#F6FAF8]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-black text-[#556B63] w-4 text-center">
                    #{index + 1}
                  </span>
                  <img
                    src={runner.avatarUrl}
                    alt={runner.name}
                    className="h-7 w-7 rounded-full object-cover ring-1 ring-[#DCE7E2] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#142620] truncate">
                      {runner.name} {runner.isCurrentUser ? '(Você)' : ''}
                    </p>
                    <p className="text-[10px] text-[#556B63] truncate">
                      Marco atual: {runner.currentCheckpoint.title}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-xs font-black text-[#059669] tabular-nums">
                    {runner.totalKm.toFixed(1)} km
                  </p>
                  <p className="text-[10px] font-bold text-[#556B63] tabular-nums">
                    {runner.pct}%
                  </p>
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-[#DCE7E2] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    runner.isCurrentUser ? 'bg-[#059669]' : 'bg-sky-600'
                  }`}
                  style={{ width: `${Math.max(runner.pct, runner.totalKm > 0 ? 3 : 0)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal Tela Cheia do Mapa da Terra-Média */}
      {isMapFullscreen && (
        <div
          className="fixed inset-0 z-50 h-[100dvh] w-screen bg-[#EFE5CC] flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={`Mapa em tela cheia: ${route.name}`}
        >
          {/* Topo compacto */}
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#064E3B] text-white shadow-md shrink-0">
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate">{route.name}</p>
              {myStanding && (
                <p className="text-[10px] text-emerald-200 font-semibold tabular-nums">
                  {myStanding.totalKm.toFixed(1)} / {route.totalKm.toLocaleString('pt-BR')} km • {myStanding.pct}%
                </p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {mapScale > 1.05 && (
                <button
                  type="button"
                  onClick={resetMapTransform}
                  className="rounded-lg bg-white/15 hover:bg-white/25 px-2 py-1 text-[10px] font-bold text-emerald-100 tabular-nums transition-colors"
                  title="Voltar para 1x"
                >
                  {mapScale.toFixed(1)}×
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseFullscreen}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors"
                aria-label="Fechar tela cheia"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Área do Mapa ajustada 100% à tela com suporte a zoom por pinça (1x até 2.5x) */}
          <div
            ref={mapStageRef}
            onTouchStart={handleFullscreenTouchStart}
            onTouchMove={handleFullscreenTouchMove}
            onTouchEnd={handleFullscreenTouchEnd}
            onTouchCancel={handleFullscreenTouchEnd}
            className="flex-1 min-h-0 w-full overflow-hidden flex items-center justify-center p-2 touch-none"
          >
            <div
              className="w-full h-full flex items-center justify-center will-change-transform"
              style={{
                transform: `translate3d(${mapTranslate.x}px, ${mapTranslate.y}px, 0) scale(${mapScale})`,
                transformOrigin: 'center center',
                transition:
                  pinchStateRef.current || panStateRef.current
                    ? 'none'
                    : 'transform 140ms ease-out',
              }}
            >
              {renderMapSvg('full', true)}
            </div>
          </div>

          {/* Rodapé com detalhe do marco tocado */}
          <div className="px-3 py-2 bg-white/95 border-t border-[#DCE7E2] shrink-0">
            {selectedCheckpoint ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-start gap-2 min-w-0">
                  <MapPin className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-extrabold text-[#142620] truncate">
                      {selectedCheckpoint.title} • {selectedCheckpoint.km.toLocaleString('pt-BR')} km
                    </p>
                    <p className="text-[11px] text-[#556B63] line-clamp-2">
                      {selectedCheckpoint.subtitle}
                    </p>
                  </div>
                </div>
                {(myStanding?.totalKm ?? 0) >= selectedCheckpoint.km ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                    <CheckCircle2 className="h-3 w-3" />
                    Alcançado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F6FAF8] border border-[#DCE7E2] px-2 py-0.5 text-[10px] font-bold text-[#556B63] shrink-0">
                    Faltam{' '}
                    {Math.max(
                      0,
                      Number((selectedCheckpoint.km - (myStanding?.totalKm ?? 0)).toFixed(1))
                    ).toLocaleString('pt-BR')}{' '}
                    km
                  </span>
                )}
              </div>
            ) : (
              <p className="text-center text-[11px] text-[#556B63]">
                Use os dedos em pinça para dar zoom (até 2,5×) ou toque em qualquer marco.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
