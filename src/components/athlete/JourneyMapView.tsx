'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
import { formatIsoDateLocal } from '@/lib/weekUtils';
import {
  Award,
  CheckCircle2,
  Compass,
  Flag,
  MapPin,
  RotateCcw,
  Sparkles,
  Users,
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

  const [selectedCheckpoint, setSelectedCheckpoint] = useState<JourneyCheckpoint | null>(null);
  const [animFactor, setAnimFactor] = useState(0);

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

        <div className="grid grid-cols-3 gap-1.5">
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
                  / {route.totalKm} km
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
        <div className="relative overflow-hidden rounded-xl border border-[#DCE7E2]">
          <svg
            viewBox="0 0 380 520"
            className="w-full h-auto block select-none"
            role="img"
            aria-label={`Mapa ilustrado da jornada ${route.name}`}
          >
            <defs>
              <linearGradient id="parchmentGrad" x1="0%" y1="0%" x2="0%" y2="100%">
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
              <linearGradient id="riverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.55" />
              </linearGradient>
              <radialGradient id="doomGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F97316" stopOpacity="0.65" />
                <stop offset="60%" stopColor="#EF4444" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
              </radialGradient>
              <filter id="pinShadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#3B2F1E" floodOpacity="0.32" />
              </filter>
              {standings.map((s) => (
                <clipPath key={`clip-${s.id}`} id={`avatar-clip-${s.id.replace(/[^a-zA-Z0-9_-]/g, '')}`}>
                  <circle cx="0" cy="0" r="14" />
                </clipPath>
              ))}
            </defs>

            {/* Fundo Pergaminho da Terra-Média */}
            <rect width="380" height="520" fill="url(#parchmentGrad)" />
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
              <circle cx="190" cy="48" r="56" fill="url(#doomGlow)" />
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
              stroke="url(#riverGrad)"
              strokeWidth="15"
              strokeLinecap="round"
            />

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
                  key={cp.km}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  onClick={() => setSelectedCheckpoint(cp)}
                  className="cursor-pointer"
                >
                  {isFinish ? (
                    <g filter="url(#pinShadow)">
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
                    <g filter="url(#pinShadow)">
                      <circle
                        cx="0"
                        cy="0"
                        r={isSelected ? 11 : 9}
                        fill={unlocked ? '#059669' : '#FFFBEB'}
                        stroke={unlocked ? '#FFFFFF' : '#7C6848'}
                        strokeWidth="2.5"
                      />
                      {unlocked && (
                        <circle cx="0" cy="0" r="3.2" fill="#FFFFFF" />
                      )}
                    </g>
                  )}

                  {/* Etiqueta do Checkpoint */}
                  <g transform={`translate(${pt.x > 240 ? -14 : 14}, ${isFinish ? 24 : 4})`}>
                    <text
                      x="0"
                      y="0"
                      textAnchor={pt.x > 240 ? 'end' : 'start'}
                      fontSize="9"
                      fontWeight="800"
                      fill="#3B2F1E"
                      stroke="#FBF6E8"
                      strokeWidth="3.5"
                      paintOrder="stroke"
                    >
                      {cp.title} ({cp.km}k)
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Bonequinhos / Avatares dos Corredores (Você + Amigos) */}
            {standings.map((runner, idx) => {
              const animatedT = runner.progress01 * animFactor;
              const basePt = samplePointAlongWaypoints(route.waypoints, animatedT);
              // Pequeno deslocamento se houver vários corredores muito próximos
              const spreadOffset =
                standings.length > 1
                  ? (idx - (standings.length - 1) / 2) * 18
                  : 0;
              const px = Math.max(26, Math.min(354, basePt.x + spreadOffset));
              const py = Math.max(28, Math.min(492, basePt.y - 22));
              const safeClipId = `avatar-clip-${runner.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

              return (
                <g
                  key={runner.id}
                  style={{
                    transform: `translate(${px}px, ${py}px)`,
                    transition: 'transform 1100ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  filter="url(#pinShadow)"
                >
                  {/* Pontinha do pin */}
                  <polygon
                    points="-5,12 5,12 0,21"
                    fill={runner.isCurrentUser ? '#059669' : '#0284C7'}
                  />
                  {/* Moldura circular do avatar */}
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

                  {/* Mini ícone do Elfo no cantinho do seu avatar */}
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

                  {/* Nome + km abaixo do pin */}
                  <rect
                    x="-34"
                    y="20"
                    width="68"
                    height="14"
                    rx="7"
                    fill={runner.isCurrentUser ? '#064E3B' : '#0369A1'}
                    opacity="0.92"
                  />
                  <text
                    x="0"
                    y="29.5"
                    textAnchor="middle"
                    fontSize="8"
                    fontWeight="800"
                    fill="#FFFFFF"
                  >
                    {runner.isCurrentUser ? 'Você' : runner.firstName.slice(0, 7)} • {runner.totalKm.toFixed(1)}k
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Detalhe do Checkpoint tocado */}
        {selectedCheckpoint ? (
          <div className="flex items-start justify-between gap-2 rounded-lg border border-[#059669]/30 bg-[#ECFDF5] px-3 py-2.5 text-xs">
            <div className="flex items-start gap-2 min-w-0">
              <MapPin className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-extrabold text-[#142620]">
                  {selectedCheckpoint.title} • {selectedCheckpoint.km} km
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
                Faltam {Math.max(0, Number((selectedCheckpoint.km - (myStanding?.totalKm ?? 0)).toFixed(1)))} km
              </span>
            )}
          </div>
        ) : (
          <p className="text-center text-[10px] text-[#556B63]">
            Toque em qualquer marco da trilha para ver detalhes. Cada corrida concluída faz seu avatar avançar no mapa!
          </p>
        )}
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
            {route.totalKm} km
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
    </div>
  );
}
