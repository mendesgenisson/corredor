export interface JourneyPoint {
  x: number;
  y: number;
}

export type TolkienLandmarkId =
  | 'hobbit_door'
  | 'bree_inn'
  | 'weathertop'
  | 'three_trolls'
  | 'rivendell'
  | 'moria_gates'
  | 'lothlorien'
  | 'fangorn'
  | 'helms_deep'
  | 'minas_tirith'
  | 'osgiliath'
  | 'minas_morgul'
  | 'cirith_ungol'
  | 'gorgoroth'
  | 'dead_marshes'
  | 'mount_doom'
  | 'argonath';

export interface JourneyCheckpoint {
  km: number;
  title: string;
  /** Rótulo curto exibido no mapa SVG para evitar poluição visual */
  mapLabel: string;
  subtitle: string;
  icon: 'start' | 'bridge' | 'camp' | 'waterfall' | 'castle' | 'volcano';
  landmark: TolkienLandmarkId;
  /** Lado preferencial do texto no mapa SVG */
  labelSide: 'left' | 'right' | 'top' | 'bottom';
  /** Deslocamento (dx, dy) do desenho minimalista em relação ao marco */
  landmarkOffset: { dx: number; dy: number };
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
  /** Posição livre no Rio Anduin para desenhar Os Argonath sem sobrepor marcos */
  argonathPos?: JourneyPoint;
  /** Polilinha suave da trilha no viewBox 0 0 380 520 (de baixo para cima) */
  waypoints: JourneyPoint[];
  checkpoints: JourneyCheckpoint[];
}

