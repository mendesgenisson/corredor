import { AthleteProfile, Workout, WorkoutTemplate } from '@/types';
import { calculatePaceZonesFrom5k } from './vdot';

const GENISSON_PACE_ZONES = calculatePaceZonesFrom5k(32 * 60 + 10);

export const MOCK_ATHLETES: AthleteProfile[] = [
  {
    id: 'ath-genisson',
    name: 'Gênisson Mendes',
    email: 'genissonm@hotmail.com.br',
    phone: '(88) 99917-5188',
    avatarUrl: '/icons/icon-192.png',
    initialWeightKg: 83,
    athleteLevel: 'Iniciante',
    targetRace: 'Circuito Caixa 5k',
    targetDate: '2027-01-20',
    targetDistance: '5km',
    personalRecords: {
      '5k': '32:10',
    },
    paceZones: GENISSON_PACE_ZONES,
  },
];

export const MOCK_WORKOUTS: Workout[] = [
  {
    id: 'w-gen-1',
    athleteId: 'ath-genisson',
    scheduledDate: '2026-12-01', // Terça
    title: 'Base Aeróbica Contínua Z2',
    type: 'rodagem',
    estimatedDistanceKm: 4.0,
    blocks: {
      warmup: `1 km trote leve em Z1 (${GENISSON_PACE_ZONES.z1_recovery}) + mobilidade articular.`,
      main: `2.5 km contínuos em Z2 (${GENISSON_PACE_ZONES.z2_aerobic}) mantendo cadência estável.`,
      cooldown: '500m caminhada leve e alongamento suave.',
    },
    coachNotes: 'Mantenha o esforço confortável, conseguindo conversar durante a rodagem.',
    status: 'pending',
  },
  {
    id: 'w-gen-2',
    athleteId: 'ath-genisson',
    scheduledDate: '2026-12-03', // Quinta
    title: 'Fartlek Introdutório Leve',
    type: 'intervalado',
    estimatedDistanceKm: 5.0,
    blocks: {
      warmup: `1.5 km em Z1 (${GENISSON_PACE_ZONES.z1_recovery}) + 3 acelerações de 80m.`,
      main: `6x (1min30s moderado em Z3 (${GENISSON_PACE_ZONES.z3_tempo}) + 2min trote em Z1).`,
      cooldown: `1 km trote bem solto em Z1 (${GENISSON_PACE_ZONES.z1_recovery}).`,
    },
    coachNotes: 'Controle o ritmo nos blocos moderados para completar todas as 6 repetições com boa postura.',
    status: 'pending',
  },
  {
    id: 'w-gen-3',
    athleteId: 'ath-genisson',
    scheduledDate: '2026-12-06', // Domingo
    title: 'Longão Aeróbico de Base',
    type: 'longao',
    estimatedDistanceKm: 6.0,
    blocks: {
      warmup: `1 km inicial progressivo em Z1 (${GENISSON_PACE_ZONES.z1_recovery}).`,
      main: `4 km em Z2 (${GENISSON_PACE_ZONES.z2_aerobic}) com foco em economia de corrida e hidratação.`,
      cooldown: '1 km final leve + reposição hídrica.',
    },
    coachNotes: 'Treino principal para construção de resistência aeróbica da semana.',
    status: 'pending',
  },
];

export const MOCK_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'tpl-1',
    title: 'Intervalado Clássico 8x 400m',
    type: 'intervalado',
    estimatedDistanceKm: 7.5,
    blocks: {
      warmup: '2km trote leve em Z1 + 4 retas acelerando.',
      main: '8x 400m em Z5 com 1min30s de intervalo ativo.',
      cooldown: '1.5km trote regenerativo.',
    },
    defaultNotes: 'Excelente para ganho de VO2max e velocidade.',
  },
  {
    id: 'tpl-2',
    title: 'Tiros Curtos 10x 200m (Potência)',
    type: 'intervalado',
    estimatedDistanceKm: 6.0,
    blocks: {
      warmup: '2km trote Z1 + educativas de corrida.',
      main: '10x 200m velocidade máxima controlada com 1min caminhada.',
      cooldown: '1km trote leve.',
    },
    defaultNotes: 'Foco em postura, amplitude de passada e aceleração.',
  },
  {
    id: 'tpl-3',
    title: 'Rodagem Aeróbica Contínua 10km',
    type: 'rodagem',
    estimatedDistanceKm: 10.0,
    blocks: {
      warmup: '1km progressivo.',
      main: '8km firmes em Zona 2.',
      cooldown: '1km trote solto.',
    },
    defaultNotes: 'Base aeróbica e queima de gordura.',
  },
  {
    id: 'tpl-4',
    title: 'Longão Progressivo 18km',
    type: 'longao',
    estimatedDistanceKm: 18.0,
    blocks: {
      warmup: '2km Z1.',
      main: '12km Z2 + 4km Z3 ritmo de maratona.',
      cooldown: 'Hidratação e caminhada leve.',
    },
    defaultNotes: 'Treino chave para meia e maratona.',
  },
  {
    id: 'tpl-5',
    title: 'Fartlek Piramidal 1-2-3-2-1 min',
    type: 'intervalado',
    estimatedDistanceKm: 8.5,
    blocks: {
      warmup: '2km trote solto.',
      main: 'Tiros fortes de 1 min, 2 min, 3 min, 2 min, 1 min, com mesmo tempo de trote suave de recuperação.',
      cooldown: '1.5km desaquecimento.',
    },
    defaultNotes: 'Treino dinâmico para quebrar monotonia e trabalhar trocas de ritmo.',
  },
];
