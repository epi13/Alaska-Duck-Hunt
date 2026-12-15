import type { CampaignLocationId } from '../core/campaign/campaign-progression';
import type { Weather } from '../core/round-generator';
import { windAt, type Breeze, type Foliage } from '../core/scenes/landscape-weather';
import type { NormalizedPoint } from '../core/scenes/scene-map';
import type { HabitatAtlas } from './scene-art';

interface LandLight {
  readonly x: number;
  readonly height: number;
  readonly softness: number;
  readonly intensity: number;
  readonly tint: string;
  readonly sheen: number;
}

interface RegionalWeather {
  readonly breeze: Breeze;
  readonly light: LandLight;
  readonly motes: 'seed' | 'leaf' | 'stone' | 'snow' | 'none';
}

const weather = (
  direction: Breeze['direction'],
  exposure: number,
  seconds: number,
  travel: number,
  x: number,
  height: number,
  softness: number,
  intensity: number,
  tint: string,
  sheen: number,
  motes: RegionalWeather['motes'],
): RegionalWeather => ({
  breeze: { direction, exposure, seconds, travel },
  light: { x, height, softness, intensity, tint, sheen },
  motes,
});

// Bright parts of the painted sky, diffuse rims and native wetland/talus palettes.
// Direction is an artistic prevailing wind for that round, not a local forecast.
export const landscapeWeather: Readonly<Record<CampaignLocationId, RegionalWeather>> = {
  matsu: weather(1, 0.88, 4.1, 0.68, 0.46, 0.07, 0.36, 0.11, '#ffe2ab', 0xf5d8a5, 'seed'),
  cook: weather(-1, 1.25, 3.6, 0.97, 0.76, 0.15, 0.44, 0.14, '#ffe7c3', 0xf0e6c9, 'seed'),
  copper: weather(1, 1.13, 4.4, 0.73, 0.26, 0.1, 0.47, 0.13, '#d6f1ee', 0xcce8e3, 'seed'),
  yk: weather(-1, 0.98, 5.2, 0.84, 0.55, 0.04, 0.54, 0.12, '#e5efd4', 0xd8e6c2, 'seed'),
  interior: weather(1, 0.68, 4.9, 0.42, 0.39, 0.09, 0.35, 0.1, '#ecd1a4', 0xe4c49a, 'leaf'),
  arctic: weather(-1, 1.26, 4.4, 0.87, 0.78, 0.07, 0.54, 0.13, '#e1ebf8', 0xd8e4f5, 'seed'),
  aleutian: weather(1, 1.48, 3.2, 1.04, 0.21, 0.13, 0.55, 0.17, '#dce9f5', 0xdae8f4, 'none'),
  southeast: weather(-1, 0.77, 5.7, 0.63, 0.33, 0.08, 0.48, 0.15, '#c8ddea', 0xcbe2eb, 'leaf'),
  tundra: weather(1, 1.01, 6.0, 0.53, 0.39, 0.09, 0.41, 0.13, '#d8eafa', 0xcdddea, 'seed'),
  alpine: weather(-1, 1.37, 3.8, 1.02, 0.72, 0.17, 0.39, 0.14, '#fff0d2', 0xf6e4c4, 'stone'),
  willow: weather(1, 1.14, 4.9, 0.85, 0.23, 0.13, 0.55, 0.14, '#d8edff', 0xe1f0fc, 'snow'),
  river: weather(-1, 1.12, 4.8, 0.91, 0.77, 0.02, 0.37, 0.22, '#ffbd87', 0xf9c286, 'leaf'),
};

export function breezeFor(location: CampaignLocationId, condition: Weather): Breeze {
  const breeze = landscapeWeather[location].breeze;
  const modifier =
    condition === 'wind'
      ? 1.18
      : condition === 'rain'
        ? 0.91
        : condition === 'fog'
          ? 0.7
          : condition === 'snow'
            ? 1.03
            : 1;
  return { ...breeze, exposure: breeze.exposure * modifier };
}

export function createWeatherField(locationId: string, condition: Weather, seed: string) {
  const id = locationId as CampaignLocationId;
  const region = landscapeWeather[id];
  const breeze = breezeFor(id, condition);
  const dim = condition === 'rain' ? 0.7 : condition === 'fog' ? 0.78 : 1;
  return {
    ...region,
    breeze,
    light: { ...region.light, intensity: region.light.intensity * dim },
    wind: (point: NormalizedPoint, seconds: number) => windAt(breeze, seed, point, seconds),
  };
}

export type WeatherField = ReturnType<typeof createWeatherField>;

// Frame material, not the label or ground surface: deadfall, moss mats, water
// tiles and boulders must stay fixed even when nearby cover is rattled.
const frameMaterials: Readonly<Record<HabitatAtlas, readonly (Foliage | null)[]>> = {
  'southcentral-wetland': [
    'blade',
    'blade',
    'blade',
    'twig',
    'twig',
    'crown',
    'twig',
    null,
    null,
    null,
    null,
    'blade',
  ],
  'coastal-delta': [
    'blade',
    'blade',
    'blade',
    'blade',
    'twig',
    'twig',
    'twig',
    'twig',
    null,
    null,
    'blade',
    'twig',
  ],
  'western-tundra': [
    'blade',
    'blade',
    'twig',
    'blade',
    'leaf',
    'twig',
    null,
    null,
    null,
    null,
    'blade',
    'blade',
  ],
  'boreal-interior': [
    'crown',
    'crown',
    'twig',
    'twig',
    'twig',
    'twig',
    'blade',
    'leaf',
    'blade',
    null,
    null,
    'blade',
  ],
  'southeast-rainforest': [
    'crown',
    'crown',
    'twig',
    'twig',
    'twig',
    'leaf',
    'leaf',
    'leaf',
    null,
    null,
    'blade',
    'blade',
  ],
  'arctic-alpine': [
    'blade',
    'blade',
    'blade',
    'twig',
    'leaf',
    'twig',
    'leaf',
    'twig',
    null,
    null,
    null,
    'leaf',
  ],
  'aleutian-coast': [
    'blade',
    'blade',
    'leaf',
    'twig',
    'leaf',
    'twig',
    null,
    null,
    null,
    null,
    null,
    null,
  ],
  'winter-willow': [
    'twig',
    'twig',
    'twig',
    'crown',
    'crown',
    'twig',
    'blade',
    'twig',
    'twig',
    null,
    null,
    null,
  ],
};

export const foliageMaterial = (atlas: HabitatAtlas, frame: number) =>
  frameMaterials[atlas][frame] ?? undefined;
