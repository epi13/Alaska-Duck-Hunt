import type { CampaignLocationId } from '../core/campaign/campaign-progression';
import type { Weather } from '../core/round-generator';
import { projectOntoGeometry, type NormalizedPoint } from '../core/scenes/scene-map';
import { sceneMapByLocation } from './scene-maps';
import type {
  ScenePropLayout,
  ScenePropPlacement,
  ScenePropType,
} from '../core/scenes/scene-props';
import type { HabitatAtlas } from './scene-art';
import { scenePropLayoutByLocation } from './scene-props';

export interface CampaignCover {
  readonly id: string;
  readonly label: string;
  readonly regionId: string;
  readonly point: NormalizedPoint;
  readonly cue: 'scent' | 'water';
  readonly frame: number;
  readonly type: ScenePropType;
  readonly scale: number;
}

export interface CampaignHabitat {
  readonly season: string;
  readonly notes: string;
  readonly weather: Weather;
  readonly seconds: number;
  readonly cadenceMs: number;
  readonly targets: readonly string[];
  readonly lookalikes: readonly string[];
  readonly protectedBirds?: readonly string[];
  readonly atlas: HabitatAtlas;
  readonly covers: readonly CampaignCover[];
  readonly motion: {
    readonly gust: number;
    readonly water: 'pond' | 'tide' | 'current' | 'surf' | 'none';
    readonly mist: number;
    readonly drift: number;
  };
}

const cover = (
  id: string,
  label: string,
  regionId: string,
  x: number,
  y: number,
  frame: number,
  type: ScenePropType,
  scale: number,
  cue: CampaignCover['cue'] = 'scent',
): CampaignCover => ({ id, label, regionId, point: { x, y }, frame, type, scale, cue });

