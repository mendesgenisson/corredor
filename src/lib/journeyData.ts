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
    shortName: 'A Sociedade do Anel',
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
    shortName: 'As Duas Torres',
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
    shortName: 'O Retorno do Rei',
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
  /** Sprite detalhado correndo de lado (usado no card personalizado de compartilhamento) */
  sideImageUrl?: string;
}

export const MIDDLE_EARTH_AVATARS: MiddleEarthAvatarOption[] = [
  {
    id: 'elf_m',
    label: 'Elfo',
    race: 'Elfos',
    gender: 'M',
    title: 'Patrulheiro Élfico',
    imageUrl: '/maps/avatars/elf_m.png',
    backImageUrl: '/maps/avatars-back/elf_m.png?v=4',
    sideImageUrl: '/maps/avatars-side/elf_m.png?v=4',
  },
  {
    id: 'elf_f',
    label: 'Elfa',
    race: 'Elfos',
    gender: 'F',
    title: 'Arqueira de Lórien',
    imageUrl: '/maps/avatars/elf_f.png',
    backImageUrl: '/maps/avatars-back/elf_f.png?v=4',
    sideImageUrl: '/maps/avatars-side/elf_f.png?v=4',
  },
  {
    id: 'dwarf_m',
    label: 'Anão',
    race: 'Anões',
    gender: 'M',
    title: 'Guerreiro de Khazad-dûm',
    imageUrl: '/maps/avatars/dwarf_m.png',
    backImageUrl: '/maps/avatars-back/dwarf_m.png?v=4',
    sideImageUrl: '/maps/avatars-side/dwarf_m.png?v=4',
  },
  {
    id: 'dwarf_f',
    label: 'Anã',
    race: 'Anões',
    gender: 'F',
    title: 'Guardiã de Khazad-dûm',
    imageUrl: '/maps/avatars/dwarf_f.png',
    backImageUrl: '/maps/avatars-back/dwarf_f.png?v=4',
    sideImageUrl: '/maps/avatars-side/dwarf_f.png?v=4',
  },
  {
    id: 'human_m',
    label: 'Homem',
    race: 'Homens',
    gender: 'M',
    title: 'Guardião Dúnedain',
    imageUrl: '/maps/avatars/human_m.png',
    backImageUrl: '/maps/avatars-back/human_m.png?v=4',
    sideImageUrl: '/maps/avatars-side/human_m.png?v=4',
  },
  {
    id: 'human_f',
    label: 'Mulher',
    race: 'Homens',
    gender: 'F',
    title: 'Escudeira de Rohan',
    imageUrl: '/maps/avatars/human_f.png',
    backImageUrl: '/maps/avatars-back/human_f.png?v=4',
    sideImageUrl: '/maps/avatars-side/human_f.png?v=4',
  },
  {
    id: 'hobbit_m',
    label: 'Hobbit',
    race: 'Hobbits',
    gender: 'M',
    title: 'Aventureiro do Condado',
    imageUrl: '/maps/avatars/hobbit_m.png',
    backImageUrl: '/maps/avatars-back/hobbit_m.png?v=4',
    sideImageUrl: '/maps/avatars-side/hobbit_m.png?v=4',
  },
  {
    id: 'hobbit_f',
    label: 'Hobbit Mulher',
    race: 'Hobbits',
    gender: 'F',
    title: 'Viajante de Bolsão',
    imageUrl: '/maps/avatars/hobbit_f.png',
    backImageUrl: '/maps/avatars-back/hobbit_f.png?v=4',
    sideImageUrl: '/maps/avatars-side/hobbit_f.png?v=4',
  },
  {
    id: 'wizard_m',
    label: 'Mago',
    race: 'Istari',
    gender: 'M',
    title: 'Mago Cinzento',
    imageUrl: '/maps/avatars/wizard_m.png',
    backImageUrl: '/maps/avatars-back/wizard_m.png?v=4',
    sideImageUrl: '/maps/avatars-side/wizard_m.png?v=4',
  },
  {
    id: 'wizard_f',
    label: 'Maga',
    race: 'Istari',
    gender: 'F',
    title: 'Feiticeira Esmeralda',
    imageUrl: '/maps/avatars/wizard_f.png',
    backImageUrl: '/maps/avatars-back/wizard_f.png?v=4',
    sideImageUrl: '/maps/avatars-side/wizard_f.png?v=4',
  },
];

export interface ThirdPersonSceneInfo {
  imageUrl: string;
  regionLabel: string;
  atmosphereText: string;
}

/**
 * Converte a imagem de estrada em 3ª pessoa (de frente) para a mesma paisagem
 * em perspectiva lateral (side-scrolling 2D) para o card do personagem correndo de lado.
 */