export const JOURNEY_ROUTES: JourneyRoute[] = [
  {
    id: 'condado_valfenda',
    name: 'Do Condado a Valfenda',
    shortName: 'Condado • 737 km',
    eraTag: 'A Sociedade do Anel',
    totalKm: 737,
    medalTitle: 'Guardião de Valfenda',
    description:
      'Escala real do Atlas da Terra-Média (737 km / 458 mi): saia de Bolsão, passe por Bree, Topo do Vento e Última Ponte até Valfenda.',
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
        mapLabel: 'Bolsão',
        subtitle: 'Ponto de partida da jornada real de 737 km até a Casa de Elrond.',
        icon: 'start',
        landmark: 'hobbit_door',
        labelSide: 'right',
        landmarkOffset: { dx: -28, dy: -6 },
      },
      {
        km: 217,
        title: 'Pônei Saltitante (Bree)',
        mapLabel: 'Bree',
        subtitle: 'Trecho de +217 km desde Bolsão (via Floresta Velha e Colinas dos Túmulos).',
        icon: 'bridge',
        landmark: 'bree_inn',
        labelSide: 'left',
        landmarkOffset: { dx: 34, dy: -4 },
      },
      {
        km: 378,
        title: 'Topo do Vento (Amon Sûl)',
        mapLabel: 'Topo do Vento',
        subtitle: 'Trecho de +161 km a leste de Bree pela Grande Estrada do Leste.',
        icon: 'camp',
        landmark: 'weathertop',
        labelSide: 'right',
        landmarkOffset: { dx: -34, dy: -6 },
      },
      {
        km: 563,
        title: 'Colinas dos Trolls (Última Ponte)',
        mapLabel: '3 Trolls',
        subtitle: 'Trecho de +185 km desde Amon Sûl — onde repousam os 3 Trolls petrificados!',
        icon: 'waterfall',
        landmark: 'three_trolls',
        labelSide: 'left',
        landmarkOffset: { dx: 36, dy: -4 },
      },
      {
        km: 737,
        title: 'Valfenda (Rivendell)',
        mapLabel: 'Valfenda',
        subtitle: 'Trecho final de +174 km cruzando o Vau do Bruinen. Medalha Guardião de Valfenda!',
        icon: 'castle',
        landmark: 'rivendell',
        labelSide: 'bottom',
        landmarkOffset: { dx: 46, dy: -4 },
      },
    ],
  },
  {
    id: 'moria_minas_tirith',
    name: 'De Moria a Minas Tirith',
    shortName: 'Gondor • 1.160 km',
    eraTag: 'As Duas Torres',
    totalKm: 1160,
    medalTitle: 'Cavaleiro de Gondor',
    description:
      'Escala real do Atlas da Terra-Média (1.160 km / 721 mi): atravesse Moria, Lothlórien, Fangorn e o Abismo de Helm até Minas Tirith.',
    themeStyle: 'gondor',
    argonathPos: { x: 72, y: 234 },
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
        mapLabel: 'Moria',
        subtitle: 'Portão Oeste de Khazad-dûm — diga "Mellon" e inicie os 1.160 km.',
        icon: 'start',
        landmark: 'moria_gates',
        labelSide: 'left',
        landmarkOffset: { dx: 36, dy: -2 },
      },
      {
        km: 153,
        title: 'Lothlórien (Caras Galadhon)',
        mapLabel: 'Lothlórien',
        subtitle: 'Trecho de +153 km (64 km por dentro de Moria + 89 km até a Floresta Dourada).',
        icon: 'bridge',
        landmark: 'lothlorien',
        labelSide: 'left',
        landmarkOffset: { dx: 0, dy: -28 },
      },
      {
        km: 515,
        title: 'Floresta de Fangorn',
        mapLabel: 'Fangorn',
        subtitle: 'Trecho de +362 km descendo o Rio Anduin (passando pelos Argonath) até Rohan.',
        icon: 'camp',
        landmark: 'fangorn',
        labelSide: 'right',
        landmarkOffset: { dx: -30, dy: 16 },
      },
      {
        km: 676,
        title: 'Abismo de Helm',
        mapLabel: 'Abismo de Helm',
        subtitle: 'Trecho de +161 km pelas planícies de Rohan até a Garganta de Helm.',
        icon: 'waterfall',
        landmark: 'helms_deep',
        labelSide: 'left',
        landmarkOffset: { dx: 34, dy: -4 },
      },
      {
        km: 1160,
        title: 'Minas Tirith',
        mapLabel: 'Minas Tirith',
        subtitle: 'Trecho final de +484 km (via Edoras) até a Cidade Branca de Gondor!',
        icon: 'castle',
        landmark: 'minas_tirith',
        labelSide: 'bottom',
        landmarkOffset: { dx: 46, dy: -4 },
      },
    ],
  },
  {
    id: 'caminho_mordor',
    name: 'O Caminho de Mordor',
    shortName: 'Mordor • 322 km',
    eraTag: 'O Retorno do Rei',
    totalKm: 322,
    medalTitle: 'Portador do Anel',
    description:
      'Escala real do Atlas da Terra-Média (322 km / 200 mi): de Osgiliath por Ithilien, Minas Morgul, Cirith Ungol e Gorgoroth até Orodruin.',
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
        mapLabel: 'Osgiliath',
        subtitle: 'Travessia do Rio Anduin rumo às terras sombrias (322 km reais).',
        icon: 'start',
        landmark: 'osgiliath',
        labelSide: 'right',
        landmarkOffset: { dx: -30, dy: -4 },
      },
      {
        km: 56,
        title: 'Minas Morgul',
        mapLabel: 'Minas Morgul',
        subtitle: 'Trecho de +56 km cruzando Ithilien até o Vale de Morgul.',
        icon: 'bridge',
        landmark: 'minas_morgul',
        labelSide: 'left',
        landmarkOffset: { dx: 34, dy: 4 },
      },
      {
        km: 88,
        title: 'Cirith Ungol',
        mapLabel: 'Cirith Ungol',
        subtitle: 'Trecho de +32 km subindo a Escadaria Sinuosa e a passagem nas montanhas.',
        icon: 'camp',
        landmark: 'cirith_ungol',
        labelSide: 'left',
        landmarkOffset: { dx: 34, dy: -8 },
      },
      {
        km: 209,
        title: 'Planície de Gorgoroth',
        mapLabel: 'Gorgoroth',
        subtitle: 'Trecho de +121 km atravessando o planalto vulcânico sob o Olho de Sauron.',
        icon: 'waterfall',
        landmark: 'gorgoroth',
        labelSide: 'left',
        landmarkOffset: { dx: 34, dy: -6 },
      },
      {
        km: 322,
        title: 'Montanha da Perdição',
        mapLabel: 'Mont. Perdição',
        subtitle: 'Trecho final de +113 km até as Fendas da Perdição. O Anel foi destruído!',
        icon: 'volcano',
        landmark: 'mount_doom',
        labelSide: 'bottom',
        landmarkOffset: { dx: 46, dy: -4 },
      },
    ],
  },
  {
    id: 'jornada_completa_anel',
    name: 'Jornada Completa do Anel',
    shortName: 'Épica • 2.863 km',
    eraTag: 'Trilogia Completa',
    totalKm: 2863,
    medalTitle: 'Senhor da Terra-Média',
    description:
      'A rota canônica completa de Frodo (2.863 km / 1.779 mi): de Bolsão no Condado até a Montanha da Perdição em Mordor.',
    themeStyle: 'mordor',
    argonathPos: { x: 318, y: 288 },
    waypoints: [
      { x: 64, y: 474 },
      { x: 170, y: 460 },
      { x: 296, y: 430 },
      { x: 308, y: 378 },
      { x: 192, y: 350 },
      { x: 74, y: 318 },
      { x: 82, y: 266 },
      { x: 210, y: 238 },
      { x: 306, y: 196 },
      { x: 264, y: 146 },
      { x: 136, y: 120 },
      { x: 112, y: 76 },
      { x: 190, y: 48 },
    ],
    checkpoints: [
      {
        km: 0,
        title: 'Bolsão (O Condado)',
        mapLabel: 'Bolsão',
        subtitle: 'O início da travessia completa de 2.863 km por toda a Terra-Média.',
        icon: 'start',
        landmark: 'hobbit_door',
        labelSide: 'right',
        landmarkOffset: { dx: -28, dy: -4 },
      },
      {
        km: 737,
        title: 'Valfenda (Rivendell)',
        mapLabel: 'Valfenda',
        subtitle: 'Trecho de +737 km desde o Condado até o Conselho de Elrond.',
        icon: 'bridge',
        landmark: 'rivendell',
        labelSide: 'left',
        landmarkOffset: { dx: 34, dy: -4 },
      },
      {
        km: 1190,
        title: 'Portões de Moria',
        mapLabel: 'Moria',
        subtitle: 'Trecho de +453 km rumo ao sul por Eregion até as Minas de Moria.',
        icon: 'camp',
        landmark: 'moria_gates',
        labelSide: 'right',
        landmarkOffset: { dx: 10, dy: 30 },
      },
      {
        km: 1343,
        title: 'Lothlórien',
        mapLabel: 'Lothlórien',
        subtitle: 'Trecho de +153 km atravessando Khazad-dûm até a Floresta Dourada.',
        icon: 'waterfall',
        landmark: 'lothlorien',
        labelSide: 'top',
        landmarkOffset: { dx: -28, dy: -16 },
      },
      {
        km: 2285,
        title: 'Pântanos Mortos',
        mapLabel: 'Pântanos Mortos',
        subtitle: 'Trecho de +942 km descendo o Rio Anduin (pelos Argonath) até os Pântanos Mortos.',
        icon: 'castle',
        landmark: 'dead_marshes',
        labelSide: 'left',
        landmarkOffset: { dx: 36, dy: -6 },
      },
      {
        km: 2863,
        title: 'Montanha da Perdição',
        mapLabel: 'Mont. Perdição',
        subtitle: 'Trecho final de +578 km via Portão Negro, Ithilien e Cirith Ungol!',
        icon: 'volcano',
        landmark: 'mount_doom',
        labelSide: 'bottom',
        landmarkOffset: { dx: 46, dy: -4 },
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