export const campaignHabitats: Readonly<Record<CampaignLocationId, CampaignHabitat>> = {
  matsu: {
    season: 'Early autumn',
    notes:
      'Sedge screens the marsh pools. The husky works the grassy bank, and small groups of dabbling ducks lift from the edges.',
    weather: 'clear',
    seconds: 75,
    cadenceMs: 5_800,
    targets: ['mallard', 'wigeon', 'teal', 'pintail'],
    lookalikes: ['canada-goose'],
    atlas: 'southcentral-wetland',
    motion: { gust: 0.85, water: 'pond', mist: 0.12, drift: 0.2 },
    covers: [
      cover('pond-reeds', 'pond reeds', 'matsu-sedge', 0.446, 0.826, 0, 'reed', 0.66),
      cover('left-sedge', 'sedge clumps', 'matsu-sedge', 0.301, 0.831, 1, 'sedge', 0.64),
      cover('pond-bend', 'pond bend', 'matsu-waterline', 0.565, 0.808, 11, 'aquaticPlant', 0.64),
    ],
  },
  cook: {
    season: 'Autumn tide',
    notes: 'Saltmarsh gives way to mudflats. Watch the beach grass and the shifting tide line.',
    weather: 'wind',
    seconds: 80,
    cadenceMs: 5_850,
    targets: ['pintail', 'wigeon', 'canada-goose', 'teal'],
    lookalikes: ['brant'],
    atlas: 'coastal-delta',
    motion: { gust: 1.35, water: 'tide', mist: 0.08, drift: 0.3 },
    covers: [
      cover('salt-sedge', 'saltmarsh sedge', 'cook-saltmarsh', 0.374, 0.836, 3, 'sedge', 0.72),
      cover('tide-rim', 'tide line', 'cook-tide-line', 0.542, 0.736, 2, 'grass', 0.53),
      cover(
        'tidal-shallows',
        'shallow tide channel',
        'cook-braided-shallows',
        0.572,
        0.652,
        12,
        'shorelineEdge',
        0.81,
        'water',
      ),
    ],
  },
  copper: {
    season: 'Autumn passage',
    notes:
      'Rain moves across braided channels. Willow and sedge break up the banks and hide birds on the small islands.',
    weather: 'rain',
    seconds: 85,
    cadenceMs: 5_750,
    targets: ['mallard', 'teal', 'pintail', 'canada-goose'],
    lookalikes: ['crane'],
    atlas: 'coastal-delta',
    motion: { gust: 1.28, water: 'current', mist: 0.31, drift: 0.19 },
    covers: [
      cover('delta-sedge', 'delta sedge', 'copper-sedge-islands', 0.574, 0.811, 0, 'reed', 0.74),
      cover(
        'channel-bend',
        'braided channel edge',
        'copper-channel-edge',
        0.471,
        0.754,
        14,
        'shorelineEdge',
        0.77,
        'water',
      ),
      cover('island-cove', 'sedge island', 'copper-sedge-islands', 0.719, 0.789, 3, 'sedge', 0.68),
    ],
  },
  yk: {
    season: 'Early fall staging',
    notes:
      'Low sedges and dark tidal channels mute silhouettes. Spectacled Eiders are protected and never targets.',
    weather: 'fog',
    seconds: 85,
    cadenceMs: 5_750,
    targets: ['pintail', 'wigeon', 'goose', 'teal'],
    lookalikes: [],
    protectedBirds: ['spectacled'],
    atlas: 'western-tundra',
    motion: { gust: 0.95, water: 'tide', mist: 0.68, drift: 0.25 },
    covers: [
      cover('peat-sedge', 'peat-bank sedge', 'yk-sedge', 0.574, 0.799, 3, 'sedge', 0.65),
      cover('silt-rim', 'mudflat fringe', 'yk-dark-mud', 0.427, 0.765, 3, 'sedge', 0.49),
      cover(
        'tidal-slough',
        'tidal slough',
        'yk-tidal-channels',
        0.565,
        0.633,
        15,
        'shorelineEdge',
        0.77,
        'water',
      ),
    ],
  },
  interior: {
    season: 'Early autumn',
    notes:
      'Look for resident Spruce Grouse in the spruce understory, and waterfowl separately along the slough.',
    weather: 'wind',
    seconds: 85,
    cadenceMs: 5_700,
    targets: ['grouse', 'mallard', 'goldeneye'],
    lookalikes: ['teal'],
    atlas: 'boreal-interior',
    motion: { gust: 0.73, water: 'current', mist: 0.24, drift: 0.67 },
    covers: [
      cover(
        'spruce-screen',
        'spruce understory',
        'interior-spruce-floor',
        0.407,
        0.859,
        5,
        'willow',
        0.79,
      ),
      cover('slough-sedge', 'slough-bank sedge', 'interior-marsh', 0.489, 0.817, 3, 'sedge', 0.66),
      cover(
        'backwater',
        'spruce slough',
        'interior-slough',
        0.569,
        0.617,
        13,
        'shorelineEdge',
        0.69,
        'water',
      ),
    ],
  },
  arctic: {
    season: 'Late-summer departure',
    notes:
      'Short sedges, dwarf willows and shallow tundra ponds. The migratory birds move before winter sets in.',
    weather: 'wind',
    seconds: 85,
    cadenceMs: 5_600,
    targets: ['pintail', 'goose', 'scaup'],
    lookalikes: [],
    protectedBirds: ['spectacled'],
    atlas: 'arctic-alpine',
    motion: { gust: 1.27, water: 'pond', mist: 0.24, drift: 0.42 },
    covers: [
      cover('low-sedge', 'low pond sedge', 'arctic-wet-sedge', 0.546, 0.752, 6, 'sedge', 0.53),
      cover(
        'tundra-ledge',
        'dwarf willow edge',
        'arctic-tundra-terrace',
        0.63,
        0.837,
        7,
        'willow',
        0.57,
      ),
      cover(
        'pond-channel',
        'tundra pond channel',
        'arctic-braided-shallows',
        0.581,
        0.611,
        13,
        'shorelineEdge',
        0.7,
        'water',
      ),
    ],
  },
  aleutian: {
    season: 'Autumn squalls',
    notes:
      'Harlequins and Common Eiders stay close to rocky marine water. Breakers and basalt interrupt the view; the husky stays ashore.',
    weather: 'rain',
    seconds: 90,
    cadenceMs: 5_600,
    targets: ['harlequin', 'eider'],
    lookalikes: ['scaup'],
    atlas: 'aleutian-coast',
    motion: { gust: 1.55, water: 'surf', mist: 0.54, drift: 0.15 },
    covers: [
      cover(
        'basalt-screen',
        'basalt outcrop',
        'aleutian-rock-platform',
        0.579,
        0.699,
        8,
        'rock',
        0.82,
        'water',
      ),
      cover(
        'outer-surf',
        'outside the breakers',
        'aleutian-near-sea',
        0.493,
        0.652,
        12,
        'shorelineEdge',
        0.9,
        'water',
      ),
      cover(
        'outer-rock',
        'rocky headland',
        'aleutian-rock-platform',
        0.747,
        0.721,
        11,
        'rock',
        0.78,
        'water',
      ),
    ],
  },
  southeast: {
    season: 'Autumn rain',
    notes:
      'The hemlock fringe and ferns shelter the estuary bank. Diving birds surface toward the inlet.',
    weather: 'rain',
    seconds: 90,
    cadenceMs: 5_650,
    targets: ['mallard', 'wigeon', 'goldeneye'],
    lookalikes: ['harlequin'],
    atlas: 'southeast-rainforest',
    motion: { gust: 0.97, water: 'tide', mist: 0.61, drift: 0.29 },
    covers: [
      cover(
        'fern-shadow',
        'rainforest fern bank',
        'southeast-estuary-grass',
        0.445,
        0.817,
        5,
        'shrub',
        0.75,
      ),
      cover(
        'inlet-rain',
        'estuary inlet',
        'southeast-inlet',
        0.518,
        0.699,
        13,
        'shorelineEdge',
        0.78,
        'water',
      ),
      cover(
        'tidal-fringe',
        'tidal fringe',
        'southeast-waterline',
        0.669,
        0.78,
        13,
        'shorelineEdge',
        0.56,
      ),
    ],
  },
  tundra: {
    season: 'Late-summer staging',
    notes:
      'Low hummocks divide shallow lakes and sedge pockets. Mist opens and closes over the far shore.',
    weather: 'fog',
    seconds: 90,
    cadenceMs: 5_550,
    targets: ['teal', 'pintail', 'goose', 'wigeon'],
    lookalikes: ['scaup'],
    atlas: 'western-tundra',
    motion: { gust: 1.1, water: 'pond', mist: 0.65, drift: 0.42 },
    covers: [
      cover('lake-sedge', 'lake sedge', 'tundra-wet-sedge', 0.563, 0.793, 3, 'sedge', 0.56),
      cover('hummock-lip', 'tundra hummock', 'tundra-hummocks', 0.639, 0.852, 5, 'willow', 0.6),
      cover(
        'back-pond',
        'back pond',
        'tundra-pond-complex',
        0.544,
        0.602,
        14,
        'shorelineEdge',
        0.75,
        'water',
      ),
    ],
  },
  alpine: {
    season: 'Early mountain autumn',
    notes:
      'Willow Ptarmigan stay near the lower shrub and heath pockets, not on exposed high talus. Wind sweeps the slope.',
    weather: 'wind',
    seconds: 95,
    cadenceMs: 5_450,
    targets: ['ptarmigan'],
    lookalikes: [],
    atlas: 'arctic-alpine',
    motion: { gust: 1.43, water: 'none', mist: 0.22, drift: 0.89 },
    covers: [
      cover('heath', 'lower heath', 'alpine-tundra-slope', 0.44, 0.782, 7, 'shrub', 0.68),
      cover(
        'lower-scree',
        'rock and low willow',
        'alpine-tundra-slope',
        0.583,
        0.814,
        10,
        'rock',
        0.73,
      ),
      cover(
        'leeward',
        'leeward dwarf shrubs',
        'alpine-tundra-slope',
        0.68,
        0.79,
        7,
        'shrub',
        0.56,
      ),
    ],
  },
  willow: {
    season: 'Winter willow',
    notes:
      'Winter-plumage Willow Ptarmigan blend into snow below bare willows. Migratory waterfowl are absent.',
    weather: 'snow',
    seconds: 95,
    cadenceMs: 5_450,
    targets: ['ptarmigan'],
    lookalikes: [],
    atlas: 'winter-willow',
    motion: { gust: 1.14, water: 'none', mist: 0.32, drift: 0.92 },
    covers: [
      cover('snow-drift', 'low snowdrift', 'willow-snowfield', 0.48, 0.815, 11, 'snowRock', 0.77),
      cover(
        'bare-willow',
        'bare willow stems',
        'willow-snowfield',
        0.562,
        0.801,
        1,
        'snowPlant',
        0.72,
      ),
      cover('low-alder', 'snowy brush', 'willow-snowfield', 0.363, 0.821, 5, 'snowPlant', 0.76),
    ],
  },
  river: {
    season: 'Autumn migration',
    notes:
      'Willows, backwater sedges and silt banks break up the floodplain. Geese and dabblers arrive in small groups.',
    weather: 'fog',
    seconds: 95,
    cadenceMs: 5_400,
    targets: ['canada-goose', 'mallard', 'pintail', 'teal'],
    lookalikes: ['goldeneye'],
    atlas: 'boreal-interior',
    motion: { gust: 1.2, water: 'current', mist: 0.47, drift: 0.4 },
    covers: [
      cover(
        'bank-willow',
        'floodplain willow',
        'river-marsh-bench',
        0.557,
        0.794,
        5,
        'willow',
        0.74,
      ),
      cover('silt-root', 'silt-bank driftwood', 'river-silt-flat', 0.442, 0.758, 10, 'log', 0.73),
      cover(
        'backwater-run',
        'quiet backwater',
        'river-backwater',
        0.558,
        0.613,
        13,
        'shorelineEdge',
        0.82,
        'water',
      ),
    ],
  },
};

