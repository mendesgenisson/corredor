export interface JourneyPoint {
  x: number;
  y: number;
}

export interface JourneyCheckpoint {
  km: number;
  title: string;
  subtitle: string;
  icon: 'start' | 'bridge' | 'camp' | 'waterfall' | 'castle' | 'volcano';
}

export interface JourneyRoute {
  id: string;
  name: string;
  shortName: string;
  eraTag: string;
  totalKm: number;
  medalTitle: string;
  description: string;
  themeStyle: 'shire' | 'gondor' | 'mordor';
  /** Polilinha suave da trilha no viewBox 0 0 380 520 (de baixo para cima) */
  waypoints: JourneyPoint[];
  checkpoints: JourneyCheckpoint[];
}

export const JOURNEY_ROUTES: JourneyRoute[] = [
  {
    id: 'condado_valfenda',
    name: 'Do Condado a Valfenda',
    shortName: 'Condado 42k',
    eraTag: 'A Sociedade do Anel',
    totalKm: 42.2,
    medalTitle: 'Guardião de Valfenda',
    description:
      'Saia de Bolsão no Condado, passe por Bree e pelo Topo do Vento até a Casa de Elrond em Valfenda.',
    themeStyle: 'shire',
    waypoints: [
      { x: 66, y: 472 },
      { x: 148, y: 456 },
      { x: 256, y: 428 },
      { x: 310, y: 384 },
      { x: 262, y: 340 },
      { x: 148, y: 316 },
      { x: 76, y: 274 },
      { x: 110, y: 224 },
      { x: 218, y: 202 },
      { x: 304, y: 158 },
      { x: 252, y: 112 },
      { x: 170, y: 84 },
      { x: 190, y: 48 },
    ],
    checkpoints: [
      {
        km: 0,
        title: 'Bolsão (O Condado)',
        subtitle: 'É perigoso sair pela sua porta — a jornada começa aqui!',
        icon: 'start',
      },
      {
        km: 10.5,
        title: 'Pônei Saltitante (Bree)',
        subtitle: 'Encontro com Passolargo. 25% da maratona concluída!',
        icon: 'bridge',
      },
      {
        km: 21.1,
        title: 'Topo do Vento (Amon Sûl)',
        subtitle: 'Meia maratona completa nas colinas de Eriador!',
        icon: 'camp',
      },
      {
        km: 32,
        title: 'Vau do Bruinen',
        subtitle: 'Águas rápidas! Faltam apenas 10 km até o vale élfico.',
        icon: 'waterfall',
      },
      {
        km: 42.2,
        title: 'Valfenda (Rivendell)',
        subtitle: 'Bem-vindo à Casa de Elrond! Medalha Guardião de Valfenda desbloqueada.',
        icon: 'castle',
      },
    ],
  },
  {
    id: 'moria_minas_tirith',
    name: 'De Moria a Minas Tirith',
    shortName: 'Gondor 100k',
    eraTag: 'As Duas Torres',
    totalKm: 100,
    medalTitle: 'Cavaleiro de Gondor',
    description:
      'Atravesse os Portões de Moria, descanse em Lothlórien, resista no Abismo de Helm e chegue à Cidade Branca.',
    themeStyle: 'gondor',
    waypoints: [
      { x: 304, y: 472 },
      { x: 206, y: 452 },
      { x: 104, y: 416 },
      { x: 74, y: 364 },
      { x: 158, y: 328 },
      { x: 274, y: 294 },
      { x: 308, y: 242 },
      { x: 224, y: 196 },
      { x: 118, y: 164 },
      { x: 86, y: 112 },
      { x: 186, y: 76 },
      { x: 190, y: 48 },
    ],
    checkpoints: [
      {
        km: 0,
        title: 'Portões de Moria',
        subtitle: 'Diga "Mellon" (amigo) e entre na travessia de 100 km.',
        icon: 'start',
      },
      {
        km: 25,
        title: 'Lothlórien',
        subtitle: 'A Floresta Dourada dos Elfos — 25 km acumulados!',
        icon: 'bridge',
      },
      {
        km: 50,
        title: 'Floresta de Fangorn',
        subtitle: 'Metade do caminho sob a guarda dos Ents!',
        icon: 'camp',
      },
      {
        km: 75,
        title: 'Abismo de Helm',
        subtitle: 'A trombeta de Helm soou! Últimos 25 km até Gondor.',
        icon: 'waterfall',
      },
      {
        km: 100,
        title: 'Minas Tirith',
        subtitle: 'Os faróis de Gondor estão acesos! 100 km conquistados.',
        icon: 'castle',
      },
    ],
  },
  {
    id: 'caminho_mordor',
    name: 'O Caminho de Mordor',
    shortName: 'Mordor 200k',
    eraTag: 'O Retorno do Rei',
    totalKm: 200,
    medalTitle: 'Portador do Anel',
    description:
      'A jornada lendária de 200 km: cruze Osgiliath, Minas Morgul e o Portão Negro até a Montanha da Perdição.',
    themeStyle: 'mordor',
    waypoints: [
      { x: 74, y: 474 },
      { x: 196, y: 462 },
      { x: 306, y: 424 },
      { x: 294, y: 372 },
      { x: 174, y: 348 },
      { x: 76, y: 310 },
      { x: 86, y: 256 },
      { x: 198, y: 230 },
      { x: 304, y: 190 },
      { x: 280, y: 138 },
      { x: 158, y: 112 },
      { x: 120, y: 74 },
      { x: 190, y: 48 },
    ],
    checkpoints: [
      {
        km: 0,
        title: 'Osgiliath',
        subtitle: 'Travessia do Rio Anduin rumo às terras sombrias.',
        icon: 'start',
      },
      {
        km: 50,
        title: 'Minas Morgul',
        subtitle: '50 km completos — subindo a Escadaria Sinuosa!',
        icon: 'bridge',
      },
      {
        km: 100,
        title: 'Cirith Ungol',
        subtitle: 'Metade da jornada épica concluída com coragem!',
        icon: 'camp',
      },
      {
        km: 150,
        title: 'Planície de Gorgoroth',
        subtitle: 'Faltam 50 km até o destino final do Um Anel.',
        icon: 'waterfall',
      },
      {
        km: 200,
        title: 'Montanha da Perdição',
        subtitle: 'O Anel foi destruído! Conquista lendária de 200 km.',
        icon: 'volcano',
      },
    ],
  },
];

