export type HabitatAtlas =
  | 'southcentral-wetland'
  | 'coastal-delta'
  | 'western-tundra'
  | 'boreal-interior'
  | 'southeast-rainforest'
  | 'arctic-alpine'
  | 'aleutian-coast'
  | 'winter-willow';

export interface SceneArt {
  locationId: string;
  background: string;
}

const scene = (locationId: string): SceneArt => ({
  locationId,
  background: `assets/scenes/${locationId}.png`,
});

export const sceneArt: SceneArt[] = [
  'matsu', 'cook', 'copper', 'yk', 'interior', 'arctic', 'aleutian', 'southeast', 'tundra', 'alpine', 'willow', 'river',
].map(scene);

export const sceneArtByLocation = new Map(sceneArt.map((entry) => [entry.locationId, entry]));

export const habitatAtlasPaths: Record<HabitatAtlas, string> = {
  'southcentral-wetland': 'assets/habitat/regions/southcentral-wetland.png',
  'coastal-delta': 'assets/habitat/regions/coastal-delta.png',
  'western-tundra': 'assets/habitat/regions/western-tundra.png',
  'boreal-interior': 'assets/habitat/regions/boreal-interior.png',
  'southeast-rainforest': 'assets/habitat/regions/southeast-rainforest.png',
  'arctic-alpine': 'assets/habitat/regions/arctic-alpine.png',
  'aleutian-coast': 'assets/habitat/regions/aleutian-coast.png',
  'winter-willow': 'assets/habitat/regions/winter-willow.png',
};

// The original drawings are not a strict 256px grid. These are the clear
// gutters and bottom edges of each row, measured on the 1024px source.
// Cutting at 256/512 left floating pieces of snow and stems in the sky.
const rowBottoms: Record<HabitatAtlas, readonly number[]> = {
  'southcentral-wetland': [269, 489, 726, 960],
  'coastal-delta': [256, 520, 748, 965],
  'western-tundra': [259, 499, 750, 959],
  'boreal-interior': [252, 481, 717, 958],
  'southeast-rainforest': [239, 483, 722, 960],
  'arctic-alpine': [232, 469, 708, 946],
  'aleutian-coast': [214, 453, 711, 935],
  'winter-willow': [288, 560, 776, 960],
};

export function habitatFrame(atlas: HabitatAtlas, index: number) {
  const row = Math.floor(index / 4);
  const column = index % 4;
  const bottoms = rowBottoms[atlas];
  const y = bottoms[row - 1] ?? 0;
  let left = column * 256;
  let right = left + 256;
  // Winter has five objects in its third row. Keep the sedge, boulder,
  // fallen trunk and mound, without mixing in the extra shrub at the right.
  if (atlas === 'winter-willow' && row === 2) {
    const edges = [0, 205, 400, 610, 800];
    left = edges[column]!;
    right = edges[column + 1]!;
  } else if (row === 3) {
    const edges = atlas === 'winter-willow' ? [0, 235, 500, 755, 1024] : [0, 256, 512, 754, 1024];
    left = edges[column]!;
    right = edges[column + 1]!;
  }
  return { x: left, y, width: right - left, height: bottoms[row]! - y };
}
