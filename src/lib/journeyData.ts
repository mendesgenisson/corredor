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
  /** Coordenada exata do marco no viewBox 0 0 360 640 (9:16) alinhada à arte 32 bits */
  point: JourneyPoint;
  /** Curvas intermediárias da estrada pintada até o próximo marco */
  pathToNext?: JourneyPoint[];
  /** Lado preferencial do texto no mapa SVG */
  labelSide: 'left' | 'right' | 'top' | 'bottom';
  /** Deslocamento (dx, dy) do sprite 32 bits em relação ao marco */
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
  /** Imagem de fundo 32-bit pixel art (9:16) em public/maps/ */
  backgroundImage: string;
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
      'Escala real do Atlas da Terra-Média (737 km / 458 mi): saia de Bolsão, passe por Bree, Topo do Vento e Colinas dos Trolls até Valfenda.',
    themeStyle: 'shire',
    backgroundImage: '/maps/shire-rivendell-32bit.jpg',
    checkpoints: [
      {
        km: 0,
        title: 'Bolsão (O Condado)',
        mapLabel: 'Bolsão',
        subtitle: 'Ponto de partida da jornada real de 737 km até a Casa de Elrond.',
        icon: 'start',
        landmark: 'hobbit_door',
        point: { x: 146, y: 568 },
        pathToNext: [
          { x: 196, y: 552 },
          { x: 162, y: 516 },
          { x: 214, y: 484 },
        ],
        labelSide: 'left',
        landmarkOffset: { dx: 44, dy: 2 },
      },
      {
        km: 217,
        title: 'Pônei Saltitante (Bree)',
        mapLabel: 'Bree',
        subtitle: 'Trecho de +217 km desde Bolsão (via Floresta Velha e Colinas dos Túmulos).',
        icon: 'bridge',
        landmark: 'bree_inn',
        point: { x: 214, y: 448 },
        pathToNext: [
          { x: 168, y: 422 },
          { x: 86, y: 382 },
          { x: 64, y: 356 },
          { x: 132, y: 326 },
        ],
        labelSide: 'right',
        landmarkOffset: { dx: -44, dy: -6 },
      },
      {
        km: 378,
        title: 'Topo do Vento (Amon Sûl)',
        mapLabel: 'Topo do Vento',
        subtitle: 'Trecho de +161 km a leste de Bree pela Grande Estrada do Leste.',
        icon: 'camp',
        landmark: 'weathertop',
        point: { x: 204, y: 298 },
        pathToNext: [
          { x: 148, y: 274 },
          { x: 118, y: 244 },
        ],
        labelSide: 'right',
        landmarkOffset: { dx: -44, dy: -2 },
      },
      {
        km: 563,
        title: 'Colinas dos Trolls (Última Ponte)',
        mapLabel: '3 Trolls',
        subtitle: 'Trecho de +185 km desde Amon Sûl — onde repousam os 3 Trolls petrificados!',
        icon: 'waterfall',
        landmark: 'three_trolls',
        point: { x: 120, y: 224 },
        pathToNext: [
          { x: 196, y: 232 },
          { x: 242, y: 216 },
          { x: 292, y: 184 },
          { x: 266, y: 144 },
          { x: 214, y: 116 },
        ],
        labelSide: 'left',
        landmarkOffset: { dx: 42, dy: -16 },
      },
      {
        km: 737,
        title: 'Valfenda (Rivendell)',
        mapLabel: 'Valfenda',
        subtitle: 'Trecho final de +174 km cruzando o Vau do Bruinen. Medalha Guardião de Valfenda!',
        icon: 'castle',
        landmark: 'rivendell',
        point: { x: 144, y: 94 },
        labelSide: 'bottom',
        landmarkOffset: { dx: 52, dy: -10 },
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
      'Escala real do Atlas da Terra-Média (1.160 km / 721 mi): atravesse Moria, Lothlórien, os Argonath, Fangorn e o Abismo de Helm até Minas Tirith.',
    themeStyle: 'gondor',
    backgroundImage: '/maps/moria-gondor-32bit.jpg',
    checkpoints: [
      {
        km: 0,
        title: 'Portões de Moria',
        mapLabel: 'Moria',
        subtitle: 'Portão Oeste de Khazad-dûm — diga "Mellon" e inicie os 1.160 km.',
        icon: 'start',
        landmark: 'moria_gates',
        point: { x: 244, y: 552 },
        pathToNext: [
          { x: 142, y: 538 },
          { x: 108, y: 496 },
          { x: 148, y: 468 },
        ],
        labelSide: 'left',
        landmarkOffset: { dx: 44, dy: -4 },
      },
      {
        km: 153,
        title: 'Lothlórien (Caras Galadhon)',
        mapLabel: 'Lothlórien',
        subtitle: 'Trecho de +153 km (64 km por dentro de Moria + 89 km até a Floresta Dourada).',
        icon: 'bridge',
        landmark: 'lothlorien',
        point: { x: 224, y: 440 },
        pathToNext: [
          { x: 266, y: 416 },
          { x: 214, y: 360 },
          { x: 184, y: 298 },
          { x: 148, y: 244 },
        ],
        labelSide: 'right',
        landmarkOffset: { dx: -46, dy: -6 },
      },
      {
        km: 515,
        title: 'Floresta de Fangorn',
        mapLabel: 'Fangorn',
        subtitle: 'Trecho de +362 km descendo o Rio Anduin (passando pelos Argonath) até Rohan.',
        icon: 'camp',
        landmark: 'fangorn',
        point: { x: 108, y: 204 },
        pathToNext: [
          { x: 184, y: 224 },
          { x: 248, y: 222 },
        ],
        labelSide: 'left',
        landmarkOffset: { dx: 44, dy: -16 },
      },
      {
        km: 676,
        title: 'Abismo de Helm',
        mapLabel: 'Abismo de Helm',
        subtitle: 'Trecho de +161 km pelas planícies de Rohan até a Garganta de Helm.',
        icon: 'waterfall',
        landmark: 'helms_deep',
        point: { x: 282, y: 196 },
        pathToNext: [
          { x: 224, y: 170 },
          { x: 162, y: 148 },
        ],
        labelSide: 'bottom',
        landmarkOffset: { dx: 36, dy: -34 },
      },
      {
        km: 1160,
        title: 'Minas Tirith',
        mapLabel: 'Minas Tirith',
        subtitle: 'Trecho final de +484 km (via Edoras) até a Cidade Branca de Gondor!',
        icon: 'castle',
        landmark: 'minas_tirith',
        point: { x: 186, y: 112 },
        labelSide: 'top',
        landmarkOffset: { dx: -56, dy: 4 },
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
    backgroundImage: '/maps/mordor-path-32bit.jpg',
    checkpoints: [
      {
        km: 0,
        title: 'Osgiliath',
        mapLabel: 'Osgiliath',
        subtitle: 'Travessia do Rio Anduin rumo às terras sombrias (322 km reais).',
        icon: 'start',
        landmark: 'osgiliath',
        point: { x: 142, y: 562 },
        pathToNext: [
          { x: 198, y: 520 },
          { x: 178, y: 478 },
          { x: 214, y: 452 },
        ],
        labelSide: 'right',
        landmarkOffset: { dx: -44, dy: -4 },
      },
      {
        km: 56,
        title: 'Minas Morgul',
        mapLabel: 'Minas Morgul',
        subtitle: 'Trecho de +56 km cruzando Ithilien até o Vale de Morgul.',
        icon: 'bridge',
        landmark: 'minas_morgul',
        point: { x: 252, y: 416 },
        pathToNext: [
          { x: 176, y: 404 },
          { x: 96, y: 386 },
          { x: 146, y: 344 },
          { x: 114, y: 302 },
        ],
        labelSide: 'left',
        landmarkOffset: { dx: 44, dy: -16 },
      },
      {
        km: 88,
        title: 'Cirith Ungol',
        mapLabel: 'Cirith Ungol',
        subtitle: 'Trecho de +32 km subindo a Escadaria Sinuosa e a passagem nas montanhas.',
        icon: 'camp',
        landmark: 'cirith_ungol',
        point: { x: 130, y: 248 },
        pathToNext: [
          { x: 186, y: 236 },
          { x: 230, y: 204 },
        ],
        labelSide: 'left',
        landmarkOffset: { dx: 44, dy: -14 },
      },
      {
        km: 209,
        title: 'Planície de Gorgoroth',
        mapLabel: 'Gorgoroth',
        subtitle: 'Trecho de +121 km atravessando o planalto vulcânico sob o Olho de Sauron.',
        icon: 'waterfall',
        landmark: 'gorgoroth',
        point: { x: 268, y: 164 },
        pathToNext: [
          { x: 198, y: 158 },
          { x: 144, y: 132 },
        ],
        labelSide: 'bottom',
        landmarkOffset: { dx: 40, dy: -30 },
      },
      {
        km: 322,
        title: 'Montanha da Perdição',
        mapLabel: 'Mont. Perdição',
        subtitle: 'Trecho final de +113 km até as Fendas da Perdição. O Anel foi destruído!',
        icon: 'volcano',
        landmark: 'mount_doom',
        point: { x: 112, y: 82 },
        labelSide: 'bottom',
        landmarkOffset: { dx: 52, dy: -6 },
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
    backgroundImage: '/maps/full-ring-clean-32bit.jpg',
    checkpoints: [
      {
        km: 0,
        title: 'Bolsão (O Condado)',
        mapLabel: 'Bolsão',
        subtitle: 'O início da travessia completa de 2.863 km por toda a Terra-Média.',
        icon: 'start',
        landmark: 'hobbit_door',
        point: { x: 164, y: 594 },
        pathToNext: [
          { x: 196, y: 554 },
          { x: 222, y: 506 },
        ],
        labelSide: 'left',
        landmarkOffset: { dx: 48, dy: 0 },
      },
      {
        km: 737,
        title: 'Valfenda (Rivendell)',
        mapLabel: 'Valfenda',
        subtitle: 'Trecho de +737 km desde o Condado até o Conselho de Elrond.',
        icon: 'bridge',
        landmark: 'rivendell',
        point: { x: 242, y: 466 },
        pathToNext: [
          { x: 186, y: 492 },
          { x: 112, y: 472 },
          { x: 152, y: 418 },
        ],
        labelSide: 'right',
        landmarkOffset: { dx: -46, dy: -8 },
      },
      {
        km: 1190,
        title: 'Portões de Moria',
        mapLabel: 'Moria',
        subtitle: 'Trecho de +453 km rumo ao sul por Eregion até as Minas de Moria.',
        icon: 'camp',
        landmark: 'moria_gates',
        point: { x: 102, y: 366 },
        pathToNext: [
          { x: 198, y: 378 },
          { x: 192, y: 342 },
          { x: 146, y: 294 },
        ],
        labelSide: 'left',
        landmarkOffset: { dx: 46, dy: 4 },
      },
      {
        km: 1343,
        title: 'Lothlórien',
        mapLabel: 'Lothlórien',
        subtitle: 'Trecho de +153 km atravessando Khazad-dûm até a Floresta Dourada e os Argonath.',
        icon: 'waterfall',
        landmark: 'lothlorien',
        point: { x: 182, y: 266 },
        pathToNext: [
          { x: 204, y: 236 },
          { x: 168, y: 220 },
        ],
        labelSide: 'right',
        landmarkOffset: { dx: 52, dy: -22 },
      },
      {
        km: 2285,
        title: 'Pântanos Mortos',
        mapLabel: 'Pântanos Mortos',
        subtitle: 'Trecho de +942 km descendo o Rio Anduin, passando por Gondor até os Pântanos.',
        icon: 'castle',
        landmark: 'dead_marshes',
        point: { x: 128, y: 206 },
        pathToNext: [
          { x: 214, y: 204 },
          { x: 164, y: 176 },
          { x: 162, y: 144 },
          { x: 134, y: 104 },
        ],
        labelSide: 'left',
        landmarkOffset: { dx: 48, dy: 8 },
      },
      {
        km: 2863,
        title: 'Montanha da Perdição',
        mapLabel: 'Mont. Perdição',
        subtitle: 'Trecho final de +578 km via Portão Negro, Ithilien e Cirith Ungol!',
        icon: 'volcano',
        landmark: 'mount_doom',
        point: { x: 106, y: 64 },
        labelSide: 'right',
        landmarkOffset: { dx: -52, dy: -4 },
      },
    ],
  },
];

export type MiddleEarthAvatarId =
  | 'elf_m'
  | 'elf_f'
  | 'dwarf_m'
  | 'dwarf_f'
  | 'human_m'
  | 'human_f'
  | 'hobbit_m'
  | 'hobbit_f'
  | 'wizard_m'
  | 'wizard_f';

export interface MiddleEarthAvatarOption {
  id: MiddleEarthAvatarId;
  label: string;
  race: string;
  gender: 'M' | 'F';
  title: string;
  imageUrl: string;
  backImageUrl: string;
}

export const MIDDLE_EARTH_AVATARS: MiddleEarthAvatarOption[] = [
  {
    id: 'elf_m',
    label: 'Elfo',
    race: 'Elfos',
    gender: 'M',
    title: 'Patrulheiro Élfico',
    imageUrl: '/maps/avatars/elf_m.png',
    backImageUrl: '/maps/avatars-back/elf_m.png',
  },
  {
    id: 'elf_f',
    label: 'Elfa',
    race: 'Elfos',
    gender: 'F',
    title: 'Arqueira de Lórien',
    imageUrl: '/maps/avatars/elf_f.png',
    backImageUrl: '/maps/avatars-back/elf_f.png',
  },
  {
    id: 'dwarf_m',
    label: 'Anão',
    race: 'Anões',
    gender: 'M',
    title: 'Guerreiro de Erebor',
    imageUrl: '/maps/avatars/dwarf_m.png',
    backImageUrl: '/maps/avatars-back/dwarf_m.png',
  },
  {
    id: 'dwarf_f',
    label: 'Anã',
    race: 'Anões',
    gender: 'F',
    title: 'Guardiã das Montanhas',
    imageUrl: '/maps/avatars/dwarf_f.png',
    backImageUrl: '/maps/avatars-back/dwarf_f.png',
  },
  {
    id: 'human_m',
    label: 'Homem',
    race: 'Homens',
    gender: 'M',
    title: 'Guardião Dúnedain',
    imageUrl: '/maps/avatars/human_m.png',
    backImageUrl: '/maps/avatars-back/human_m.png',
  },
  {
    id: 'human_f',
    label: 'Mulher',
    race: 'Homens',
    gender: 'F',
    title: 'Escudeira de Rohan',
    imageUrl: '/maps/avatars/human_f.png',
    backImageUrl: '/maps/avatars-back/human_f.png',
  },
  {
    id: 'hobbit_m',
    label: 'Hobbit',
    race: 'Hobbits',
    gender: 'M',
    title: 'Aventureiro do Condado',
    imageUrl: '/maps/avatars/hobbit_m.png',
    backImageUrl: '/maps/avatars-back/hobbit_m.png',
  },
  {
    id: 'hobbit_f',
    label: 'Hobbit Mulher',
    race: 'Hobbits',
    gender: 'F',
    title: 'Viajante de Bolsão',
    imageUrl: '/maps/avatars/hobbit_f.png',
    backImageUrl: '/maps/avatars-back/hobbit_f.png',
  },
  {
    id: 'wizard_m',
    label: 'Mago',
    race: 'Istari',
    gender: 'M',
    title: 'Mago Cinzento',
    imageUrl: '/maps/avatars/wizard_m.png',
    backImageUrl: '/maps/avatars-back/wizard_m.png',
  },
  {
    id: 'wizard_f',
    label: 'Maga',
    race: 'Istari',
    gender: 'F',
    title: 'Feiticeira Esmeralda',
    imageUrl: '/maps/avatars/wizard_f.png',
    backImageUrl: '/maps/avatars-back/wizard_f.png',
  },
];

export interface ThirdPersonSceneInfo {
  imageUrl: string;
  regionLabel: string;
  atmosphereText: string;
}

/**
 * Escolhe o cenário 32-bit em 3ª pessoa (estrada à frente) mais fiel
 * ao ponto exato onde o corredor se encontra na rota atual.
 */
export function getThirdPersonSceneForLandmark(
  landmark: TolkienLandmarkId
): ThirdPersonSceneInfo {
  switch (landmark) {
    case 'hobbit_door':
    case 'bree_inn':
    case 'weathertop':
      return {
        imageUrl: '/maps/scenes/shire-road.jpg',
        regionLabel: 'Estradas de Eriador & Condado',
        atmosphereText: 'Colinas verdes, cercas de madeira e a Grande Estrada do Leste à sua frente.',
      };
    case 'three_trolls':
    case 'rivendell':
    case 'lothlorien':
    case 'fangorn':
      return {
        imageUrl: '/maps/scenes/forest-road.jpg',
        regionLabel: 'Vales Élficos & Florestas Antigas',
        atmosphereText: 'Árvores douradas, cachoeiras distantes e ar puro sob a copa élfica.',
      };
    case 'moria_gates':
      return {
        imageUrl: '/maps/scenes/moria-road.jpg',
        regionLabel: 'Montanhas Sombrias • Portas de Durin',
        atmosphereText: 'Trilha de pedra subindo rumo às muralhas de Khazad-dûm.',
      };
    case 'helms_deep':
    case 'minas_tirith':
    case 'osgiliath':
      return {
        imageUrl: '/maps/scenes/gondor-road.jpg',
        regionLabel: 'Planícies de Rohan & Gondor',
        atmosphereText: 'A Grande Estrada do Oeste rumo às muralhas brancas no horizonte.',
      };
    default:
      return {
        imageUrl: '/maps/scenes/mordor-road.jpg',
        regionLabel: 'Terras Sombrias de Mordor',
        atmosphereText: 'Estrada vulcânica sob o céu rubro em direção à Montanha da Perdição.',
      };
  }
}

export function getMiddleEarthAvatarById(avatarId?: string): MiddleEarthAvatarOption | undefined {
  if (!avatarId) return undefined;
  return MIDDLE_EARTH_AVATARS.find((a) => a.id === avatarId);
}

export interface JourneyAchievement {
  id: string;
  km: number;
  title: string;
  subtitle: string;
  /** 'distance' = conquista global por km; 'midpoint' = local entre marcos; 'checkpoint' = marco principal da rota */
  category: 'distance' | 'midpoint' | 'checkpoint';
  routeId?: string;
  betweenLabel?: string;
  badgeEmoji: string;
  /** Imagem 32-bit do marco (usada nas conquistas de Marcos Principais) */
  imageUrl?: string;
  tier: 'bronze' | 'silver' | 'gold' | 'legendary';
}

export const DISTANCE_ACHIEVEMENTS: JourneyAchievement[] = [
  {
    id: 'dist-5k',
    km: 5,
    title: 'Primeiro Passo Fora de Bolsão',
    subtitle: '"É perigoso sair pela sua porta..." — 5 km acumulados na jornada!',
    category: 'distance',
    badgeEmoji: '🥾',
    tier: 'bronze',
  },
  {
    id: 'dist-10k',
    km: 10,
    title: 'Caminhante do Condado',
    subtitle: '10 km percorridos pelas estradas verdes da Terra-Média.',
    category: 'distance',
    badgeEmoji: '🌿',
    tier: 'bronze',
  },
  {
    id: 'dist-21k',
    km: 21.1,
    title: 'Meia Maratona de Eriador',
    subtitle: '21,1 km completos com fôlego de patrulheiro!',
    category: 'distance',
    badgeEmoji: '🏹',
    tier: 'silver',
  },
  {
    id: 'dist-42k',
    km: 42.2,
    title: 'Maratonista da Terra-Média',
    subtitle: '42,2 km acumulados — resistência digna da Sociedade do Anel.',
    category: 'distance',
    badgeEmoji: '🏅',
    tier: 'silver',
  },
  {
    id: 'dist-100k',
    km: 100,
    title: 'Centurião de Gondor',
    subtitle: '100 km de pura constância rumo à Cidade Branca!',
    category: 'distance',
    badgeEmoji: '🛡️',
    tier: 'gold',
  },
  {
    id: 'dist-250k',
    km: 250,
    title: 'Guardião Dúnedain',
    subtitle: '250 km percorridos sob sol, chuva e trilhas antigas.',
    category: 'distance',
    badgeEmoji: '⚔️',
    tier: 'gold',
  },
  {
    id: 'dist-500k',
    km: 500,
    title: 'Lenda dos Dois Reinos',
    subtitle: '500 km acumulados — seu nome já ecoa de Rohan a Gondor!',
    category: 'distance',
    badgeEmoji: '👑',
    tier: 'legendary',
  },
  {
    id: 'dist-1000k',
    km: 1000,
    title: 'Portador da Chama Secreta',
    subtitle: '1.000 km lendários pela Terra-Média!',
    category: 'distance',
    badgeEmoji: '🔥',
    tier: 'legendary',
  },
];

export const ROUTE_MIDPOINT_ACHIEVEMENTS: JourneyAchievement[] = [
  // Condado -> Valfenda (737 km)
  {
    id: 'shire-buqueburgo',
    routeId: 'condado_valfenda',
    km: 30,
    title: 'Balsa de Buqueburgo',
    betweenLabel: 'Entre Bolsão e Bree',
    subtitle: 'Você cruzou o Rio Brandevin escapando dos Cavaleiros Negros!',
    category: 'midpoint',
    badgeEmoji: '⛵',
    tier: 'bronze',
  },
  {
    id: 'shire-bombadil',
    routeId: 'condado_valfenda',
    km: 110,
    title: 'Casa de Tom Bombadil',
    betweenLabel: 'Entre Bolsão e Bree',
    subtitle: 'Descanso merecido no coração da Floresta Velha.',
    category: 'midpoint',
    badgeEmoji: '🎶',
    tier: 'silver',
  },
  {
    id: 'shire-mosquitos',
    routeId: 'condado_valfenda',
    km: 290,
    title: 'Pântanos dos Mosquitos',
    betweenLabel: 'Entre Bree e Topo do Vento',
    subtitle: 'Guiado por Passolargo fora da estrada principal.',
    category: 'midpoint',
    badgeEmoji: '🧭',
    tier: 'silver',
  },
  {
    id: 'shire-estrada-trolls',
    routeId: 'condado_valfenda',
    km: 470,
    title: 'Bosque das Colinas',
    betweenLabel: 'Entre Topo do Vento e 3 Trolls',
    subtitle: 'Adentrando as florestas fechadas rumo à Última Ponte.',
    category: 'midpoint',
    badgeEmoji: '🌲',
    tier: 'gold',
  },
  {
    id: 'shire-vau-bruinen',
    routeId: 'condado_valfenda',
    km: 680,
    title: 'Vau do Bruinen',
    betweenLabel: 'Entre 3 Trolls e Valfenda',
    subtitle: 'As águas encantadas protegem a entrada final para Valfenda!',
    category: 'midpoint',
    badgeEmoji: '🌊',
    tier: 'legendary',
  },

  // Moria -> Minas Tirith (1.160 km)
  {
    id: 'gondor-khazad-dum',
    routeId: 'moria_minas_tirith',
    km: 64,
    title: 'Ponte de Khazad-dûm',
    betweenLabel: 'Entre Moria e Lothlórien',
    subtitle: '"Você não vai passar!" — travessia épica das profundezas de Moria.',
    category: 'midpoint',
    badgeEmoji: '🔥',
    tier: 'silver',
  },
  {
    id: 'gondor-argonath',
    routeId: 'moria_minas_tirith',
    km: 320,
    title: 'Os Argonath (Portões dos Reis)',
    betweenLabel: 'Entre Lothlórien e Fangorn',
    subtitle: 'Navegando sob o olhar imponente de Isildur e Anárion no Rio Anduin.',
    category: 'midpoint',
    badgeEmoji: '🗿',
    tier: 'gold',
  },
  {
    id: 'gondor-rauros',
    routeId: 'moria_minas_tirith',
    km: 430,
    title: 'Cataratas de Rauros',
    betweenLabel: 'Entre Lothlórien e Fangorn',
    subtitle: 'O estrondo das águas marca a virada rumo às terras de Rohan.',
    category: 'midpoint',
    badgeEmoji: '💧',
    tier: 'gold',
  },
  {
    id: 'gondor-rohan',
    routeId: 'moria_minas_tirith',
    km: 590,
    title: 'Planícies de Rohan',
    betweenLabel: 'Entre Fangorn e Abismo de Helm',
    subtitle: 'Passada firme pelos campos verdes dos Cavaleiros de Rohan!',
    category: 'midpoint',
    badgeEmoji: '🐎',
    tier: 'gold',
  },
  {
    id: 'gondor-edoras',
    routeId: 'moria_minas_tirith',
    km: 820,
    title: 'Edoras (Palácio Dourado)',
    betweenLabel: 'Entre Abismo de Helm e Minas Tirith',
    subtitle: 'Chegada a Meduseld, a capital dourada de Rohan.',
    category: 'midpoint',
    badgeEmoji: '🏰',
    tier: 'legendary',
  },
  {
    id: 'gondor-farois',
    routeId: 'moria_minas_tirith',
    km: 1020,
    title: 'Faróis de Gondor Acesos',
    betweenLabel: 'Entre Abismo de Helm e Minas Tirith',
    subtitle: 'Gondor pede auxílio — faltam poucos passos até a Cidade Branca!',
    category: 'midpoint',
    badgeEmoji: '🔥',
    tier: 'legendary',
  },

  // Caminho de Mordor (322 km)
  {
    id: 'mordor-ithilien',
    routeId: 'caminho_mordor',
    km: 25,
    title: 'Encruzilhada de Ithilien',
    betweenLabel: 'Entre Osgiliath e Minas Morgul',
    subtitle: 'Último refúgio verde antes das sombras do Vale de Morgul.',
    category: 'midpoint',
    badgeEmoji: '🌿',
    tier: 'bronze',
  },
  {
    id: 'mordor-escadaria',
    routeId: 'caminho_mordor',
    km: 72,
    title: 'Escadaria Sinuosa',
    betweenLabel: 'Entre Minas Morgul e Cirith Ungol',
    subtitle: 'Subida íngreme nas montanhas de Ephel Dúath!',
    category: 'midpoint',
    badgeEmoji: '⛰️',
    tier: 'silver',
  },
  {
    id: 'mordor-barad-dur',
    routeId: 'caminho_mordor',
    km: 145,
    title: 'Sombra de Barad-dûr',
    betweenLabel: 'Entre Cirith Ungol e Gorgoroth',
    subtitle: 'Seguindo firme sem desviar o foco sob o Olho de Sauron.',
    category: 'midpoint',
    badgeEmoji: '👁️',
    tier: 'gold',
  },
  {
    id: 'mordor-estrada-sauron',
    routeId: 'caminho_mordor',
    km: 270,
    title: 'Estrada de Sauron',
    betweenLabel: 'Entre Gorgoroth e Mont. Perdição',
    subtitle: 'Reta final pelas cinzas vulcânicas rumo às Fendas da Perdição!',
    category: 'midpoint',
    badgeEmoji: '🌋',
    tier: 'legendary',
  },

  // Jornada Completa do Anel (2.863 km)
  {
    id: 'full-bree',
    routeId: 'jornada_completa_anel',
    km: 217,
    title: 'Pônei Saltitante (Bree)',
    betweenLabel: 'Entre Bolsão e Valfenda',
    subtitle: 'Encontro com Passolargo na estalagem mais famosa de Eriador!',
    category: 'midpoint',
    badgeEmoji: '🍺',
    tier: 'silver',
  },
  {
    id: 'full-weathertop',
    routeId: 'jornada_completa_anel',
    km: 378,
    title: 'Topo do Vento (Amon Sûl)',
    betweenLabel: 'Entre Bolsão e Valfenda',
    subtitle: 'Acampamento nas ruínas da antiga torre de vigia.',
    category: 'midpoint',
    badgeEmoji: '🏛️',
    tier: 'silver',
  },
  {
    id: 'full-caradhras',
    routeId: 'jornada_completa_anel',
    km: 960,
    title: 'Passo de Caradhras',
    betweenLabel: 'Entre Valfenda e Moria',
    subtitle: 'Enfrentando a nevasca nas Montanhas Sombrias!',
    category: 'midpoint',
    badgeEmoji: '❄️',
    tier: 'gold',
  },
  {
    id: 'full-khazad',
    routeId: 'jornada_completa_anel',
    km: 1254,
    title: 'Ponte de Khazad-dûm',
    betweenLabel: 'Entre Moria e Lothlórien',
    subtitle: 'Travessia lendária pelas Minas de Moria.',
    category: 'midpoint',
    badgeEmoji: '🔥',
    tier: 'gold',
  },
  {
    id: 'full-argonath',
    routeId: 'jornada_completa_anel',
    km: 1810,
    title: 'Os Argonath & Rauros',
    betweenLabel: 'Entre Lothlórien e Pântanos Mortos',
    subtitle: 'Passando pelos Portões dos Reis no Grande Rio Anduin.',
    category: 'midpoint',
    badgeEmoji: '🗿',
    tier: 'legendary',
  },
  {
    id: 'full-portao-negro',
    routeId: 'jornada_completa_anel',
    km: 2560,
    title: 'O Portão Negro (Morannon)',
    betweenLabel: 'Entre Pântanos Mortos e Mont. Perdição',
    subtitle: 'Às portas de Mordor — últimos 300 km da jornada completa!',
    category: 'midpoint',
    badgeEmoji: '⚔️',
    tier: 'legendary',
  },
];

export function getMidpointAchievementsForRoute(routeId: string): JourneyAchievement[] {
  return ROUTE_MIDPOINT_ACHIEVEMENTS.filter((a) => a.routeId === routeId).sort(
    (a, b) => a.km - b.km
  );
}

/**
 * Retorna TODAS as conquistas da rota em ordem de km:
 * Marcos Principais (km > 0, com arte 32-bit) + Locais Entre Marcos.
 */
export function getRouteAllAchievements(route: JourneyRoute): JourneyAchievement[] {
  const checkpointAchievements: JourneyAchievement[] = route.checkpoints
    .filter((cp) => cp.km > 0)
    .map((cp) => {
      const isFinish = cp.km === route.totalKm;
      return {
        id: `cp-ach-${route.id}-${cp.km}`,
        routeId: route.id,
        km: cp.km,
        title: cp.title,
        subtitle: cp.subtitle,
        category: 'checkpoint',
        betweenLabel: isFinish ? `Marco Final • ${route.medalTitle}` : 'Marco Principal',
        badgeEmoji: isFinish ? '🏆' : '📍',
        imageUrl: `/maps/landmarks/${cp.landmark}.png`,
        tier: isFinish ? 'legendary' : 'gold',
      };
    });

  const midpoints = getMidpointAchievementsForRoute(route.id);
  return [...checkpointAchievements, ...midpoints].sort((a, b) => a.km - b.km);
}

export const DEFAULT_JOURNEY_ROUTE_ID = 'condado_valfenda';
export const DEFAULT_JOURNEY_START_DATE = '2026-01-01';

export function getJourneyRouteById(routeId?: string): JourneyRoute {
  return JOURNEY_ROUTES.find((r) => r.id === routeId) || JOURNEY_ROUTES[0];
}

/**
 * Monta a lista completa de pontos da trilha passando exatamente por cada marco
 * e pelas curvas intermediárias pintadas no mapa.
 */
export function getRoutePolyline(route: JourneyRoute): JourneyPoint[] {
  const pts: JourneyPoint[] = [];
  route.checkpoints.forEach((cp, idx) => {
    pts.push(cp.point);
    if (idx < route.checkpoints.length - 1 && cp.pathToNext?.length) {
      pts.push(...cp.pathToNext);
    }
  });
  return pts;
}

/**
 * Gera um path SVG suave a partir dos pontos de uma rota.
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
 * Calcula a posição (x, y) exata ao longo de uma sub-polilinha para t em [0, 1].
 */
export function samplePointAlongWaypoints(
  points: JourneyPoint[],
  progress01: number
): JourneyPoint {
  if (points.length === 0) return { x: 180, y: 320 };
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

function getPolylineLength(points: JourneyPoint[]): number {
  let len = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    len += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
  }
  return len;
}

/**
 * Calcula a posição exata (x, y) e a fração geométrica [0..1] da trilha
 * para uma distância real `km`, interpolando trecho a trecho entre os marcos.
 */
export function sampleRouteAtKm(
  route: JourneyRoute,
  km: number
): { point: JourneyPoint; pathFraction: number } {
  const cps = route.checkpoints;
  if (cps.length === 0) return { point: { x: 180, y: 320 }, pathFraction: 0 };
  if (cps.length === 1 || km <= cps[0].km) {
    return { point: cps[0].point, pathFraction: 0 };
  }
  if (km >= cps[cps.length - 1].km) {
    return { point: cps[cps.length - 1].point, pathFraction: 1 };
  }

  // Calcula o comprimento geométrico de cada trecho entre marcos consecutivos
  const legs: JourneyPoint[][] = [];
  const legLengths: number[] = [];
  let totalGeoLen = 0;

  for (let i = 0; i < cps.length - 1; i += 1) {
    const legPts: JourneyPoint[] = [
      cps[i].point,
      ...(cps[i].pathToNext || []),
      cps[i + 1].point,
    ];
    const len = getPolylineLength(legPts);
    legs.push(legPts);
    legLengths.push(len);
    totalGeoLen += len;
  }

  let accGeoLen = 0;
  for (let i = 0; i < cps.length - 1; i += 1) {
    const startKm = cps[i].km;
    const endKm = cps[i + 1].km;
    if (km <= endKm || i === cps.length - 2) {
      const span = endKm - startKm;
      const localT = span > 0 ? Math.max(0, Math.min(1, (km - startKm) / span)) : 0;
      const point = samplePointAlongWaypoints(legs[i], localT);
      const geoPos = accGeoLen + legLengths[i] * localT;
      const pathFraction = totalGeoLen > 0 ? geoPos / totalGeoLen : 0;
      return { point, pathFraction };
    }
    accGeoLen += legLengths[i];
  }

  return { point: cps[cps.length - 1].point, pathFraction: 1 };
}