export const DEFAULT_JOURNEY_ROUTE_ID = 'condado_valfenda';
export const DEFAULT_JOURNEY_START_DATE = '2026-01-01';

export function getJourneyRouteById(routeId?: string): JourneyRoute {
  return JOURNEY_ROUTES.find((r) => r.id === routeId) || JOURNEY_ROUTES[0];
}

/**
 * Gera um path SVG suave a partir dos waypoints.
 */
export function buildSmoothSvgPath(points: JourneyPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x} ${points[i].y} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

/**
 * Calcula a posição (x, y) exata ao longo da polilinha para um progresso t em [0, 1].
 */
export function samplePointAlongWaypoints(
  points: JourneyPoint[],
  progress01: number
): JourneyPoint {
  if (points.length === 0) return { x: 190, y: 260 };
  if (points.length === 1) return points[0];

  const clamped = Math.max(0, Math.min(1, progress01));
  const segLengths: number[] = [];
  let totalLen = 0;

  for (let i = 0; i < points.length - 1; i += 1) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    totalLen += len;
  }

  if (totalLen <= 0) return points[0];
  const targetDist = clamped * totalLen;
  let acc = 0;

  for (let i = 0; i < segLengths.length; i += 1) {
    const segLen = segLengths[i];
    if (acc + segLen >= targetDist || i === segLengths.length - 1) {
      const localT = segLen > 0 ? (targetDist - acc) / segLen : 0;
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * localT,
        y: points[i].y + (points[i + 1].y - points[i].y) * localT,
      };
    }
    acc += segLen;
  }

  return points[points.length - 1];
}