export function getSideScrollingSceneUrl(roadImageUrl: string): string {
  return roadImageUrl
    .replace('/maps/scenes/', '/maps/scenes-side/')
    .replace('-road.jpg', '-side.jpg');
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

/**
 * Retorna a paisagem 32-bit em 3ª pessoa mais fiel a uma conquista específica dos livros.
 */
export function getThirdPersonSceneForAchievement(
  achievement: JourneyAchievement,
  fallbackLandmark: TolkienLandmarkId = 'hobbit_door'
): ThirdPersonSceneInfo {
  const id = achievement.id.toLowerCase();

  // Condado / Eriador verde
  if (
    id.includes('dragao-verde') ||
    id.includes('buqueburgo') ||
    id.includes('trilha-passolargo') ||
    id.includes('mosquitos') ||
    id.includes('bree') ||
    id.includes('weathertop')
  ) {
    return {
      imageUrl: '/maps/scenes/shire-road.jpg',
      regionLabel: achievement.title,
      atmosphereText: achievement.subtitle,
    };
  }

  // Florestas, rios élficos, Ithilien verde, Fangorn, Valfenda, Lórien
  if (
    id.includes('salgueiro') ||
    id.includes('bombadil') ||
    id.includes('ultima-ponte') ||
    id.includes('estrada-trolls') ||
    id.includes('glorfindel') ||
    id.includes('bruinen') ||
    id.includes('presentes-galadriel') ||
    id.includes('entebate') ||
    id.includes('gandalf-branco') ||
    id.includes('queda-isengard') ||
    id.includes('henneth-annun') ||
    id.includes('ithilien') ||
    id.includes('anduin')
  ) {
    return {
      imageUrl: '/maps/scenes/forest-road.jpg',
      regionLabel: achievement.title,
      atmosphereText: achievement.subtitle,
    };
  }

  // Montanhas, túmulos, Moria, Caradhras, Cirith Ungol, Laracna, Emyn Muil
  if (
    id.includes('colinas-tumulos') ||
    id.includes('mazarbul') ||
    id.includes('khazad') ||
    id.includes('lago-espelho') ||
    id.includes('caradhras') ||
    id.includes('escadaria') ||
    id.includes('laracna') ||
    id.includes('torre-cirith') ||
    id.includes('emyn-muil')
  ) {
    return {
      imageUrl: '/maps/scenes/moria-road.jpg',
      regionLabel: achievement.title,
      atmosphereText: achievement.subtitle,
    };
  }

  // Planícies de Rohan, Argonath, Amon Hen, Edoras, Faróis de Gondor
  if (
    id.includes('argonath') ||
    id.includes('amon-hen') ||
    id.includes('tres-cacadores') ||
    id.includes('edoras') ||
    id.includes('farois')
  ) {
    return {
      imageUrl: '/maps/scenes/gondor-road.jpg',
      regionLabel: achievement.title,
      atmosphereText: achievement.subtitle,
    };
  }

  // Mordor, Portão Negro, Barad-dûr, Gorgoroth, Orodruin, Pântanos Mortos
  if (
    id.includes('marcha-orcs') ||
    id.includes('barad-dur') ||
    id.includes('estrela') ||
    id.includes('estrada-sauron') ||
    id.includes('portao-negro') ||
    id.includes('gorgoroth') ||
    id.includes('pantano') ||
    id.includes('dead_marshes')
  ) {
    return {
      imageUrl: '/maps/scenes/mordor-road.jpg',
      regionLabel: achievement.title,
      atmosphereText: achievement.subtitle,
    };
  }

  const base = getThirdPersonSceneForLandmark(fallbackLandmark);
  return {
    ...base,
    regionLabel: achievement.title,
    atmosphereText: achievement.subtitle,
  };
}

/**
 * Encontra a conquista de rota (marco ou história do livro) mais recente já alcançada pelo atleta.
 */
export function getLatestUnlockedRouteAchievement(
  route: JourneyRoute,
  completedKm: number
): JourneyAchievement | null {
  const all = getRouteAllAchievements(route);
  let latest: JourneyAchievement | null = null;
  for (const ach of all) {
    if (completedKm >= ach.km) {
      latest = ach;
    } else {
      break;
    }
  }
  return latest;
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
  /** 'distance' = conquista global por km; 'midpoint' = local entre marcos; 'checkpoint' = marco principal da rota; 'trilogy' = marco/evento do Mapa Completo da Trilogia */
  category: 'distance' | 'midpoint' | 'checkpoint' | 'trilogy';
  routeId?: string;
  betweenLabel?: string;
  badgeEmoji: string;
  /** Imagem 32-bit do marco (usada nas conquistas de Marcos Principais) */
  imageUrl?: string;
  /** Referência do livro e capítulo de O Senhor dos Anéis */
  bookRef?: string;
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
  // =========================================================================
  // 1. DO CONDADO A VALFENDA (737 km — A Sociedade do Anel, Livro I)
  // =========================================================================
  {
    id: 'shire-dragao-verde',
    routeId: 'condado_valfenda',
    km: 12,
    title: 'O Dragão Verde (Beira-d’Água)',
    betweenLabel: 'Entre Bolsão e Bree',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 2',
    subtitle:
      'Antes de deixar o Condado, a última caneca de cerveja e os rumores sobre figuras encapuzadas rondando as fronteiras.',
    category: 'midpoint',
    badgeEmoji: '🍺',
    tier: 'bronze',
  },
  {
    id: 'shire-buqueburgo',
    routeId: 'condado_valfenda',
    km: 30,
    title: 'Balsa de Buqueburgo',
    betweenLabel: 'Entre Bolsão e Bree',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 5',
    subtitle:
      'Sob a neblina do Rio Brandevin, Frodo, Sam, Merry e Pippin soltam as amarras e escapam por pouco do Cavaleiro Negro!',
    category: 'midpoint',
    badgeEmoji: '⛵',
    tier: 'bronze',
  },
  {
    id: 'shire-salgueiro',
    routeId: 'condado_valfenda',
    km: 65,
    title: 'O Velho Salgueiro-Homem',
    betweenLabel: 'Entre Bolsão e Bree',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 6',
    subtitle:
      'No coração da Floresta Velha, o salgueiro ancestral adormece os hobbits — até a cantoria alegre de Tom Bombadil libertá-los.',
    category: 'midpoint',
    badgeEmoji: '🌳',
    tier: 'bronze',
  },
  {
    id: 'shire-bombadil',
    routeId: 'condado_valfenda',
    km: 110,
    title: 'Casa de Tom Bombadil & Fruta d’Ouro',
    betweenLabel: 'Entre Bolsão e Bree',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 7',
    subtitle:
      'Refúgio de paz, fartura e canções na orla da Floresta Velha — o único lugar onde o Um Anel não tem poder sobre quem o veste.',
    category: 'midpoint',
    badgeEmoji: '🎶',
    tier: 'silver',
  },
  {
    id: 'shire-colinas-tumulos',
    routeId: 'condado_valfenda',
    km: 165,
    title: 'Colinas dos Túmulos (Lâminas de Arnor)',
    betweenLabel: 'Entre Bolsão e Bree',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 8',
    subtitle:
      'Resgatados da névoa da Criatura Tumular, os hobbits recebem as espadas antigas forjadas pelos Dúnedain contra Angmar.',
    category: 'midpoint',
    badgeEmoji: '⚔️',
    tier: 'silver',
  },
  {
    id: 'shire-trilha-passolargo',
    routeId: 'condado_valfenda',
    km: 260,
    title: 'As Trilhas Secretas de Passolargo',
    betweenLabel: 'Entre Bree e Topo do Vento',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 11',
    subtitle:
      'Após a emboscada em Bree, Aragorn abandona a Grande Estrada do Leste e guia a comitiva por atalhos ocultos dos Nazgûl.',
    category: 'midpoint',
    badgeEmoji: '🧭',
    tier: 'silver',
  },
  {
    id: 'shire-mosquitos',
    routeId: 'condado_valfenda',
    km: 315,
    title: 'Pântanos dos Mosquitos',
    betweenLabel: 'Entre Bree e Topo do Vento',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 11',
    subtitle:
      'Noites úmidas entre brejos e neblina — e ao longe, no horizonte leste, o lampejo misterioso de relâmpagos em Amon Sûl.',
    category: 'midpoint',
    badgeEmoji: '🦟',
    tier: 'silver',
  },
  {
    id: 'shire-ultima-ponte',
    routeId: 'condado_valfenda',
    km: 445,
    title: 'A Última Ponte (Berilo de Glorfindel)',
    betweenLabel: 'Entre Topo do Vento e 3 Trolls',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 12',
    subtitle:
      'Sobre as pedras da ponte do Rio Mitheithel, Aragorn encontra a joia verde deixada por Glorfindel garantindo passagem segura.',
    category: 'midpoint',
    badgeEmoji: '💎',
    tier: 'gold',
  },
  {
    id: 'shire-estrada-trolls',
    routeId: 'condado_valfenda',
    km: 510,
    title: 'Bosque das Colinas dos Trolls',
    betweenLabel: 'Entre Topo do Vento e 3 Trolls',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 12',
    subtitle:
      'Adentrando as florestas fechadas onde Bilbo Bolseiro outrora enganou três trolls da montanha até o nascer do sol.',
    category: 'midpoint',
    badgeEmoji: '🌲',
    tier: 'gold',
  },
  {
    id: 'shire-glorfindel',
    routeId: 'condado_valfenda',
    km: 625,
    title: 'Encontro com Glorfindel & Asfaloth',
    betweenLabel: 'Entre 3 Trolls e Valfenda',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 12',
    subtitle:
      'O senhor élfico de Valfenda encontra a comitiva na estrada e cede seu corcel branco a Frodo para a disparada final.',
    category: 'midpoint',
    badgeEmoji: '🐎',
    tier: 'gold',
  },
  {
    id: 'shire-vau-bruinen',
    routeId: 'condado_valfenda',
    km: 695,
    title: 'Vau do Bruinen',
    betweenLabel: 'Entre 3 Trolls e Valfenda',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 12',
    subtitle:
      'As águas encantadas evocadas por Elrond e Gandalf erguem-se em cavalos de espuma e varrem os Nove Cavaleiros Negros!',
    category: 'midpoint',
    badgeEmoji: '🌊',
    tier: 'legendary',
  },

  // =========================================================================
  // 2. DE MORIA A MINAS TIRITH (1.160 km — Livro II, III e V)
  // =========================================================================
  {
    id: 'gondor-mazarbul',
    routeId: 'moria_minas_tirith',
    km: 32,
    title: 'Câmara de Mazarbul (Túmulo de Balin)',
    betweenLabel: 'Entre Moria e Lothlórien',
    bookRef: 'A Sociedade do Anel • Livro II, Cap. 5',
    subtitle:
      '“Tambores, tambores nas profundezas!” — Gandalf lê as últimas páginas do Livro de Mazarbul antes do ataque dos orcs e do troll.',
    category: 'midpoint',
    badgeEmoji: '📜',
    tier: 'bronze',
  },
  {
    id: 'gondor-khazad-dum',
    routeId: 'moria_minas_tirith',
    km: 64,
    title: 'Ponte de Khazad-dûm',
    betweenLabel: 'Entre Moria e Lothlórien',
    bookRef: 'A Sociedade do Anel • Livro II, Cap. 5',
    subtitle:
      '“Você não pode passar!” — Gandalf enfrenta o Balrog de Morgoth sobre o abismo sem fundo para salvar a Sociedade.',
    category: 'midpoint',
    badgeEmoji: '🔥',
    tier: 'silver',
  },
  {
    id: 'gondor-lago-espelho',
    routeId: 'moria_minas_tirith',
    km: 108,
    title: 'Lago Espelho (Kheled-zâram)',
    betweenLabel: 'Entre Moria e Lothlórien',
    bookRef: 'A Sociedade do Anel • Livro II, Cap. 6',
    subtitle:
      'Mesmo sob o sol do meio-dia, as estrelas brilham nas águas imóveis onde Durin viu sua coroa refletida pela primeira vez.',
    category: 'midpoint',
    badgeEmoji: '🪞',
    tier: 'silver',
  },
  {
    id: 'gondor-presentes-galadriel',
    routeId: 'moria_minas_tirith',
    km: 235,
    title: 'Os Presentes de Galadriel',
    betweenLabel: 'Entre Lothlórien e Fangorn',
    bookRef: 'A Sociedade do Anel • Livro II, Cap. 8',
    subtitle:
      'Partindo de barco pelo Rio Anduin com pão lembas, mantos élficos, corda de hithlain e o Frasco da Luz de Eärendil.',
    category: 'midpoint',
    badgeEmoji: '✨',
    tier: 'silver',
  },
  {
    id: 'gondor-argonath',
    routeId: 'moria_minas_tirith',
    km: 320,
    title: 'Os Argonath (Portões dos Reis)',
    betweenLabel: 'Entre Lothlórien e Fangorn',
    bookRef: 'A Sociedade do Anel • Livro II, Cap. 9',
    subtitle:
      'Navegando sob o olhar imponente das estátuas colossais de Isildur e Anárion erguidas na fronteira norte de Gondor.',
    category: 'midpoint',
    badgeEmoji: '🗿',
    tier: 'gold',
  },
  {
    id: 'gondor-amon-hen',
    routeId: 'moria_minas_tirith',
    km: 405,
    title: 'Amon Hen & A Trompa de Boromir',
    betweenLabel: 'Entre Lothlórien e Fangorn',
    bookRef: 'As Duas Torres • Livro III, Cap. 1',
    subtitle:
      'O som da grande Trompa de Gondor ecoa pelas encostas de Parth Galen enquanto Boromir defende Merry e Pippin até o fim.',
    category: 'midpoint',
    badgeEmoji: '📯',
    tier: 'gold',
  },
  {
    id: 'gondor-tres-cacadores',
    routeId: 'moria_minas_tirith',
    km: 465,
    title: 'A Caçada dos Três Caçadores',
    betweenLabel: 'Entre Lothlórien e Fangorn',
    bookRef: 'As Duas Torres • Livro III, Cap. 2',
    subtitle:
      'Aragorn, Legolas e Gimli correm 45 léguas em quatro dias sem descanso pelas planícies de Rohan atrás dos Uruk-hai!',
    category: 'midpoint',
    badgeEmoji: '🏃',
    tier: 'gold',
  },
  {
    id: 'gondor-entebate',
    routeId: 'moria_minas_tirith',
    km: 575,
    title: 'O Entebate de Barbárvore',
    betweenLabel: 'Entre Fangorn e Abismo de Helm',
    bookRef: 'As Duas Torres • Livro III, Cap. 4',
    subtitle:
      'Após três dias de deliberação em Fangorn, os Pastores de Árvores despertam sua fúria e decidem marchar sobre Isengard!',
    category: 'midpoint',
    badgeEmoji: '🌳',
    tier: 'gold',
  },
  {
    id: 'gondor-gandalf-branco',
    routeId: 'moria_minas_tirith',
    km: 630,
    title: 'O Retorno de Gandalf, o Branco',
    betweenLabel: 'Entre Fangorn e Abismo de Helm',
    bookRef: 'As Duas Torres • Livro III, Cap. 5',
    subtitle:
      'Na orla de Fangorn, o mago enviado de volta até o fim de sua tarefa reencontra Aragorn, Legolas e Gimli montado em Scadufax.',
    category: 'midpoint',
    badgeEmoji: '🤍',
    tier: 'gold',
  },
  {
    id: 'gondor-queda-isengard',
    routeId: 'moria_minas_tirith',
    km: 765,
    title: 'Os Huorns & A Queda de Isengard',
    betweenLabel: 'Entre Abismo de Helm e Minas Tirith',
    bookRef: 'As Duas Torres • Livro III, Cap. 8–9',
    subtitle:
      'Os Ents rompem a represa do Rio Isen e inundam Orthanc enquanto a floresta sombria de Huorns cerca o Abismo de Helm.',
    category: 'midpoint',
    badgeEmoji: '🌊',
    tier: 'gold',
  },
  {
    id: 'gondor-edoras',
    routeId: 'moria_minas_tirith',
    km: 870,
    title: 'Edoras (Palácio Dourado de Meduseld)',
    betweenLabel: 'Entre Abismo de Helm e Minas Tirith',
    bookRef: 'As Duas Torres • Livro III, Cap. 6',
    subtitle:
      'O Rei Théoden desperta do veneno de Língua de Cobra, empunha novamente Herugrim e convoca os Cavaleiros de Rohan.',
    category: 'midpoint',
    badgeEmoji: '🏰',
    tier: 'legendary',
  },
  {
    id: 'gondor-farois',
    routeId: 'moria_minas_tirith',
    km: 1030,
    title: 'Faróis de Gondor & Senda dos Mortos',
    betweenLabel: 'Entre Abismo de Helm e Minas Tirith',
    bookRef: 'O Retorno do Rei • Livro V, Cap. 1–2',
    subtitle:
      'Os sete faróis das Montanhas Brancas se acendem de Amon Dîn a Halifirien: Gondor pede auxílio e a Seta Vermelha parte!',
    category: 'midpoint',
    badgeEmoji: '🔥',
    tier: 'legendary',
  },

  // =========================================================================
  // 3. O CAMINHO DE MORDOR (322 km — Livro IV e VI)
  // =========================================================================
  {
    id: 'mordor-henneth-annun',
    routeId: 'caminho_mordor',
    km: 18,
    title: 'Henneth Annûn (Refúgio de Faramir)',
    betweenLabel: 'Entre Osgiliath e Minas Morgul',
    bookRef: 'As Duas Torres • Livro IV, Cap. 5',
    subtitle:
      'Atrás da cortina da cachoeira secreta em Ithilien, Faramir mostra sua nobreza e recusa tocar no Um Anel.',
    category: 'midpoint',
    badgeEmoji: '💧',
    tier: 'bronze',
  },
  {
    id: 'mordor-ithilien',
    routeId: 'caminho_mordor',
    km: 38,
    title: 'A Encruzilhada do Rei Caído',
    betweenLabel: 'Entre Osgiliath e Minas Morgul',
    bookRef: 'As Duas Torres • Livro IV, Cap. 7',
    subtitle:
      'Um último raio de sol ilumina flores douradas crescendo sobre a estátua caída: “Olhe, Sam! O Rei tem uma coroa outra vez!”',
    category: 'midpoint',
    badgeEmoji: '👑',
    tier: 'bronze',
  },
  {
    id: 'mordor-escadaria',
    routeId: 'caminho_mordor',
    km: 68,
    title: 'Escadaria Reta & Escadaria Sinuosa',
    betweenLabel: 'Entre Minas Morgul e Cirith Ungol',
    bookRef: 'As Duas Torres • Livro IV, Cap. 8',
    subtitle:
      'Subindo centenas de degraus talhados na rocha negra de Ephel Dúath enquanto o exército de Minas Morgul marcha abaixo.',
    category: 'midpoint',
    badgeEmoji: '⛰️',
    tier: 'silver',
  },
  {
    id: 'mordor-laracna',
    routeId: 'caminho_mordor',
    km: 80,
    title: 'A Toca de Laracna (Torech Ungol)',
    betweenLabel: 'Entre Minas Morgul e Cirith Ungol',
    bookRef: 'As Duas Torres • Livro IV, Cap. 9',
    subtitle:
      'Na escuridão sufocante do túnel, o Frasco de Galadriel brilha como estrela e Sam enfrenta a aranha ancestral com a Ferroada!',
    category: 'midpoint',
    badgeEmoji: '🕷️',
    tier: 'silver',
  },
  {
    id: 'mordor-torre-cirith',
    routeId: 'caminho_mordor',
    km: 120,
    title: 'Fuga da Torre de Cirith Ungol',
    betweenLabel: 'Entre Cirith Ungol e Gorgoroth',
    bookRef: 'O Retorno do Rei • Livro VI, Cap. 1',
    subtitle:
      'Sam resgata Frodo do topo da torre durante a briga entre os orcs e os dois partem disfarçados rumo ao interior de Mordor.',
    category: 'midpoint',
    badgeEmoji: '🗡️',
    tier: 'gold',
  },
  {
    id: 'mordor-marcha-orcs',
    routeId: 'caminho_mordor',
    km: 158,
    title: 'A Marcha Forçada em Udûn',
    betweenLabel: 'Entre Cirith Ungol e Gorgoroth',
    bookRef: 'O Retorno do Rei • Livro VI, Cap. 2',
    subtitle:
      'Arrastados por engano para uma fila de orcs marchando rumo ao Portão Negro, os hobbits escapam na confusão da noite.',
    category: 'midpoint',
    badgeEmoji: '👁️',
    tier: 'gold',
  },
  {
    id: 'mordor-barad-dur',
    routeId: 'caminho_mordor',
    km: 185,
    title: 'Sombra de Barad-dûr',
    betweenLabel: 'Entre Cirith Ungol e Gorgoroth',
    bookRef: 'O Retorno do Rei • Livro VI, Cap. 2',
    subtitle:
      'Sob o céu de cinzas de Gorgoroth, a Torre Escura se ergue ao norte enquanto o Olho de Sauron vigia o exército de Aragorn.',
    category: 'midpoint',
    badgeEmoji: '🗼',
    tier: 'gold',
  },
  {
    id: 'mordor-estrela',
    routeId: 'caminho_mordor',
    km: 255,
    title: 'A Estrela Acima das Nuvens de Mordor',
    betweenLabel: 'Entre Gorgoroth e Mont. Perdição',
    bookRef: 'O Retorno do Rei • Livro VI, Cap. 2',
    subtitle:
      'Numa fenda entre as nuvens sombrias, Sam avista uma estrela branca e compreende que nenhuma sombra pode durar para sempre.',
    category: 'midpoint',
    badgeEmoji: '⭐',
    tier: 'legendary',
  },
  {
    id: 'mordor-estrada-sauron',
    routeId: 'caminho_mordor',
    km: 292,
    title: 'Sam Carrega Frodo em Orodruin',
    betweenLabel: 'Entre Gorgoroth e Mont. Perdição',
    bookRef: 'O Retorno do Rei • Livro VI, Cap. 3',
    subtitle:
      '“Não posso carregar o Anel por você, mas posso carregar você!” — o gesto mais heroico na reta final até as Fendas da Perdição!',
    category: 'midpoint',
    badgeEmoji: '🌋',
    tier: 'legendary',
  },

  // =========================================================================
  // 4. JORNADA COMPLETA DO ANEL (2.863 km — Trilogia Completa)
  // =========================================================================
  {
    id: 'full-bombadil',
    routeId: 'jornada_completa_anel',
    km: 110,
    title: 'Floresta Velha & Tom Bombadil',
    betweenLabel: 'Entre Bolsão e Valfenda',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 6–7',
    subtitle:
      'O primeiro grande desvio fora do Condado, salvos do Velho Salgueiro-Homem pelas canções alegres de Tom Bombadil.',
    category: 'midpoint',
    badgeEmoji: '🎶',
    tier: 'bronze',
  },
  {
    id: 'full-bree',
    routeId: 'jornada_completa_anel',
    km: 217,
    title: 'Pônei Saltitante (Bree)',
    betweenLabel: 'Entre Bolsão e Valfenda',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 9',
    subtitle:
      'Encontro com Passolargo no canto sombrio da estalagem de Carrapicho — onde começa a aliança com o herdeiro de Isildur.',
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
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 11',
    subtitle:
      'Acampamento nas ruínas da antiga torre de vigia e o confronto noturno contra os cinco Espectros do Anel.',
    category: 'midpoint',
    badgeEmoji: '🏛️',
    tier: 'silver',
  },
  {
    id: 'full-bruinen',
    routeId: 'jornada_completa_anel',
    km: 590,
    title: 'Três Trolls & Vau do Bruinen',
    betweenLabel: 'Entre Bolsão e Valfenda',
    bookRef: 'A Sociedade do Anel • Livro I, Cap. 12',
    subtitle:
      'Seguindo os passos de Bilbo até a enchente encantada do Rio Bruinen que detém os Nove às portas de Valfenda.',
    category: 'midpoint',
    badgeEmoji: '🌊',
    tier: 'silver',
  },
  {
    id: 'full-caradhras',
    routeId: 'jornada_completa_anel',
    km: 960,
    title: 'A Nevasca de Caradhras',
    betweenLabel: 'Entre Valfenda e Moria',
    bookRef: 'A Sociedade do Anel • Livro II, Cap. 3',
    subtitle:
      'A montanha cruel barra a passagem da Sociedade com tempestades de neve, forçando o caminho sombrio sob a terra.',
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
    bookRef: 'A Sociedade do Anel • Livro II, Cap. 5',
    subtitle:
      'Nas profundezas de Moria, Gandalf enfrenta o Balrog sobre a ponte estreita para garantir a fuga dos companheiros.',
    category: 'midpoint',
    badgeEmoji: '🔥',
    tier: 'gold',
  },
  {
    id: 'full-anduin',
    routeId: 'jornada_completa_anel',
    km: 1580,
    title: 'Descida do Grande Rio Anduin',
    betweenLabel: 'Entre Lothlórien e Pântanos Mortos',
    bookRef: 'A Sociedade do Anel • Livro II, Cap. 9',
    subtitle:
      'Navegando nos barcos élficos de Lórien com pão lembas e mantos cinzentos sob a proteção das estrelas.',
    category: 'midpoint',
    badgeEmoji: '🛶',
    tier: 'gold',
  },
  {
    id: 'full-argonath',
    routeId: 'jornada_completa_anel',
    km: 1810,
    title: 'Os Argonath & A Dissolução da Sociedade',
    betweenLabel: 'Entre Lothlórien e Pântanos Mortos',
    bookRef: 'A Sociedade do Anel • Livro II, Cap. 9–10',
    subtitle:
      'Passando pelos Portões dos Reis até Amon Hen, onde Frodo decide seguir sozinho para Mordor — mas Sam se recusa a deixá-lo.',
    category: 'midpoint',
    badgeEmoji: '🗿',
    tier: 'legendary',
  },
  {
    id: 'full-emyn-muil',
    routeId: 'jornada_completa_anel',
    km: 2050,
    title: 'Emyn Muil & O Juramento de Gollum',
    betweenLabel: 'Entre Lothlórien e Pântanos Mortos',
    bookRef: 'As Duas Torres • Livro IV, Cap. 1',
    subtitle:
      'No labirinto de rochas afiadas, Frodo poupa Sméagol e o faz jurar sobre o Precioso guiá-los até Mordor.',
    category: 'midpoint',
    badgeEmoji: '💍',
    tier: 'legendary',
  },
  {
    id: 'full-portao-negro',
    routeId: 'jornada_completa_anel',
    km: 2450,
    title: 'O Portão Negro (Morannon)',
    betweenLabel: 'Entre Pântanos Mortos e Mont. Perdição',
    bookRef: 'As Duas Torres • Livro IV, Cap. 3',
    subtitle:
      'Diante das muralhas intransponíveis de Morannon, Gollum revela a passagem secreta ao sul por Ithilien e Cirith Ungol.',
    category: 'midpoint',
    badgeEmoji: '⚔️',
    tier: 'legendary',
  },
  {
    id: 'full-ithilien-laracna',
    routeId: 'jornada_completa_anel',
    km: 2610,
    title: 'Henneth Annûn & A Toca de Laracna',
    betweenLabel: 'Entre Pântanos Mortos e Mont. Perdição',
    bookRef: 'As Duas Torres • Livro IV, Cap. 5–9',
    subtitle:
      'Do refúgio de Faramir em Ithilien à escuridão de Torech Ungol: a luz de Eärendil e a lealdade de Sam salvam a missão.',
    category: 'midpoint',
    badgeEmoji: '🕷️',
    tier: 'legendary',
  },
  {
    id: 'full-gorgoroth-orodruin',
    routeId: 'jornada_completa_anel',
    km: 2750,
    title: 'Gorgoroth & A Subida de Orodruin',
    betweenLabel: 'Entre Pântanos Mortos e Mont. Perdição',
    bookRef: 'O Retorno do Rei • Livro VI, Cap. 2–3',
    subtitle:
      'Últimos passos pelo planalto de cinzas sob a estrela de esperança até Sam carregar Frodo encosta acima!',
    category: 'midpoint',
    badgeEmoji: '🌋',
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

export interface GuildRoleOption {
  id: 'lider' | 'vice_lider' | 'capitao' | 'guardiao' | 'membro';
  label: string;
  emoji: string;
}

export const GUILD_ROLE_OPTIONS: GuildRoleOption[] = [
  { id: 'lider', label: 'Líder', emoji: '👑' },
  { id: 'vice_lider', label: 'Vice-Líder', emoji: '🛡️' },
  { id: 'capitao', label: 'Capitão', emoji: '⚔️' },
  { id: 'guardiao', label: 'Guardião', emoji: '🏹' },
  { id: 'membro', label: 'Membro', emoji: '🥾' },
];

export function getGuildRoleOption(
  role?: 'lider' | 'vice_lider' | 'capitao' | 'guardiao' | 'membro'
): GuildRoleOption {
  return GUILD_ROLE_OPTIONS.find((r) => r.id === role) || GUILD_ROLE_OPTIONS[4];
}

export const DEFAULT_JOURNEY_ROUTE_ID = 'condado_valfenda';
export const DEFAULT_JOURNEY_START_DATE = '2026-01-01';

/** As 3 etapas sequenciais da trilogia (Livro I → Livro II → Livro III) */
export const BOOK_JOURNEY_ROUTES: JourneyRoute[] = JOURNEY_ROUTES.filter(
  (r) => r.id !== 'jornada_completa_anel'
);

/** Mapa geral completo da trilogia (somente visualização panorâmica) */
export const FULL_TRILOGY_ROUTE: JourneyRoute =
  JOURNEY_ROUTES.find((r) => r.id === 'jornada_completa_anel') || JOURNEY_ROUTES[0];

/** Quilometragem acumulada necessária para desbloquear cada livro na sequência */
export const BOOK_SEQUENCE_OFFSETS: Record<string, number> = {
  condado_valfenda: 0,
  moria_minas_tirith: 737,
  caminho_mordor: 737 + 1160, // 1.897 km
};

export const TRILOGY_BOOKS_TOTAL_KM = 737 + 1160 + 322; // 2.219 km

export interface SequentialBookProgress {
  bookNumber: 1 | 2 | 3;
  offsetKm: number;
  bookKm: number;
  unlocked: boolean;
  completed: boolean;
  unlockRemainingKm: number;
}

export function getBookProgressForTotalKm(
  routeId: string,
  rawTotalKm: number
): SequentialBookProgress {
  const safeTotal = Math.max(0, rawTotalKm);
  const route = BOOK_JOURNEY_ROUTES.find((r) => r.id === routeId) || BOOK_JOURNEY_ROUTES[0];
  const offsetKm = BOOK_SEQUENCE_OFFSETS[route.id] ?? 0;
  const bookNumber: 1 | 2 | 3 =
    route.id === 'caminho_mordor' ? 3 : route.id === 'moria_minas_tirith' ? 2 : 1;
  const unlocked = safeTotal >= offsetKm;
  const unlockRemainingKm = Math.max(0, Number((offsetKm - safeTotal).toFixed(1)));
  const bookKm = unlocked
    ? Math.min(route.totalKm, Number((safeTotal - offsetKm).toFixed(2)))
    : 0;
  const completed = bookKm >= route.totalKm;
  return {
    bookNumber,
    offsetKm,
    bookKm,
    unlocked,
    completed,
    unlockRemainingKm,
  };
}

export function getActiveBookRouteForTotalKm(rawTotalKm: number): JourneyRoute {
  if (rawTotalKm >= BOOK_SEQUENCE_OFFSETS.caminho_mordor) {
    return BOOK_JOURNEY_ROUTES[2];
  }
  if (rawTotalKm >= BOOK_SEQUENCE_OFFSETS.moria_minas_tirith) {
    return BOOK_JOURNEY_ROUTES[1];
  }
  return BOOK_JOURNEY_ROUTES[0];
}

export function getFullMapKmFromTrilogyKm(rawTotalKm: number): number {
  const ratio = Math.max(0, Math.min(1, rawTotalKm / TRILOGY_BOOKS_TOTAL_KM));
  return Number((ratio * FULL_TRILOGY_ROUTE.totalKm).toFixed(2));
}

/**
 * Converte uma distância no Mapa Completo (0..2.863 km) para a quilometragem
 * real acumulada nos 3 livros sequenciais (0..2.219 km), garantindo que as
 * conquistas do Mapa Completo (como Pântanos Mortos, Caradhras, Emyn Muil e Portão Negro)
 * desbloqueiem no instante exato em que o personagem cruzar o marco!
 */
export function getTrilogyKmFromFullMapKm(fullMapKm: number): number {
  const ratio = Math.max(0, Math.min(1, fullMapKm / FULL_TRILOGY_ROUTE.totalKm));
  return Math.round(ratio * TRILOGY_BOOKS_TOTAL_KM);
}

/**
 * Retorna as conquistas da Trilogia / Mapa Completo (incluindo Pântanos Mortos,
 * Caradhras, Emyn Muil e Portão Negro), desbloqueadas automaticamente pelo total
 * de km acumulados nos 3 livros.
 */
export function getFullTrilogyAchievements(): JourneyAchievement[] {
  const cpAchievements: JourneyAchievement[] = FULL_TRILOGY_ROUTE.checkpoints
    .filter((cp) => cp.km > 0)
    .map((cp) => {
      const isFinish = cp.km === FULL_TRILOGY_ROUTE.totalKm;
      const trilogyKm = getTrilogyKmFromFullMapKm(cp.km);
      return {
        id: `trilogy-cp-${cp.landmark}-${cp.km}`,
        routeId: FULL_TRILOGY_ROUTE.id,
        km: trilogyKm,
        title: cp.title,
        subtitle: cp.subtitle,
        category: 'trilogy',
        betweenLabel: isFinish
          ? `Mapa Completo • ${FULL_TRILOGY_ROUTE.medalTitle}`
          : 'Marco do Mapa Completo',
        bookRef:
          cp.landmark === 'dead_marshes'
            ? 'As Duas Torres • Livro IV, Cap. 2'
            : cp.landmark === 'rivendell'
              ? 'A Sociedade do Anel • Livro II, Cap. 2'
              : cp.landmark === 'moria_gates'
                ? 'A Sociedade do Anel • Livro II, Cap. 4'
                : cp.landmark === 'lothlorien'
                  ? 'A Sociedade do Anel • Livro II, Cap. 6'
                  : 'O Retorno do Rei • Livro VI, Cap. 3',
        badgeEmoji: isFinish ? '👑' : '🗺️',
        imageUrl: `/maps/landmarks/${cp.landmark}.png`,
        tier: isFinish ? 'legendary' : cp.landmark === 'dead_marshes' ? 'legendary' : 'gold',
      };
    });

  // Eventos exclusivos do Mapa Completo que conectam os 3 livros
  const exclusiveMidpointIds = new Set([
    'full-caradhras',
    'full-anduin',
    'full-emyn-muil',
    'full-portao-negro',
  ]);

  const extraMidpoints: JourneyAchievement[] = ROUTE_MIDPOINT_ACHIEVEMENTS.filter((a) =>
    exclusiveMidpointIds.has(a.id)
  ).map((a) => ({
    ...a,
    id: `trilogy-${a.id}`,
    km: getTrilogyKmFromFullMapKm(a.km),
    category: 'trilogy',
    betweenLabel: 'Travessia da Trilogia • Mapa Completo',
  }));

  return [...cpAchievements, ...extraMidpoints].sort((a, b) => a.km - b.km);
}

export function getJourneyRouteById(routeId?: string): JourneyRoute {
  const found = BOOK_JOURNEY_ROUTES.find((r) => r.id === routeId);
  return found || BOOK_JOURNEY_ROUTES[0];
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
