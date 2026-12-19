'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AthleteJourneyConfig, AthleteProfile, GuildRole, Workout } from '@/types';
import {
  BOOK_JOURNEY_ROUTES,
  buildSmoothSvgPath,
  DEFAULT_JOURNEY_ROUTE_ID,
  DEFAULT_JOURNEY_START_DATE,
  DISTANCE_ACHIEVEMENTS,
  FULL_TRILOGY_ROUTE,
  getBookProgressForTotalKm,
  getFullMapKmFromTrilogyKm,
  getFullTrilogyAchievements,
  getGuildRoleOption,
  getJourneyRouteById,
  getMiddleEarthAvatarById,
  getMidpointAchievementsForRoute,
  getRouteAllAchievements,
  getRoutePolyline,
  GUILD_ROLE_OPTIONS,
  JourneyAchievement,
  JourneyCheckpoint,
  MIDDLE_EARTH_AVATARS,
  MiddleEarthAvatarOption,
  sampleRouteAtKm,
  TRILOGY_BOOKS_TOTAL_KM,
} from '@/lib/journeyData';
import { formatIsoDateLocal } from '@/lib/weekUtils';
import { shareJourneyCard } from '@/lib/shareCard';
import { ThirdPersonJourneyModal } from './ThirdPersonJourneyModal';
import {
  Award,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Eye,
  Flag,
  Lock,
  LogOut,
  Map as MapIcon,
  MapPin,
  Maximize2,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

export interface JourneyParticipant {
  id: string;
  name: string;
  avatarUrl: string;
  journeyAvatarId?: string;
  journeyAvatarName?: string;
  journeyGroupCode?: string;
  journeyGroupName?: string;
  journeyGroupRole?: GuildRole;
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
  displayLabel: string;
  avatarUrl: string;
  journeyAvatar?: MiddleEarthAvatarOption;
  guildRole?: GuildRole;
  isCurrentUser: boolean;
  /** Quilometragem dentro do Livro selecionado (sequencial) */
  totalKm: number;
  /** Quilometragem total acumulada na trilogia desde startedAt */
  rawTotalKm: number;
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
  const activeAvatarId = athlete.paceZones.journey?.avatarId;
  const activeAvatarName = athlete.paceZones.journey?.avatarName || '';
  const activeGroupCode = athlete.paceZones.journey?.groupCode?.trim().toUpperCase() || '';
  const activeGroupName = athlete.paceZones.journey?.groupName?.trim() || '';
  const activeGroupRole: GuildRole = athlete.paceZones.journey?.groupRole || 'lider';
  const activeGroupRoleOpt = getGuildRoleOption(activeGroupRole);
  const activeAvatar = getMiddleEarthAvatarById(activeAvatarId);
  const route = getJourneyRouteById(activeRouteId);

  const MIN_MAP_SCALE = 1;
  const MAX_MAP_SCALE = 2.5;

  const [selectedCheckpoint, setSelectedCheckpoint] = useState<JourneyCheckpoint | null>(null);
  const [selectedAchievement, setSelectedAchievement] = useState<JourneyAchievement | null>(null);
  const [thirdPersonFocus, setThirdPersonFocus] = useState<{
    open: boolean;
    achievement: JourneyAchievement | null;
  }>({ open: false, achievement: null });
  const [journeySubTab, setJourneySubTab] = useState<'map' | 'medals'>('map');
  const [achievementTab, setAchievementTab] = useState<'midpoint' | 'trilogy' | 'distance'>('midpoint');
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [draftAvatarId, setDraftAvatarId] = useState<string>(activeAvatarId || 'elf_m');
  const [draftAvatarName, setDraftAvatarName] = useState<string>(activeAvatarName);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [groupModalTab, setGroupModalTab] = useState<'create' | 'join'>('create');
  const [draftGroupName, setDraftGroupName] = useState('');
  const [editGuildName, setEditGuildName] = useState(activeGroupName);
  const [editGuildRole, setEditGuildRole] = useState<GuildRole>(activeGroupRole);
  const [draftJoinCode, setDraftJoinCode] = useState('');
  const [groupFeedback, setGroupFeedback] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [animFactor, setAnimFactor] = useState(0);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);
  const [isFullTrilogyModalOpen, setIsFullTrilogyModalOpen] = useState(false);
  const [mapScale, setMapScale] = useState(1);
  const [mapTranslate, setMapTranslate] = useState({ x: 0, y: 0 });
  const [isSharing, setIsSharing] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const fullscreenHistoryPushedRef = useRef(false);
  const mapStageRef = useRef<HTMLDivElement | null>(null);
  const inlineSvgRef = useRef<SVGSVGElement | null>(null);
  const fullTrilogySvgRef = useRef<SVGSVGElement | null>(null);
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

  // Filtra participantes do mapa e ranking: só exibe amigos do MESMO grupo (ou apenas você se não estiver em grupo)
  const participants = useMemo(() => {
    const map = new Map<string, JourneyParticipant>();
    if (activeGroupCode) {
      allAthletes.forEach((a) => {
        if (a.journeyGroupCode?.trim().toUpperCase() === activeGroupCode) {
          map.set(a.id, a);
        }
      });
    }
    map.set(athlete.id, {
      id: athlete.id,
      name: athlete.name,
      avatarUrl: athlete.avatarUrl,
      journeyAvatarId: athlete.paceZones.journey?.avatarId,
      journeyAvatarName: athlete.paceZones.journey?.avatarName,
      journeyGroupCode: activeGroupCode || undefined,
      journeyGroupName: activeGroupName || undefined,
      journeyGroupRole: activeGroupCode ? activeGroupRole : undefined,
    });
    return Array.from(map.values());
  }, [athlete, allAthletes, activeGroupCode, activeGroupName, activeGroupRole]);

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

        const rawTotalKm = Number(completedKm.toFixed(2));
        const bookProg = getBookProgressForTotalKm(route.id, rawTotalKm);
        const totalKm = bookProg.bookKm;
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
        const journeyAvatar = getMiddleEarthAvatarById(p.journeyAvatarId);
        const customLabel = p.journeyAvatarName?.trim();
        const isCurrentUser = p.id === athlete.id;
        return {
          id: p.id,
          name: p.name,
          firstName,
          displayLabel: customLabel || (isCurrentUser ? 'Você' : firstName),
          avatarUrl: p.avatarUrl,
          journeyAvatar,
          guildRole: p.journeyGroupRole,
          isCurrentUser,
          totalKm,
          rawTotalKm,
          progress01,
          pct,
          currentCheckpoint: currentCp,
          nextCheckpoint: nextCp,
        };
      })
      .sort((a, b) => b.rawTotalKm - a.rawTotalKm);
  }, [participants, workouts, startedAt, route, athlete.id]);

  const myStanding =
    standings.find((s) => s.isCurrentUser) ||
    standings[0];

  const svgPathD = useMemo(() => buildSmoothSvgPath(getRoutePolyline(route)), [route]);
  const fullTrilogyPathD = useMemo(
    () => buildSmoothSvgPath(getRoutePolyline(FULL_TRILOGY_ROUTE)),
    []
  );
  const myTrailProgress01 = useMemo(
    () => sampleRouteAtKm(route, myStanding?.totalKm ?? 0).pathFraction,
    [route, myStanding?.totalKm]
  );
  const routeMidpointAchievements = useMemo(
    () => getMidpointAchievementsForRoute(route.id),
    [route.id]
  );
  const routeAllAchievements = useMemo(
    () => getRouteAllAchievements(route),
    [route]
  );
  const trilogyAchievements = useMemo(() => getFullTrilogyAchievements(), []);
  const myTotalKm = myStanding?.totalKm ?? 0;
  const myRawTotalKm = myStanding?.rawTotalKm ?? 0;
  const myBookProgress = useMemo(
    () => getBookProgressForTotalKm(route.id, myRawTotalKm),
    [route.id, myRawTotalKm]
  );
  const unlockedRouteAchCount = routeAllAchievements.filter((a) => myTotalKm >= a.km).length;
  const unlockedTrilogyCount = trilogyAchievements.filter((a) => myRawTotalKm >= a.km).length;
  const unlockedDistanceCount = DISTANCE_ACHIEVEMENTS.filter((a) => myRawTotalKm >= a.km).length;
  const totalAchievementsCount =
    routeAllAchievements.length + trilogyAchievements.length + DISTANCE_ACHIEVEMENTS.length;
  const totalUnlockedAchievements =
    unlockedRouteAchCount + unlockedTrilogyCount + unlockedDistanceCount;

  const persistJourneyPatch = (patch: Partial<AthleteJourneyConfig>) => {
    if (!onUpdateJourney) return;
    onUpdateJourney({
      routeId: patch.routeId ?? activeRouteId,
      startedAt: patch.startedAt ?? startedAt,
      avatarId: 'avatarId' in patch ? patch.avatarId : activeAvatarId,
      avatarName: 'avatarName' in patch ? patch.avatarName : activeAvatarName || undefined,
      groupCode: 'groupCode' in patch ? patch.groupCode : activeGroupCode || undefined,
      groupName: 'groupName' in patch ? patch.groupName : activeGroupName || undefined,
      groupRole: 'groupRole' in patch ? patch.groupRole : athlete.paceZones.journey?.groupRole,
      bio: 'bio' in patch ? patch.bio : athlete.paceZones.journey?.bio,
    });
  };

  const handleSelectRoute = (nextRouteId: string) => {
    setSelectedCheckpoint(null);
    persistJourneyPatch({ routeId: nextRouteId });
  };

  const handleToggleStartDate = () => {
    const todayIso = formatIsoDateLocal(new Date());
    const nextDate =
      startedAt === DEFAULT_JOURNEY_START_DATE ? todayIso : DEFAULT_JOURNEY_START_DATE;
    persistJourneyPatch({ startedAt: nextDate });
  };

  const handleOpenAvatarModal = () => {
    setDraftAvatarId(activeAvatarId || 'elf_m');
    setDraftAvatarName(activeAvatarName);
    setIsAvatarModalOpen(true);
  };

  const handleSaveAvatar = (avatarIdToSave?: string) => {
    const trimmedName = draftAvatarName.trim();
    persistJourneyPatch({
      avatarId: avatarIdToSave,
      avatarName: avatarIdToSave ? trimmedName || undefined : undefined,
    });
    setIsAvatarModalOpen(false);
  };

  const generateGroupCode = (name: string) => {
    const cleanPrefix = name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z]/g, '')
      .toUpperCase()
      .slice(0, 4);
    const prefix = cleanPrefix.length >= 3 ? cleanPrefix : 'ANEL';
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 4; i += 1) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    return `${prefix}-${suffix}`;
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = draftGroupName.trim() || 'Sociedade do Anel';
    const code = generateGroupCode(cleanName);
    persistJourneyPatch({ groupCode: code, groupName: cleanName, groupRole: 'lider' });
    setEditGuildName(cleanName);
    setEditGuildRole('lider');
    setDraftGroupName('');
    setGroupFeedback(`Guilda "${cleanName}" criada! Você é o 👑 Líder.`);
  };

  const handleSaveGuildOptions = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = editGuildName.trim() || activeGroupName || 'Sociedade do Anel';
    persistJourneyPatch({
      groupName: cleanName,
      groupRole: editGuildRole,
    });
    const roleOpt = getGuildRoleOption(editGuildRole);
    setGroupFeedback(`Guilda atualizada: "${cleanName}" (${roleOpt.emoji} ${roleOpt.label})!`);
  };

  const handleJoinGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedCode = draftJoinCode.trim().toUpperCase().replace(/\s+/g, '');
    if (normalizedCode.length < 4) {
      setGroupFeedback('Digite um código de convite válido (ex: ANEL-4K8P).');
      return;
    }
    const existingMember = allAthletes.find(
      (a) => a.journeyGroupCode?.trim().toUpperCase() === normalizedCode
    );
    const resolvedName = existingMember?.journeyGroupName || `Guilda ${normalizedCode}`;
    persistJourneyPatch({ groupCode: normalizedCode, groupName: resolvedName, groupRole: 'membro' });
    setEditGuildName(resolvedName);
    setEditGuildRole('membro');
    setDraftJoinCode('');
    setGroupFeedback(`Você entrou na guilda "${resolvedName}"!`);
    setTimeout(() => {
      setIsGroupModalOpen(false);
      setGroupFeedback(null);
    }, 1100);
  };

  const handleLeaveGroup = () => {
    if (!window.confirm('Sair desta guilda? Você voltará a ver apenas o seu próprio bonequinho no mapa.')) {
      return;
    }
    persistJourneyPatch({ groupCode: undefined, groupName: undefined, groupRole: undefined });
    setGroupFeedback(null);
    setIsGroupModalOpen(false);
  };

  const buildGroupInviteDetails = (code: string, name: string) => {
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://corredor-three.vercel.app';
    const inviteUrl = `${origin}/?grupo=${encodeURIComponent(code)}&nome=${encodeURIComponent(name)}`;
    const inviteText = `Bora correr comigo na Terra-Média no PassoLargo! 🏃‍♂️🗺️\nEntre no meu grupo "${name}" pelo link:\n${inviteUrl}\nOu use o código: ${code}`;
    return { inviteUrl, inviteText };
  };

  const handleInviteFriends = async () => {
    if (!activeGroupCode) return;
    const gName = activeGroupName || `Grupo ${activeGroupCode}`;
    const { inviteUrl, inviteText } = buildGroupInviteDetails(activeGroupCode, gName);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Convite PassoLargo • ${gName}`,
          text: inviteText,
          url: inviteUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(inviteText);
        setCopiedInvite(true);
        setGroupFeedback('Link e código de convite copiados! Cole no WhatsApp para convidar seus amigos.');
        setTimeout(() => setCopiedInvite(false), 2500);
        return;
      } catch {
        // fallback abaixo
      }
    }

    setGroupFeedback(`Código do grupo: ${activeGroupCode}`);
  };

  const formatBrDate = (iso: string) => {
    const parts = iso.slice(0, 10).split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
  };

  const remainingToNext =
    myStanding?.nextCheckpoint
      ? Math.max(0, Number((myStanding.nextCheckpoint.km - myStanding.totalKm).toFixed(1)))
      : 0;

  const handleShareJourney = async () => {
    if (!myStanding || isSharing) return;
    setIsSharing(true);
    setShareToast(null);
    try {
      const result = await shareJourneyCard({
        routeName: route.name,
        eraTag: route.eraTag,
        athleteName: athlete.name,
        completedKm: myStanding.totalKm,
        totalKm: route.totalKm,
        pct: myStanding.pct,
        currentCheckpointTitle: myStanding.currentCheckpoint.title,
        nextCheckpointTitle: myStanding.nextCheckpoint?.title,
        remainingToNextKm: remainingToNext,
        svgElement: inlineSvgRef.current,
      });
      if (result === 'downloaded') {
        setShareToast('Card PNG salvo! Pronto para postar no Instagram, X ou WhatsApp.');
        setTimeout(() => setShareToast(null), 4000);
      }
    } catch (err) {
      // Ignora cancelamento do usuário no menu nativo de compartilhamento
      if (err instanceof Error && err.name !== 'AbortError') {
        setShareToast('Não foi possível gerar o card agora.');
        setTimeout(() => setShareToast(null), 3500);
      }
    } finally {
      setIsSharing(false);
    }
  };

  const renderMapSvg = (idPrefix: 'inline' | 'full', isFull: boolean) => {
    const shadowId = `${idPrefix}-pinShadow`;

    return (
      <svg
        ref={!isFull ? inlineSvgRef : undefined}
        viewBox="0 0 360 640"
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
          <filter id={shadowId} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#1C1917" floodOpacity="0.45" />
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

        {/* Mapa Ilustrado em Pixel Art 32 bits (9:16 completo sem cortes) */}
        <image
          href={route.backgroundImage}
          x="0"
          y="0"
          width="360"
          height="640"
          preserveAspectRatio="xMidYMid slice"
          style={{ imageRendering: 'pixelated' }}
        />

        {/* Vinheta sutil para destacar a trilha e os textos */}
        <rect width="360" height="640" fill="#0C0A09" opacity="0.14" />

        {/* Moldura retrô RPG 32 bits */}
        <rect
          x="4"
          y="4"
          width="352"
          height="632"
          rx="8"
          fill="none"
          stroke="#1C1917"
          strokeWidth="4"
          opacity="0.75"
        />
        <rect
          x="8"
          y="8"
          width="344"
          height="624"
          rx="5"
          fill="none"
          stroke="#FDE68A"
          strokeWidth="1.4"
          opacity="0.8"
        />

        {/* Título Cartográfico RPG no rodapé */}
        <text
          x="180"
          y="625"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="900"
          letterSpacing="2.2"
          fill="#FEF3C7"
          stroke="#1C1917"
          strokeWidth="3.2"
          paintOrder="stroke"
        >
          TERRA-MÉDIA 32-BIT • {route.eraTag.toUpperCase()}
        </text>

        {/* Trilha da jornada alinhada às estradas do mapa 32 bits */}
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

        {/* Trilha conquistada (esmeralda brilhante estilo 32-bit) */}
        <path
          d={svgPathD}
          fill="none"
          stroke="#10B981"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - myTrailProgress01 * 100 * animFactor}
          style={{ transition: 'stroke-dashoffset 1100ms cubic-bezier(0.22, 1, 0.36, 1)' }}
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
          strokeDashoffset={100 - myTrailProgress01 * 100 * animFactor}
          style={{ transition: 'stroke-dashoffset 1100ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Estrelas clicáveis das conquistas secretas entre marcos */}
        {routeMidpointAchievements.map((ach) => {
          const pt = sampleRouteAtKm(route, ach.km).point;
          const unlocked = myTotalKm >= ach.km;
          const isSelected = selectedAchievement?.id === ach.id;

          return (
            <g
              key={`${idPrefix}-ach-${ach.id}`}
              transform={`translate(${pt.x}, ${pt.y})`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedCheckpoint(null);
                setSelectedAchievement(ach);
              }}
              className="cursor-pointer"
            >
              {/* Área de toque generosa */}
              <circle cx="0" cy="0" r="14" fill="transparent" />
              <g filter={`url(#${shadowId})`} transform={isSelected ? 'scale(1.22)' : 'scale(1)'}>
                <circle
                  cx="0"
                  cy="0"
                  r="7.5"
                  fill={unlocked ? '#F59E0B' : '#1C1917'}
                  fillOpacity={unlocked ? 0.96 : 0.72}
                  stroke={unlocked ? '#FEF3C7' : '#D6D3D1'}
                  strokeWidth="1.6"
                />
                {/* Estrela dourada 5 pontas */}
                <polygon
                  points="0,-4.5 1.3,-1.4 4.6,-1.4 2,0.7 3,3.9 0,2 -3,3.9 -2,0.7 -4.6,-1.4 -1.3,-1.4"
                  fill={unlocked ? '#FFFFFF' : '#FDE68A'}
                  opacity={unlocked ? 1 : 0.7}
                />
              </g>
            </g>
          );
        })}

        {/* Pinos de localização clicáveis sobre os pontos reais do mapa */}
        {route.checkpoints.map((cp) => {
          const pt = cp.point;
          const unlocked = (myStanding?.totalKm ?? 0) >= cp.km;
          const isFinish = cp.km === route.totalKm;
          const isVolcano = cp.icon === 'volcano';
          const isSelected = selectedCheckpoint?.km === cp.km;
          const pinScale = isSelected ? 1.24 : isFinish ? 1.14 : 0.96;
          const pinFill = isVolcano
            ? unlocked
              ? '#EA580C'
              : '#DC2626'
            : unlocked
              ? '#059669'
              : '#D97706';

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
              {/* Área de toque invisível generosa para facilitar clique no celular */}
              <circle cx="0" cy="-14" r="18" fill="transparent" />

              {/* Sombra de contato na ponta do pino */}
              <ellipse cx="0" cy="1" rx="5.5" ry="2.2" fill="#0C0A09" opacity="0.45" />

              {/* Ícone clássico de pino de localização */}
              <g transform={`scale(${pinScale})`} filter={`url(#${shadowId})`}>
                <path
                  d="M 0 0 C -6 -7 -10.5 -12.5 -10.5 -18.5 A 10.5 10.5 0 1 1 10.5 -18.5 C 10.5 -12.5 6 -7 0 0 Z"
                  fill={pinFill}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <circle cx="0" cy="-18.5" r="3.8" fill="#FFFFFF" />
              </g>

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
                      fontSize="9.2"
                      fontWeight="900"
                      fill="#FFFFFF"
                      stroke="#1C1917"
                      strokeWidth="3.8"
                      paintOrder="stroke"
                    >
                      {cp.mapLabel}
                    </text>
                    <text
                      x="0"
                      y="10"
                      textAnchor={anchor}
                      fontSize="7.8"
                      fontWeight="900"
                      fill={unlocked ? '#6EE7B7' : '#FDE68A'}
                      stroke="#1C1917"
                      strokeWidth="3.2"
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
          const animatedKm = runner.totalKm * animFactor;
          const basePt = sampleRouteAtKm(route, animatedKm).point;
          const spreadOffset =
            standings.length > 1
              ? (idx - (standings.length - 1) / 2) * 18
              : 0;
          const px = Math.max(28, Math.min(332, basePt.x + spreadOffset));
          const py = Math.max(36, Math.min(606, basePt.y - 22));
          const safeClipId = `${idPrefix}-avatar-clip-${runner.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

          return (
            <g
              key={`${idPrefix}-runner-${runner.id}`}
              style={{
                transform: `translate(${px}px, ${py}px)`,
                transition: 'transform 1100ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              filter={`url(#${shadowId})`}
              className={runner.isCurrentUser ? 'cursor-pointer' : undefined}
              onClick={
                runner.isCurrentUser
                  ? (e) => {
                      e.stopPropagation();
                      setThirdPersonFocus({ open: true, achievement: null });
                    }
                  : undefined
              }
            >
              {runner.isCurrentUser && (
                <title>Toque no seu personagem para ver a paisagem em 3ª pessoa</title>
              )}
              {runner.journeyAvatar ? (
                <>
                  {/* Sombra escura natural sob os pés do personagem */}
                  <ellipse cx="0" cy="20" rx="11" ry="3.2" fill="#0C0A09" opacity="0.45" />
                  <image
                    href={`${runner.journeyAvatar.imageUrl}?v=3`}
                    x="-22"
                    y="-22"
                    width="44"
                    height="44"
                    preserveAspectRatio="xMidYMid meet"
                  />
                </>
              ) : (
                <>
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
                </>
              )}

              {/* Nome + km acima do avatar para não tampar o marco abaixo */}
              <rect
                x="-38"
                y={runner.journeyAvatar ? '-35' : '-31'}
                width="76"
                height="13.5"
                rx="6.75"
                fill={runner.isCurrentUser ? '#064E3B' : '#0369A1'}
                opacity="0.94"
              />
              <text
                x="0"
                y={runner.journeyAvatar ? '-25.8' : '-21.8'}
                textAnchor="middle"
                fontSize="7.6"
                fontWeight="800"
                fill="#FFFFFF"
              >
                {runner.displayLabel.slice(0, 8)} • {runner.totalKm.toFixed(1)}k
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Sub-abas da Terra-Média: Mapa | Medalhas */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#DCE7E2] bg-white p-1.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <button
          type="button"
          onClick={() => setJourneySubTab('map')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition-all ${
            journeySubTab === 'map'
              ? 'bg-[#064E3B] text-white shadow-xs'
              : 'text-[#556B63] hover:bg-[#F6FAF8] hover:text-[#142620]'
          }`}
        >
          <Compass className="h-4 w-4" />
          Mapa
        </button>
        <button
          type="button"
          onClick={() => setJourneySubTab('medals')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition-all ${
            journeySubTab === 'medals'
              ? 'bg-[#064E3B] text-white shadow-xs'
              : 'text-[#556B63] hover:bg-[#F6FAF8] hover:text-[#142620]'
          }`}
        >
          <Award className="h-4 w-4 text-amber-400" />
          Medalhas
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
              journeySubTab === 'medals'
                ? 'bg-white/20 text-white'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            {totalUnlockedAchievements}/{totalAchievementsCount}
          </span>
        </button>
      </div>

      {journeySubTab === 'map' ? (
        <>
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

        {/* Cartão de Avatar 32-bit na Terra-Média */}
        {onUpdateJourney && (
          <button
            type="button"
            onClick={handleOpenAvatarModal}
            className="w-full flex items-center justify-between gap-2.5 rounded-lg border border-[#059669]/30 bg-gradient-to-r from-[#ECFDF5] to-[#FBF6E8] hover:border-[#059669] px-3 py-2 text-left transition-all active:scale-[0.99]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#DCE7E2] bg-white shadow-xs shrink-0 overflow-hidden p-0.5">
                {activeAvatar ? (
                  <img
                    src={activeAvatar.imageUrl}
                    alt={activeAvatar.label}
                    className="h-10 w-10 object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                ) : (
                  <img
                    src="/maps/avatars/elf_m.png"
                    alt="Criar Avatar 32-bit"
                    className="h-10 w-10 object-contain opacity-80"
                    style={{ imageRendering: 'pixelated' }}
                  />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-[#142620] truncate">
                  {activeAvatar
                    ? `${activeAvatarName || activeAvatar.label} • ${activeAvatar.title}`
                    : 'Criar seu Avatar 32-bit na Terra-Média'}
                </p>
                <p className="text-[10px] text-[#556B63] truncate">
                  {activeAvatar
                    ? 'Toque para trocar de personagem (Elfo, Anão, Hobbit, Mago...)'
                    : 'Escolha entre Elfo, Anão, Humano, Hobbit ou Mago para andar no mapa'}
                </p>
              </div>
            </div>
            <span className="rounded-md bg-[#059669] px-2.5 py-1 text-[10px] font-extrabold text-white shrink-0">
              {activeAvatar ? 'Trocar' : 'Criar'}
            </span>
          </button>
        )}

        {/* Cartão de Grupo na Terra-Média (só exibe no mapa amigos do mesmo grupo) */}
        {onUpdateJourney && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] px-3 py-2">
            <button
              type="button"
              onClick={() => {
                setGroupFeedback(null);
                setEditGuildName(activeGroupName || 'Sociedade do Anel');
                setEditGuildRole(activeGroupRole);
                setGroupModalTab('create');
                setIsGroupModalOpen(true);
              }}
              className="flex items-center gap-2 min-w-0 text-left flex-1"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#064E3B] text-emerald-300 shrink-0">
                <Users className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-[#142620] truncate">
                  {activeGroupCode
                    ? `${activeGroupName || 'Minha Guilda'} • ${activeGroupRoleOpt.emoji} ${activeGroupRoleOpt.label}`
                    : 'Guilda na Terra-Média (Privada)'}
                </p>
                <p className="text-[10px] text-[#556B63] truncate">
                  {activeGroupCode
                    ? `${activeGroupCode} • ${standings.length} ${standings.length === 1 ? 'membro' : 'membros'} no mapa`
                    : 'Crie uma guilda e convide amigos para correrem juntos no mapa'}
                </p>
              </div>
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              {activeGroupCode ? (
                <>
                  <button
                    type="button"
                    onClick={() => void handleInviteFriends()}
                    className="inline-flex items-center gap-1 rounded-md bg-[#059669] hover:bg-[#047857] px-2.5 py-1.5 text-[10px] font-extrabold text-white transition-colors"
                    title="Compartilhar convite da guilda"
                  >
                    {copiedInvite ? <Check className="h-3 w-3" /> : <UserPlus className="h-3 w-3" />}
                    {copiedInvite ? 'Copiado' : 'Convidar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGroupFeedback(null);
                      setEditGuildName(activeGroupName || 'Sociedade do Anel');
                      setEditGuildRole(activeGroupRole);
                      setGroupModalTab('create');
                      setIsGroupModalOpen(true);
                    }}
                    className="rounded-md border border-[#DCE7E2] bg-white hover:border-[#059669]/40 px-2 py-1.5 text-[10px] font-bold text-[#556B63] transition-colors"
                  >
                    Opções
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setGroupFeedback(null);
                    setGroupModalTab('create');
                    setIsGroupModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-[#064E3B] hover:bg-[#047857] px-2.5 py-1.5 text-[10px] font-extrabold text-white transition-colors"
                >
                  <UserPlus className="h-3 w-3" />
                  Guilda
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5">
          {BOOK_JOURNEY_ROUTES.map((r) => {
            const active = r.id === route.id;
            const prog = getBookProgressForTotalKm(r.id, myRawTotalKm);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleSelectRoute(r.id)}
                className={`rounded-lg border px-2 py-2 text-center transition-all ${
                  active
                    ? 'bg-[#059669] text-white border-[#059669] shadow-xs'
                    : prog.unlocked
                      ? 'bg-[#F6FAF8] text-[#142620] border-[#DCE7E2] hover:border-[#059669]/40'
                      : 'bg-slate-50 text-[#556B63] border-[#DCE7E2] hover:border-amber-300'
                }`}
              >
                <span className="flex items-center justify-center gap-1 text-[10px] font-extrabold leading-tight">
                  {prog.completed ? (
                    <Check className="h-3 w-3 shrink-0" />
                  ) : !prog.unlocked ? (
                    <Lock className="h-2.5 w-2.5 shrink-0 opacity-75" />
                  ) : null}
                  <span className="truncate">{r.shortName}</span>
                </span>
                <span
                  className={`block text-[9px] font-bold mt-0.5 tabular-nums ${
                    active ? 'text-emerald-100' : 'text-[#556B63]'
                  }`}
                >
                  {r.totalKm.toLocaleString('pt-BR')} km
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
              {!myBookProgress.unlocked ? (
                <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                  <Lock className="h-3 w-3 shrink-0" />
                  Faltam <strong className="text-amber-950">{myBookProgress.unlockRemainingKm.toLocaleString('pt-BR')} km</strong> acumulados para desbloquear este livro
                </span>
              ) : myStanding.pct >= 100 ? (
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
      <div className="rounded-xl border border-[#DCE7E2] bg-white p-3 lg:p-4 shadow-[0_2px_8px_rgba(6,78,59,0.06)] space-y-2.5 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start lg:space-y-0">
        <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-2.5">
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

          {/* Botão no canto superior esquerdo: visualizar Mapa Completo da Trilogia */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsFullTrilogyModalOpen(true);
            }}
            className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-[#064E3B]/85 hover:bg-[#064E3B] px-2.5 py-1 text-[10px] font-bold text-white shadow-md backdrop-blur-xs transition-transform active:scale-95"
            aria-label="Visualizar mapa completo da trilogia"
            title="Visualizar o mapa completo de Bolsão a Mordor"
          >
            <MapIcon className="h-3 w-3 text-amber-300" />
            Mapa completo
          </button>

          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleShareJourney();
              }}
              disabled={isSharing}
              className="inline-flex items-center gap-1 rounded-full bg-[#059669]/92 hover:bg-[#047857] disabled:opacity-60 px-2.5 py-1 text-[10px] font-bold text-white shadow-md backdrop-blur-xs transition-transform active:scale-95"
              aria-label="Compartilhar jornada no Instagram, X ou WhatsApp"
            >
              <Share2 className="h-3 w-3" />
              {isSharing ? 'Gerando...' : 'Compartilhar'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMapFullscreen(true);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[#064E3B]/85 hover:bg-[#064E3B] px-2.5 py-1 text-[10px] font-bold text-white shadow-md backdrop-blur-xs transition-transform active:scale-95"
              aria-label="Abrir mapa em tela cheia"
            >
              <Maximize2 className="h-3 w-3" />
              Tela cheia
            </button>
          </div>
        </div>

        {shareToast && (
          <div className="rounded-lg border border-[#059669]/30 bg-[#ECFDF5] px-3 py-2 text-[11px] font-semibold text-[#064E3B] text-center">
            {shareToast}
          </div>
        )}

        <p className="text-center text-[10px] text-[#556B63]">
          Toque no seu personagem para ver a paisagem em 3ª pessoa, nos pinos/estrelas para ver as histórias dos livros ou no mapa para tela cheia.
        </p>
        </div>

        <div className="lg:col-span-6 space-y-3">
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
      </div>

      {/* Ranking Compartilhado dos Amigos na Rota */}
      <div className="rounded-xl border border-[#DCE7E2] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#556B63] flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#059669]" />
            {activeGroupCode
              ? `${activeGroupName || 'Grupo'} (${standings.length})`
              : `Sua Jornada (${standings.length})`}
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
                  <div className="h-8 w-8 rounded-full border border-[#DCE7E2] bg-[#FBF6E8] flex items-center justify-center overflow-hidden shrink-0">
                    <img
                      src={runner.journeyAvatar ? runner.journeyAvatar.imageUrl : runner.avatarUrl}
                      alt={runner.name}
                      className={
                        runner.journeyAvatar
                          ? 'h-7 w-7 object-contain'
                          : 'h-8 w-8 object-cover'
                      }
                      style={runner.journeyAvatar ? { imageRendering: 'pixelated' } : undefined}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#142620] truncate">
                      {runner.name} {runner.isCurrentUser ? '(Você)' : ''}
                      {activeGroupCode && runner.guildRole
                        ? ` • ${getGuildRoleOption(runner.guildRole).emoji} ${getGuildRoleOption(runner.guildRole).label}`
                        : ''}
                      {runner.journeyAvatar ? ` • ${runner.journeyAvatar.label}` : ''}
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
        </>
      ) : (
        /* ABA MEDALHAS: TODAS AS CONQUISTAS DA TERRA-MÉDIA */
        <div className="space-y-3.5">
          {/* Resumo da Sala de Medalhas + Seletor de Rota */}
          <div className="rounded-xl border border-amber-200/90 bg-gradient-to-br from-[#FEFCE8] via-white to-[#ECFDF5]/60 p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 border border-amber-300 text-amber-700 shrink-0">
                  <Trophy className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-[#142620] truncate">
                    Medalhas &amp; Conquistas
                  </h3>
                  <p className="text-[11px] font-semibold text-[#556B63] truncate">
                    {route.name} • {myTotalKm.toFixed(1)} km neste livro ({myRawTotalKm.toFixed(1)} km totais)
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-1 text-xs font-black text-amber-900 tabular-nums shrink-0">
                {totalUnlockedAchievements}/{totalAchievementsCount}
              </span>
            </div>

            {/* Barra de progresso total de conquistas */}
            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-[#DCE7E2] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-[#059669] transition-all duration-700"
                  style={{
                    width: `${
                      totalAchievementsCount > 0
                        ? Math.round((totalUnlockedAchievements / totalAchievementsCount) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-semibold text-[#556B63]">
                <span>Medalha final da rota: <strong className="text-[#064E3B]">{route.medalTitle}</strong></span>
                <span className="font-black text-[#142620] tabular-nums">
                  {totalAchievementsCount > 0
                    ? Math.round((totalUnlockedAchievements / totalAchievementsCount) * 100)
                    : 0}%
                </span>
              </div>
            </div>

            {/* Trocar livro para consultar medalhas de outros mapas */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {BOOK_JOURNEY_ROUTES.map((r) => {
                const isSelected = r.id === route.id;
                const prog = getBookProgressForTotalKm(r.id, myRawTotalKm);
                return (
                  <button
                    key={`medals-route-${r.id}`}
                    type="button"
                    onClick={() => handleSelectRoute(r.id)}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-extrabold transition-all truncate ${
                      isSelected
                        ? 'border-[#059669] bg-[#059669] text-white shadow-xs'
                        : 'border-[#DCE7E2] bg-white text-[#556B63] hover:border-[#059669]/40 hover:text-[#142620]'
                    }`}
                  >
                    {!prog.unlocked && <Lock className="h-2.5 w-2.5 shrink-0 opacity-75" />}
                    <span className="truncate">{r.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lista completa de Conquistas (Desta Rota | Trilogia | Por Distância) */}
          <div className="rounded-xl border border-[#DCE7E2] bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-amber-200 bg-[#FEFCE8]/60 p-1">
              <button
                type="button"
                onClick={() => setAchievementTab('midpoint')}
                className={`rounded-md py-1.5 text-[10px] font-extrabold transition-colors ${
                  achievementTab === 'midpoint'
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-[#556B63] hover:text-[#142620]'
                }`}
              >
                Desta Rota ({unlockedRouteAchCount}/{routeAllAchievements.length})
              </button>
              <button
                type="button"
                onClick={() => setAchievementTab('trilogy')}
                className={`rounded-md py-1.5 text-[10px] font-extrabold transition-colors ${
                  achievementTab === 'trilogy'
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-[#556B63] hover:text-[#142620]'
                }`}
              >
                Trilogia ({unlockedTrilogyCount}/{trilogyAchievements.length})
              </button>
              <button
                type="button"
                onClick={() => setAchievementTab('distance')}
                className={`rounded-md py-1.5 text-[10px] font-extrabold transition-colors ${
                  achievementTab === 'distance'
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-[#556B63] hover:text-[#142620]'
                }`}
              >
                Distância ({unlockedDistanceCount}/{DISTANCE_ACHIEVEMENTS.length})
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {(achievementTab === 'midpoint'
                ? routeAllAchievements
                : achievementTab === 'trilogy'
                  ? trilogyAchievements
                  : DISTANCE_ACHIEVEMENTS
              ).map((ach) => {
                const effectiveKm =
                  ach.category === 'distance' || ach.category === 'trilogy'
                    ? myRawTotalKm
                    : myTotalKm;
                const unlocked = effectiveKm >= ach.km;
                const pctAch = Math.min(100, Math.round((effectiveKm / ach.km) * 100));
                const remaining = Math.max(0, Number((ach.km - effectiveKm).toFixed(1)));
                const tierCls =
                  ach.tier === 'legendary'
                    ? 'bg-purple-100 text-purple-800 border-purple-200'
                    : ach.tier === 'gold'
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : ach.tier === 'silver'
                        ? 'bg-slate-100 text-slate-700 border-slate-200'
                        : 'bg-orange-50 text-orange-800 border-orange-200';
                const tierLabel =
                  ach.tier === 'legendary'
                    ? 'Lendária'
                    : ach.tier === 'gold'
                      ? 'Ouro'
                      : ach.tier === 'silver'
                        ? 'Prata'
                        : 'Bronze';

                return (
                  <button
                    key={ach.id}
                    type="button"
                    onClick={() => {
                      setSelectedCheckpoint(null);
                      setSelectedAchievement(ach);
                    }}
                    className={`w-full rounded-xl border p-2.5 text-left transition-all ${
                      unlocked
                        ? 'border-[#059669]/40 bg-[#ECFDF5]/70 hover:border-[#059669]'
                        : 'border-[#DCE7E2] bg-[#F6FAF8]/50 hover:border-amber-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg shrink-0 border overflow-hidden p-0.5 ${
                            unlocked
                              ? 'bg-amber-100 border-amber-300 shadow-xs'
                              : 'bg-slate-100 border-slate-200 grayscale opacity-70'
                          }`}
                        >
                          {ach.imageUrl ? (
                            <img
                              src={ach.imageUrl}
                              alt={ach.title}
                              className="h-8 w-8 object-contain"
                            />
                          ) : (
                            ach.badgeEmoji
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-extrabold text-[#142620] truncate">
                              {ach.title}
                            </p>
                            <span
                              className={`rounded-full border px-1.5 py-0 text-[8px] font-extrabold uppercase ${tierCls}`}
                            >
                              {tierLabel}
                            </span>
                          </div>
                          <p className="text-[10px] text-[#556B63] truncate">
                            {ach.betweenLabel ? `${ach.betweenLabel} • ` : ''}
                            {ach.km.toLocaleString('pt-BR')} km
                          </p>
                          {ach.bookRef && (
                            <p className="text-[9px] font-semibold text-amber-800 truncate">
                              📖 {ach.bookRef}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        {unlocked ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#059669] px-2 py-0.5 text-[9px] font-extrabold text-white">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            Conquistada
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-white border border-[#DCE7E2] px-2 py-0.5 text-[9px] font-bold text-[#556B63] tabular-nums">
                            <Lock className="h-2.5 w-2.5" />
                            -{remaining.toLocaleString('pt-BR')} km
                          </span>
                        )}
                      </div>
                    </div>

                    {!unlocked && (
                      <div className="mt-2 h-1 w-full rounded-full bg-[#DCE7E2] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all duration-500"
                          style={{ width: `${Math.max(pctAch, myTotalKm > 0 ? 3 : 0)}%` }}
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal Somente Visualização: Mapa Completo da Trilogia (Bolsão → Montanha da Perdição) */}
      {isFullTrilogyModalOpen && (() => {
        const myFullMapKm = getFullMapKmFromTrilogyKm(myRawTotalKm);
        const myFullSample = sampleRouteAtKm(FULL_TRILOGY_ROUTE, myFullMapKm);
        const trilogyPct = Math.min(
          100,
          Math.round(Math.max(0, Math.min(1, myRawTotalKm / TRILOGY_BOOKS_TOTAL_KM)) * 100)
        );
        let fullCurCp = FULL_TRILOGY_ROUTE.checkpoints[0];
        let fullNextCp: JourneyCheckpoint | null = null;
        for (const cp of FULL_TRILOGY_ROUTE.checkpoints) {
          if (myFullMapKm >= cp.km) {
            fullCurCp = cp;
          } else if (!fullNextCp) {
            fullNextCp = cp;
          }
        }
        const handleShareFullTrilogy = async () => {
          if (!myStanding || isSharing) return;
          setIsSharing(true);
          try {
            await shareJourneyCard({
              routeName: 'Mapa Completo da Trilogia',
              eraTag: 'O Senhor dos Anéis • 3 Livros',
              athleteName: myStanding.displayLabel === 'Você' ? athlete.name : myStanding.displayLabel,
              completedKm: myRawTotalKm,
              totalKm: TRILOGY_BOOKS_TOTAL_KM,
              pct: trilogyPct,
              currentCheckpointTitle: fullCurCp.title,
              nextCheckpointTitle: fullNextCp?.title,
              remainingToNextKm: Math.max(0, Number((TRILOGY_BOOKS_TOTAL_KM - myRawTotalKm).toFixed(1))),
              svgElement: fullTrilogySvgRef.current,
            });
          } catch {
            // ignora cancelamento
          } finally {
            setIsSharing(false);
          }
        };

        return (
          <div
            className="fixed inset-0 z-50 h-[100dvh] w-screen bg-[#0C1915] flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label="Visualização do Mapa Completo da Trilogia"
          >
            {/* Topo compacto */}
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#064E3B] text-white shadow-md shrink-0">
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate flex items-center gap-1.5">
                  <MapIcon className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  Mapa Completo da Trilogia
                </p>
                <p className="text-[10px] text-emerald-200 font-semibold tabular-nums">
                  {myRawTotalKm.toFixed(1)} / {TRILOGY_BOOKS_TOTAL_KM.toLocaleString('pt-BR')} km • {trilogyPct}% (Visualização Geral)
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleShareFullTrilogy()}
                  disabled={isSharing}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  {isSharing ? 'Gerando...' : 'Compartilhar'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullTrilogyModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors"
                  aria-label="Fechar mapa completo"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Mapa Completo 9:16 */}
            <div className="flex-1 min-h-0 flex items-center justify-center p-2 overflow-hidden">
              <svg
                ref={fullTrilogySvgRef}
                viewBox="0 0 360 640"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full max-w-full max-h-full block select-none rounded-xl"
                role="img"
                aria-label="Mapa Completo da Terra-Média"
              >
                <defs>
                  <filter id="full-trilogy-shadow" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#1C1917" floodOpacity="0.45" />
                  </filter>
                </defs>

                <image
                  href={FULL_TRILOGY_ROUTE.backgroundImage}
                  x="0"
                  y="0"
                  width="360"
                  height="640"
                  preserveAspectRatio="xMidYMid slice"
                  style={{ imageRendering: 'pixelated' }}
                />
                <rect width="360" height="640" fill="#0C0A09" opacity="0.12" />

                {/* Trilha completa */}
                <path
                  d={fullTrilogyPathD}
                  fill="none"
                  stroke="#1C1917"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.6"
                />
                <path
                  d={fullTrilogyPathD}
                  fill="none"
                  stroke="#FEF3C7"
                  strokeWidth="3.5"
                  strokeDasharray="6 7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={fullTrilogyPathD}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={100}
                  strokeDasharray="100"
                  strokeDashoffset={100 - myFullSample.pathFraction * 100}
                />
                <path
                  d={fullTrilogyPathD}
                  fill="none"
                  stroke="#A7F3D0"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={100}
                  strokeDasharray="100"
                  strokeDashoffset={100 - myFullSample.pathFraction * 100}
                />

                {/* Pinos dos marcos principais da trilogia */}
                {FULL_TRILOGY_ROUTE.checkpoints.map((cp) => {
                  const pt = cp.point;
                  const unlocked = myFullMapKm >= cp.km;
                  const isFinish = cp.km === FULL_TRILOGY_ROUTE.totalKm;
                  const pinFill = cp.icon === 'volcano'
                    ? unlocked ? '#EA580C' : '#DC2626'
                    : unlocked ? '#059669' : '#D97706';
                  const side = cp.labelSide;
                  const tx = side === 'left' ? -14 : side === 'right' ? 14 : 0;
                  const ty = side === 'bottom' ? 24 : side === 'top' ? -19 : 1;
                  const anchor = side === 'left' ? 'end' : side === 'right' ? 'start' : 'middle';

                  const matchedTrilogyAch = trilogyAchievements.find(
                    (a) => a.id === `trilogy-cp-${cp.landmark}-${cp.km}`
                  );

                  return (
                    <g
                      key={`ft-cp-${cp.km}`}
                      transform={`translate(${pt.x}, ${pt.y})`}
                      className={matchedTrilogyAch ? 'cursor-pointer' : undefined}
                      onClick={
                        matchedTrilogyAch
                          ? (e) => {
                              e.stopPropagation();
                              setSelectedCheckpoint(null);
                              setSelectedAchievement(matchedTrilogyAch);
                            }
                          : undefined
                      }
                    >
                      {matchedTrilogyAch && (
                        <title>Toque para ver a conquista: {cp.title}</title>
                      )}
                      <ellipse cx="0" cy="1" rx="5" ry="2" fill="#0C0A09" opacity="0.45" />
                      <g transform={`scale(${isFinish ? 1.08 : 0.92})`} filter="url(#full-trilogy-shadow)">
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
                      </g>
                    </g>
                  );
                })}

                {/* Corredores do grupo no mapa completo */}
                {standings.map((runner, idx) => {
                  const rFullKm = getFullMapKmFromTrilogyKm(runner.rawTotalKm);
                  const basePt = sampleRouteAtKm(FULL_TRILOGY_ROUTE, rFullKm).point;
                  const spread = standings.length > 1 ? (idx - (standings.length - 1) / 2) * 18 : 0;
                  const px = Math.max(28, Math.min(332, basePt.x + spread));
                  const py = Math.max(36, Math.min(606, basePt.y - 22));
                  return (
                    <g
                      key={`ft-runner-${runner.id}`}
                      transform={`translate(${px}, ${py})`}
                      filter="url(#full-trilogy-shadow)"
                    >
                      {runner.journeyAvatar ? (
                        <>
                          <ellipse cx="0" cy="20" rx="11" ry="3.2" fill="#0C0A09" opacity="0.45" />
                          <image
                            href={`${runner.journeyAvatar.imageUrl}?v=3`}
                            x="-22"
                            y="-22"
                            width="44"
                            height="44"
                            preserveAspectRatio="xMidYMid meet"
                          />
                        </>
                      ) : (
                        <>
                          <circle cx="0" cy="0" r="14" fill={runner.isCurrentUser ? '#059669' : '#0284C7'} stroke="#FFFFFF" strokeWidth="2" />
                          <text x="0" y="4" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FFFFFF">
                            {runner.firstName.slice(0, 1).toUpperCase()}
                          </text>
                        </>
                      )}
                      <rect x="-40" y="-35" width="80" height="13.5" rx="6.75" fill="#064E3B" opacity="0.94" />
                      <text x="0" y="-25.8" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#FFFFFF">
                        {runner.displayLabel.slice(0, 8)} • {runner.rawTotalKm.toFixed(1)}k
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        );
      })()}

      {/* Modal Tela Cheia do Mapa da Terra-Média */}
      {isMapFullscreen && (
        <div
          className="fixed inset-0 z-50 h-[100dvh] w-screen bg-[#0C1915] flex flex-col"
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
                onClick={() => void handleShareJourney()}
                disabled={isSharing}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-50 text-white transition-colors"
                aria-label="Compartilhar jornada"
                title="Compartilhar no Instagram, X, WhatsApp..."
              >
                <Share2 className="h-4 w-4" />
              </button>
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

          {/* Rodapé compacto na tela cheia */}
          <div className="px-3 py-2 bg-white/95 border-t border-[#DCE7E2] shrink-0">
            <p className="text-center text-[11px] text-[#556B63]">
              Use os dedos em pinça para dar zoom (até 2,5×) ou toque em qualquer pino para ver o marco ampliado.
            </p>
          </div>
        </div>
      )}

      {/* Popup de Conquista (Distância ou Local Secreto Entre Marcos) */}
      {selectedAchievement && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 backdrop-blur-xs p-5"
          onClick={() => setSelectedAchievement(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Conquista: ${selectedAchievement.title}`}
        >
          <div
            className="w-full max-w-xs rounded-2xl border-2 border-amber-600 bg-[#FBF6E8] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#064E3B] to-[#047857] px-4 py-2.5 text-white">
              <div className="flex items-center gap-1.5 min-w-0">
                <Trophy className="h-4 w-4 text-amber-300 shrink-0" />
                <span className="text-xs font-extrabold truncate">
                  {selectedAchievement.category === 'checkpoint'
                    ? 'Conquista de Marco Principal'
                    : selectedAchievement.category === 'trilogy'
                      ? 'Conquista da Trilogia (Mapa Completo)'
                      : selectedAchievement.category === 'midpoint'
                        ? 'Conquista no Caminho'
                        : 'Conquista de Distância'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAchievement(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
                aria-label="Fechar conquista"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col items-center px-5 pt-5 pb-4 text-center space-y-3">
              {(() => {
                const selectedAchKm =
                  selectedAchievement.category === 'distance' ||
                  selectedAchievement.category === 'trilogy'
                    ? myRawTotalKm
                    : myTotalKm;
                const isSelectedUnlocked = selectedAchKm >= selectedAchievement.km;
                return (
                  <>
              <div
                className={`flex h-24 w-24 items-center justify-center rounded-2xl border-2 text-4xl shadow-inner p-1.5 ${
                  isSelectedUnlocked
                    ? 'border-amber-400 bg-gradient-to-b from-amber-50 to-amber-100'
                    : 'border-[#DCE7E2] bg-slate-100 grayscale opacity-75'
                }`}
              >
                {selectedAchievement.imageUrl ? (
                  <img
                    src={selectedAchievement.imageUrl}
                    alt={selectedAchievement.title}
                    className="h-20 w-20 object-contain"
                  />
                ) : (
                  selectedAchievement.badgeEmoji
                )}
              </div>

              <div className="space-y-1.5">
                <h4 className="text-sm font-extrabold text-[#142620]">
                  {selectedAchievement.title}
                </h4>
                {selectedAchievement.betweenLabel && (
                  <p className="text-[11px] font-bold text-[#059669]">
                    {selectedAchievement.betweenLabel}
                  </p>
                )}
                {selectedAchievement.bookRef && (
                  <p className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 border border-amber-300/80 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                    📖 {selectedAchievement.bookRef}
                  </p>
                )}

                <div className="flex items-center justify-center gap-2 flex-wrap pt-0.5">
                  <span className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums">
                    {selectedAchievement.km.toLocaleString('pt-BR')} km
                  </span>
                  {isSelectedUnlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-2.5 py-0.5 text-[11px] font-bold text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Desbloqueada!
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      <Lock className="h-3 w-3" />
                      Faltam{' '}
                      {Math.max(
                        0,
                        Number((selectedAchievement.km - selectedAchKm).toFixed(1))
                      ).toLocaleString('pt-BR')}{' '}
                      km
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#3B2F1E] leading-relaxed pt-1">
                  {selectedAchievement.subtitle}
                </p>

                {isSelectedUnlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetAch = selectedAchievement;
                      setSelectedAchievement(null);
                      setThirdPersonFocus({ open: true, achievement: targetAch });
                    }}
                    className="mt-2 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] hover:bg-[#047857] py-2.5 px-3 text-xs font-extrabold text-white shadow-sm transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5 text-emerald-300" />
                    Ver Paisagem em 3ª Pessoa
                  </button>
                )}
              </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Popup do Marco Ampliado em 32 bits ao clicar em qualquer pino de localização */}
      {selectedCheckpoint && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 backdrop-blur-xs p-5"
          onClick={() => setSelectedCheckpoint(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhes de ${selectedCheckpoint.title}`}
        >
          <div
            className="w-full max-w-xs rounded-2xl border-2 border-[#064E3B] bg-[#FBF6E8] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho do marco */}
            <div className="flex items-center justify-between gap-2 bg-[#064E3B] px-4 py-2.5 text-white">
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin className="h-4 w-4 text-emerald-300 shrink-0" />
                <span className="text-xs font-extrabold truncate">
                  {selectedCheckpoint.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCheckpoint(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
                aria-label="Fechar marco"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Ilustração 32 bits ampliada */}
            <div className="flex flex-col items-center px-5 pt-5 pb-4 text-center space-y-3">
              <div className="relative flex h-36 w-36 items-center justify-center rounded-2xl border border-[#DCE7E2] bg-gradient-to-b from-white to-[#F3EAD3] shadow-inner p-2">
                <img
                  src={`/maps/landmarks/${selectedCheckpoint.landmark}.png`}
                  alt={selectedCheckpoint.title}
                  className="h-32 w-32 object-contain drop-shadow-md"
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <span className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums">
                    {selectedCheckpoint.km.toLocaleString('pt-BR')} km
                  </span>
                  {(myStanding?.totalKm ?? 0) >= selectedCheckpoint.km ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-2.5 py-0.5 text-[11px] font-bold text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Alcançado
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      <Flag className="h-3.5 w-3.5" />
                      Faltam{' '}
                      {Math.max(
                        0,
                        Number((selectedCheckpoint.km - (myStanding?.totalKm ?? 0)).toFixed(1))
                      ).toLocaleString('pt-BR')}{' '}
                      km
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#3B2F1E] leading-relaxed pt-1">
                  {selectedCheckpoint.subtitle}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Modal de Grupo / Convite de Amigos na Terra-Média */}
      {isGroupModalOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setIsGroupModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Grupo na Terra-Média"
        >
          <div
            className="w-full max-w-md rounded-2xl border-2 border-[#064E3B] bg-[#FBF6E8] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 bg-[#064E3B] px-4 py-3 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="h-4 w-4 text-emerald-300 shrink-0" />
                <span className="text-xs font-extrabold truncate">
                  Guilda na Terra-Média
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsGroupModalOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
                aria-label="Fechar modal da guilda"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 max-h-[82dvh] overflow-y-auto">
              {activeGroupCode ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[#059669]/35 bg-white p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#059669]">
                          Sua Guilda Ativa
                        </span>
                        <h4 className="text-sm font-extrabold text-[#142620] truncate">
                          {activeGroupName || 'Sociedade do Anel'}
                        </h4>
                        <span className="inline-flex items-center gap-1 mt-0.5 rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                          {activeGroupRoleOpt.emoji} {activeGroupRoleOpt.label}
                        </span>
                      </div>
                      <span className="rounded-lg bg-[#ECFDF5] border border-[#059669]/30 px-2.5 py-1 font-mono text-xs font-black text-[#064E3B] shrink-0">
                        {activeGroupCode}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#556B63]">
                      Somente você e os amigos que entrarem com este código aparecem no seu mapa da Terra-Média.
                    </p>
                  </div>

                  {/* Editar Nome da Guilda e Nível / Patente */}
                  <form
                    onSubmit={handleSaveGuildOptions}
                    className="rounded-xl border border-[#DCE7E2] bg-white p-3.5 space-y-3"
                  >
                    <div>
                      <label className="block text-[11px] font-bold text-[#142620] mb-1">
                        Nome da Guilda
                      </label>
                      <input
                        type="text"
                        value={editGuildName}
                        onChange={(e) => setEditGuildName(e.target.value)}
                        placeholder="Ex: Sociedade do Anel"
                        maxLength={28}
                        className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] px-3 py-2 text-xs font-bold text-[#142620] focus:border-[#059669] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#142620] mb-1.5">
                        Seu Nível / Patente na Guilda
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {GUILD_ROLE_OPTIONS.map((roleOpt) => {
                          const selected = editGuildRole === roleOpt.id;
                          return (
                            <button
                              key={roleOpt.id}
                              type="button"
                              onClick={() => setEditGuildRole(roleOpt.id)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition-all ${
                                selected
                                  ? 'border-[#064E3B] bg-[#064E3B] text-white shadow-xs'
                                  : 'border-[#DCE7E2] bg-[#F6FAF8] text-[#142620] hover:border-[#059669]/50'
                              }`}
                            >
                              <span>{roleOpt.emoji}</span>
                              {roleOpt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#059669] hover:bg-[#047857] py-2 text-xs font-extrabold text-white shadow-xs transition-colors"
                    >
                      Salvar Alterações da Guilda
                    </button>
                  </form>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleInviteFriends()}
                      className="flex items-center justify-center gap-1.5 rounded-lg bg-[#064E3B] hover:bg-[#047857] py-2.5 px-3 text-xs font-extrabold text-white shadow-xs transition-colors"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Enviar Convite
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(activeGroupCode);
                          setCopiedInvite(true);
                          setGroupFeedback(`Código ${activeGroupCode} copiado!`);
                          setTimeout(() => setCopiedInvite(false), 2000);
                        } catch {
                          setGroupFeedback(`Código: ${activeGroupCode}`);
                        }
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE7E2] bg-white hover:border-[#059669]/40 py-2.5 px-3 text-xs font-bold text-[#142620] transition-colors"
                    >
                      {copiedInvite ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5 text-[#556B63]" />}
                      Copiar Código
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[#DCE7E2] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setGroupModalTab('join');
                        setDraftJoinCode('');
                        setGroupFeedback(null);
                      }}
                      className="text-[11px] font-bold text-[#059669] hover:underline"
                    >
                      Trocar de guilda (usar outro código)
                    </button>
                    <button
                      type="button"
                      onClick={handleLeaveGroup}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:text-white px-2.5 py-1 text-[11px] font-bold text-rose-700 transition-colors"
                    >
                      <LogOut className="h-3 w-3" />
                      Sair
                    </button>
                  </div>

                  {groupModalTab === 'join' && (
                    <form onSubmit={handleJoinGroup} className="space-y-2 pt-1">
                      <input
                        type="text"
                        value={draftJoinCode}
                        onChange={(e) => setDraftJoinCode(e.target.value.toUpperCase())}
                        placeholder="Digite o novo código (ex: ANEL-4K8P)"
                        maxLength={14}
                        className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs font-mono font-bold uppercase text-[#142620] focus:border-[#059669] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="w-full rounded-lg bg-[#064E3B] hover:bg-[#047857] py-2 text-xs font-extrabold text-white transition-colors"
                      >
                        Entrar nesta Guilda
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#DCE7E2] bg-white p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setGroupModalTab('create');
                        setGroupFeedback(null);
                      }}
                      className={`rounded-md py-1.5 text-xs font-extrabold transition-colors ${
                        groupModalTab === 'create'
                          ? 'bg-[#059669] text-white'
                          : 'text-[#556B63] hover:text-[#142620]'
                      }`}
                    >
                      Criar Grupo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGroupModalTab('join');
                        setGroupFeedback(null);
                      }}
                      className={`rounded-md py-1.5 text-xs font-extrabold transition-colors ${
                        groupModalTab === 'join'
                          ? 'bg-[#059669] text-white'
                          : 'text-[#556B63] hover:text-[#142620]'
                      }`}
                    >
                      Entrar com Código
                    </button>
                  </div>

                  {groupModalTab === 'create' ? (
                    <form onSubmit={handleCreateGroup} className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#142620] block">
                          Nome do seu grupo
                        </label>
                        <input
                          type="text"
                          value={draftGroupName}
                          onChange={(e) => setDraftGroupName(e.target.value)}
                          placeholder="Ex: Sociedade do Anel"
                          maxLength={28}
                          className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs font-semibold text-[#142620] focus:border-[#059669] focus:outline-none"
                        />
                        <p className="text-[10px] text-[#556B63]">
                          Um código e um link de convite serão gerados na hora para você mandar aos seus amigos.
                        </p>
                      </div>
                      <button
                        type="submit"
                        className="w-full rounded-lg bg-[#059669] hover:bg-[#047857] py-2.5 text-xs font-extrabold text-white shadow-xs transition-colors"
                      >
                        Criar Grupo e Gerar Convite
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleJoinGroup} className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#142620] block">
                          Código de convite do amigo
                        </label>
                        <input
                          type="text"
                          value={draftJoinCode}
                          onChange={(e) => setDraftJoinCode(e.target.value.toUpperCase())}
                          placeholder="Ex: ANEL-4K8P"
                          maxLength={14}
                          className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs font-mono font-bold uppercase text-[#142620] focus:border-[#059669] focus:outline-none"
                        />
                        <p className="text-[10px] text-[#556B63]">
                          Ao entrar, você verá no mapa apenas os amigos que estão nesse mesmo grupo.
                        </p>
                      </div>
                      <button
                        type="submit"
                        className="w-full rounded-lg bg-[#059669] hover:bg-[#047857] py-2.5 text-xs font-extrabold text-white shadow-xs transition-colors"
                      >
                        Entrar no Grupo
                      </button>
                    </form>
                  )}
                </div>
              )}

              {groupFeedback && (
                <div className="rounded-lg border border-[#059669]/30 bg-[#ECFDF5] px-3 py-2 text-[11px] font-semibold text-[#064E3B] text-center">
                  {groupFeedback}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Criador de Avatar 32-bit da Terra-Média */}
      {isAvatarModalOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setIsAvatarModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Criar Avatar 32-bit da Terra-Média"
        >
          <div
            className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-2xl border-2 border-[#064E3B] bg-[#FBF6E8] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Topo */}
            <div className="flex items-center justify-between gap-2 bg-[#064E3B] px-4 py-3 text-white shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-4 w-4 text-emerald-300 shrink-0" />
                <span className="text-xs font-extrabold truncate">
                  Escolha seu Personagem 32-bit
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsAvatarModalOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
                aria-label="Fechar criador de avatar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Corpo rolável */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Preview grande do personagem selecionado */}
              {(() => {
                const preview = getMiddleEarthAvatarById(draftAvatarId) || MIDDLE_EARTH_AVATARS[0];
                return (
                  <div className="flex items-center gap-3.5 rounded-xl border border-[#DCE7E2] bg-white p-3 shadow-xs">
                    <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-[#DCE7E2] bg-gradient-to-b from-[#ECFDF5] to-[#F3EAD3] shrink-0 p-1">
                      <img
                        src={preview.imageUrl}
                        alt={preview.label}
                        className="h-18 w-18 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div>
                        <span className="inline-block rounded-full bg-[#ECFDF5] border border-[#059669]/25 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#059669]">
                          {preview.race} • {preview.label}
                        </span>
                        <p className="text-xs font-extrabold text-[#142620] mt-0.5">
                          {preview.title}
                        </p>
                      </div>
                      <input
                        type="text"
                        value={draftAvatarName}
                        onChange={(e) => setDraftAvatarName(e.target.value)}
                        maxLength={14}
                        placeholder="Apelido no mapa (opcional)"
                        className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] px-2.5 py-1.5 text-xs font-semibold text-[#142620] placeholder:text-[#556B63]/70 focus:border-[#059669] focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Grade com os 10 personagens 32-bit */}
              <div className="grid grid-cols-2 gap-2">
                {MIDDLE_EARTH_AVATARS.map((opt) => {
                  const selected = draftAvatarId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftAvatarId(opt.id)}
                      className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all ${
                        selected
                          ? 'border-[#059669] bg-[#ECFDF5] ring-2 ring-[#059669]/30 shadow-xs'
                          : 'border-[#DCE7E2] bg-white hover:border-[#059669]/40'
                      }`}
                    >
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#FBF6E8] border border-[#DCE7E2]/80 shrink-0 p-0.5">
                        <img
                          src={opt.imageUrl}
                          alt={opt.label}
                          className="h-11 w-11 object-contain"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#142620] truncate">
                          {opt.label}
                        </p>
                        <p className="text-[10px] text-[#556B63] truncate">{opt.title}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rodapé com ações */}
            <div className="flex items-center justify-between gap-2 border-t border-[#DCE7E2] bg-white px-4 py-3 shrink-0">
              {activeAvatar ? (
                <button
                  type="button"
                  onClick={() => handleSaveAvatar(undefined)}
                  className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] hover:bg-slate-200/70 px-3 py-2 text-[11px] font-bold text-[#556B63] transition-colors"
                >
                  Usar foto
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAvatarModalOpen(false)}
                  className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] hover:bg-slate-200/70 px-3 py-2 text-[11px] font-bold text-[#556B63] transition-colors"
                >
                  Cancelar
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSaveAvatar(draftAvatarId)}
                className="flex-1 rounded-lg bg-[#059669] hover:bg-[#047857] py-2 px-4 text-xs font-extrabold text-white shadow-xs transition-colors"
              >
                Usar Personagem no Mapa
              </button>
            </div>
          </div>
        </div>
      )}
      {thirdPersonFocus.open && (
        <ThirdPersonJourneyModal
          athlete={athlete}
          allWorkouts={workouts}
          focusAchievement={thirdPersonFocus.achievement}
          onClose={() => setThirdPersonFocus({ open: false, achievement: null })}
          onOpenFullMap={() => setThirdPersonFocus({ open: false, achievement: null })}
        />
      )}
    </div>
  );
}