export function campaignHabitat(locationId: string): CampaignHabitat | undefined {
  return Object.hasOwn(campaignHabitats, locationId)
    ? campaignHabitats[locationId as CampaignLocationId]
    : undefined;
}

export const campaignPropId = (locationId: string, siteId: string) =>
  locationId + '-cover-' + siteId;

export function campaignPropLayout(locationId: string): ScenePropLayout | undefined {
  const base = scenePropLayoutByLocation.get(locationId);
  const habitat = campaignHabitat(locationId);
  const map = sceneMapByLocation.get(locationId);
  if (!base || !habitat || !map) return base;
  return {
    locationId,
    placements: [
      ...base.placements,
      ...habitat.covers.flatMap(
        ({ id, regionId, point, frame, type, scale }, index): ScenePropPlacement[] => {
          const region = map.regions.find(({ id }) => id === regionId);
          // Farther out, the water motion itself breaks the silhouette. Don't float a plant or shore tile on it.
          if (!region || region.surface === 'openWater') return [];
          const waterEdge = type === 'shorelineEdge';
          const inert = ['rock', 'log', 'snowRock'].includes(type);
          const width = waterEdge ? 0.15 : 0.115;
          const height = waterEdge ? 0.048 : inert ? 0.091 : 0.136;
          return [
            {
              id: campaignPropId(locationId, id),
              atlas: habitat.atlas,
              frame,
              type,
              anchor:
                region.geometry.kind === 'path'
                  ? {
                      ...projectOntoGeometry(point, region.geometry),
                      y: projectOntoGeometry(point, region.geometry).y + 0.007,
                    }
                  : projectOntoGeometry({ x: point.x, y: point.y + 0.016 }, region.geometry),
              surfaceRegionId: regionId,
              layer: 'gameplay-cover',
              perspectiveDepth: 0.65 + index * 0.08,
              baseScale: scale,
              origin: [0.5, 1],
              flip: index % 2 === 1,
              aspectScaleY: waterEdge ? 0.53 : undefined,
              occlusion: {
                kind: 'bounds',
                offsetX: -width / 2,
                offsetY: -height * 0.88,
                width,
                height,
              },
              occlusionStrength: waterEdge ? 0.42 : 0.82,
              birdRelations: ['behind', 'beside'],
              dogPass: 'both',
              wind: inert ? 'none' : waterEdge ? 'light' : 'strong',
            },
          ];
        },
      ),
    ],
  };
}
