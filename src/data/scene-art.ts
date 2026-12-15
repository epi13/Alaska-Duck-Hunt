export type HabitatAtlas =
  'southcentral-wetland' | 'coastal-delta' | 'western-tundra' | 'boreal-interior' | 'southeast-rainforest' | 'arctic-alpine' | 'aleutian-coast' | 'winter-willow';

export interface SceneArt {
  locationId: string;
  background: string;
}

const scene = (locationId: string): SceneArt => ({
  locationId,
  background: `assets/scenes/${locationId}.png`,
});

export const sceneArt: SceneArt[] = ['matsu', 'cook', 'copper', 'yk', 'interior', 'arctic', 'aleutian', 'southeast', 'tundra', 'alpine', 'willow', 'river'].map(
  scene,
);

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

// Alpha extents of the individual drawings in the regional atlases (left,
// top, exclusive right/bottom). The 256 grid had uneven gutters, as much as
// 38px of transparent ground, and an extra fifth shrub in a winter row. Use
// the same contact edges for the live props and the more distant planting.
const inkBounds: Record<HabitatAtlas, readonly (readonly [number, number, number, number])[]> = {
  'southcentral-wetland': [
    [54, 51, 233, 267],
    [319, 55, 484, 260],
    [571, 90, 678, 255],
    [810, 110, 954, 258],
    [72, 327, 199, 486],
    [326, 302, 452, 486],
    [566, 335, 699, 484],
    [796, 379, 951, 486],
    [70, 610, 219, 724],
    [293, 550, 484, 724],
    [546, 646, 720, 723],
    [810, 608, 949, 723],
    [45, 910, 241, 949],
    [291, 856, 488, 949],
    [536, 894, 734, 949],
    [783, 889, 978, 957],
  ],
  'coastal-delta': [
    [45, 76, 186, 248],
    [297, 44, 446, 254],
    [562, 79, 702, 254],
    [824, 66, 946, 251],
    [49, 348, 175, 516],
    [306, 359, 430, 513],
    [559, 366, 698, 518],
    [853, 322, 917, 518],
    [42, 646, 191, 730],
    [279, 627, 467, 734],
    [545, 648, 715, 745],
    [818, 596, 942, 742],
    [24, 900, 231, 940],
    [277, 863, 486, 963],
    [523, 900, 725, 957],
    [767, 899, 1006, 963],
  ],
  'western-tundra': [
    [72, 78, 193, 253],
    [305, 76, 446, 254],
    [547, 128, 710, 257],
    [814, 65, 935, 256],
    [62, 355, 202, 497],
    [300, 395, 455, 494],
    [553, 395, 694, 494],
    [799, 368, 952, 497],
    [53, 659, 226, 748],
    [299, 637, 464, 744],
    [557, 596, 688, 748],
    [797, 596, 934, 744],
    [42, 918, 243, 942],
    [287, 889, 487, 953],
    [529, 904, 724, 953],
    [770, 901, 981, 957],
  ],
  'boreal-interior': [
    [111, 52, 164, 250],
    [363, 55, 418, 250],
    [615, 51, 659, 250],
    [870, 74, 913, 250],
    [76, 339, 193, 479],
    [335, 347, 441, 479],
    [577, 378, 692, 479],
    [840, 385, 938, 478],
    [108, 553, 157, 715],
    [332, 600, 434, 712],
    [544, 621, 716, 715],
    [844, 563, 931, 715],
    [35, 874, 245, 922],
    [287, 853, 491, 937],
    [531, 867, 734, 932],
    [774, 869, 987, 956],
  ],
  'southeast-rainforest': [
    [84, 57, 184, 237],
    [347, 65, 431, 237],
    [562, 62, 690, 237],
    [786, 79, 935, 237],
    [68, 353, 198, 480],
    [308, 319, 463, 480],
    [530, 345, 709, 481],
    [782, 348, 945, 481],
    [59, 589, 217, 715],
    [293, 604, 485, 719],
    [550, 579, 700, 715],
    [800, 545, 909, 720],
    [40, 918, 239, 942],
    [281, 861, 493, 953],
    [528, 902, 743, 945],
    [778, 899, 990, 958],
  ],
  'arctic-alpine': [
    [66, 70, 211, 229],
    [311, 71, 454, 229],
    [549, 116, 712, 229],
    [787, 84, 975, 228],
    [40, 374, 228, 464],
    [297, 318, 469, 464],
    [541, 382, 721, 467],
    [801, 355, 952, 467],
    [50, 589, 225, 704],
    [284, 610, 475, 703],
    [540, 610, 714, 705],
    [791, 607, 968, 703],
    [35, 873, 236, 936],
    [270, 841, 491, 936],
    [521, 853, 740, 936],
    [767, 862, 981, 943],
  ],
  'aleutian-coast': [
    [45, 43, 224, 210],
    [319, 70, 454, 210],
    [565, 56, 710, 212],
    [815, 55, 961, 210],
    [44, 364, 214, 449],
    [306, 298, 466, 445],
    [550, 366, 715, 450],
    [794, 314, 976, 451],
    [45, 594, 224, 706],
    [277, 624, 478, 708],
    [540, 573, 727, 708],
    [791, 610, 972, 708],
    [28, 857, 237, 931],
    [282, 856, 487, 932],
    [542, 856, 743, 932],
    [785, 856, 989, 932],
  ],
  'winter-willow': [
    [79, 90, 246, 269],
    [336, 65, 437, 279],
    [544, 126, 697, 273],
    [819, 68, 922, 285],
    [106, 320, 200, 557],
    [318, 359, 441, 549],
    [549, 366, 682, 547],
    [792, 416, 921, 547],
    [40, 634, 159, 769],
    [238, 634, 372, 773],
    [423, 650, 588, 766],
    [631, 667, 770, 774],
    [25, 906, 221, 948],
    [250, 840, 486, 958],
    [509, 884, 745, 948],
    [769, 905, 986, 951],
  ],
};

export function habitatFrame(atlas: HabitatAtlas, index: number) {
  const [x, y, right, bottom] = inkBounds[atlas][index]!;
  return { x, y, width: right - x, height: bottom - y };
}
