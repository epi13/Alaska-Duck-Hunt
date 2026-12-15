import type Phaser from 'phaser';
import {
  pointInPolygon,
  sampleScenePoint,
  type NormalizedPoint,
} from '../../core/scenes/scene-map';
import type { SeededRandom } from '../../core/rng';
import type { CampaignHabitat } from '../../data/campaign-habitats';
import { landscapes } from '../../data/landscapes';
import type { SceneMapSystem } from './SceneMapSystem';

interface Ripple {
  readonly point: NormalizedPoint;
  readonly bank: readonly NormalizedPoint[];
  readonly phase: number;
  readonly rate: number;
  readonly span: number;
}

const waterProfiles = {
  pond: { x: 0.014, y: 0.003, pace: 0.21, count: 19, tint: 0xd7eee5, alpha: 0.29 },
  tide: { x: 0.059, y: 0.012, pace: 0.36, count: 25, tint: 0xd5efee, alpha: 0.35 },
  current: { x: 0.099, y: 0.006, pace: 0.48, count: 30, tint: 0xcfede5, alpha: 0.34 },
  surf: { x: 0.032, y: 0.021, pace: 0.68, count: 32, tint: 0xe6f4f3, alpha: 0.48 },
  none: { x: 0, y: 0, pace: 0, count: 0, tint: 0, alpha: 0 },
};

/** In-game movement runs under the birds, aligned to the authored image coordinates. */
export class CampaignScenery {
  private readonly horizon: number;
  private readonly waterInk: Phaser.GameObjects.Graphics;
  private readonly airInk: Phaser.GameObjects.Graphics;
  private readonly ripples: readonly Ripple[];
  private readonly water: (typeof waterProfiles)[keyof typeof waterProfiles];
  private readonly windSeeds: readonly { x: number; y: number; rate: number }[];

  constructor(
    scene: Phaser.Scene,
    private readonly map: SceneMapSystem,
    private readonly motion: CampaignHabitat['motion'],
    private readonly reducedMotion: boolean,
    rng: SeededRandom,
  ) {
    this.horizon =
      landscapes[map.map.locationId as keyof typeof landscapes].horizon / map.map.sourceSize[1];
    this.waterInk = scene.add.graphics().setDepth(7);
    this.airInk = scene.add.graphics().setDepth(33);
    this.water = waterProfiles[motion.water];
    const banks = map.map.regions.filter(
      ({ geometry, surface }) =>
        geometry.kind === 'polygon' && (surface === 'openWater' || surface === 'shallowWater'),
    );
    this.ripples = !banks.length
      ? []
      : Array.from({ length: this.water.count }, (_, index) => {
          const region = banks[index % banks.length]!;
          const sample = sampleScenePoint(map.map, region.surface, rng, { regionId: region.id });
          return (
            sample && {
              point: sample.point,
              bank: region.geometry.points,
              phase: rng.next(),
              rate: 0.6 + rng.next() * 0.6,
              span: 0.009 + rng.next() * (motion.water === 'surf' ? 0.042 : 0.025),
            }
          );
        }).filter((value): value is Ripple => Boolean(value));
    this.windSeeds = Array.from({ length: Math.round(32 * motion.drift) }, () => ({
      x: rng.next(),
      y: 0.56 + rng.next() * 0.38,
      rate: 0.45 + rng.next() * 0.8,
    }));
  }

  update(
    nowMs: number,
    width: number,
    height: number,
    wash?: { point: NormalizedPoint; intensity: number },
  ) {
    const time = this.reducedMotion ? 0 : nowMs / 1_000;
    const waterInk = this.waterInk.clear();
    for (const ripple of this.ripples) {
      const u = (ripple.phase + time * this.water.pace * ripple.rate) % 1;
      const x = ripple.point.x + (u - 0.5) * this.water.x;
      const y = ripple.point.y + (u - 0.5) * this.water.y;
      const a = { x, y };
      const near = Math.max(0, Math.min(1, (y - this.horizon) / 0.19));
      const b = {
        x: x + ripple.span * (0.55 + u * 0.8) * (0.42 + 0.72 * near),
        y: y - Math.sin(u * Math.PI) * 0.002 * near,
      };
      if (!pointInPolygon(a, ripple.bank) || !pointInPolygon(b, ripple.bank)) continue;
      const p = this.map.toWorld(a);
      const q = this.map.toWorld(b);
      const fade = Math.sin(Math.PI * u);
      waterInk
        .lineStyle(
          this.map.worldObjectScale(this.motion.water === 'surf' ? 2 : 0.8 + near),
          this.water.tint,
          this.water.alpha * fade,
        )
        .lineBetween(p.x, p.y, q.x, q.y);
      if (this.motion.water === 'surf') {
        waterInk
          .lineStyle(1.3, 0xf1fcf9, 0.26 * fade)
          .lineBetween(p.x + 3, p.y + 3, q.x - 5, q.y + 4);
      }
    }
    if (wash) {
      const p = this.map.toWorld(wash.point);
      const radius = this.map.worldObjectScale(33 + 38 * (1 - wash.intensity));
      waterInk
        .lineStyle(1.5, 0xe4f6f1, wash.intensity * 0.56)
        .strokeEllipse(p.x, p.y, radius * 1.8, radius * 0.25, 18);
    }

    const air = this.airInk.clear();
    // Low mist softens the middle distance, not the HUD or birds in the foreground.
    for (let index = 0; index < 7; index++) {
      const phase = (index * 0.181 + time * (0.022 + index * 0.0013)) % 1;
      const x = (phase * 1.26 - 0.13) * width;
      const y = this.map.toWorld({
        x: 0,
        y: this.horizon - 0.052 + index * 0.012 + Math.sin(time * 0.42 + index) * 0.007,
      }).y;
      air
        .fillStyle(0xcbdcde, this.motion.mist * (0.044 + (index % 3) * 0.019))
        .fillEllipse(
          x,
          y,
          width * (0.24 + (index % 3) * 0.08),
          this.map.worldObjectScale(11 + (index % 3) * 4),
          30,
        );
    }
    const snow = this.motion.water === 'none';
    for (const speck of this.windSeeds) {
      const x = ((speck.x + time * 0.13 * speck.rate * this.motion.gust) % 1) * width;
      const y = (speck.y + Math.sin(time * speck.rate * 2 + speck.x * 37) * 0.009) * height;
      air
        .lineStyle(snow ? 1.6 : 1, snow ? 0xecf3f1 : 0xe1d5a6, (snow ? 0.32 : 0.21) * speck.rate)
        .lineBetween(x, y, x + (snow ? 7 : 4) * speck.rate, y - 2 * speck.rate);
    }
  }
}
