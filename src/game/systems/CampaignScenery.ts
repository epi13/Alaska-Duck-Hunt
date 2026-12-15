import Phaser from 'phaser';
import { positiveCycle, type CoverRustle } from '../../core/scenes/landscape-weather';
import {
  pointInPolygon,
  sampleScenePoint,
  type NormalizedPoint,
} from '../../core/scenes/scene-map';
import type { SeededRandom } from '../../core/rng';
import type { CampaignHabitat } from '../../data/campaign-habitats';
import type { WeatherField } from '../../data/landscape-weather';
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
  pond: { x: 0.021, y: 0.004, pace: 0.19, count: 24, span: 0.026, tint: 0xc9e5e7, alpha: 0.27 },
  tide: { x: 0.047, y: 0.015, pace: 0.27, count: 29, span: 0.047, tint: 0xcddedb, alpha: 0.31 },
  current: { x: 0.128, y: 0.008, pace: 0.48, count: 34, span: 0.045, tint: 0xb9deda, alpha: 0.34 },
  surf: { x: 0.024, y: 0.031, pace: 0.44, count: 32, span: 0.078, tint: 0xe0f4f2, alpha: 0.54 },
  none: { x: 0, y: 0, pace: 0, count: 0, span: 0, tint: 0, alpha: 0 },
};

/** Air and water effects stay on the layered landscape, behind the targets.
 * Only the art is affected; this never changes a surface or encounter. */
export class CampaignScenery {
  private readonly horizon: number;
  private readonly waterInk: Phaser.GameObjects.Graphics;
  private readonly airInk: Phaser.GameObjects.Graphics;
  private readonly banks: readonly (readonly NormalizedPoint[])[];
  private readonly ripples: readonly Ripple[];
  private readonly water: (typeof waterProfiles)[keyof typeof waterProfiles];
  private readonly mist: readonly Phaser.GameObjects.Image[];
  private readonly windSeeds: readonly { x: number; y: number; rate: number }[];
  private lastLayout?: string;

  constructor(
    scene: Phaser.Scene,
    private readonly map: SceneMapSystem,
    private readonly motion: CampaignHabitat['motion'],
    private readonly weather: WeatherField,
    private readonly reducedMotion: boolean,
    rng: SeededRandom,
  ) {
    this.horizon =
      landscapes[map.map.locationId as keyof typeof landscapes].horizon / map.map.sourceSize[1];
    this.waterInk = scene.add.graphics().setDepth(7);
    this.airInk = scene.add.graphics().setDepth(9);
    this.water = waterProfiles[motion.water];
    const regions = map.map.regions.filter(
      ({ geometry, surface }) =>
        geometry.kind === 'polygon' && (surface === 'openWater' || surface === 'shallowWater'),
    );
    this.banks = regions.map(({ geometry }) => geometry.points);
    this.ripples = !regions.length
      ? []
      : Array.from({ length: this.water.count }, (_, index) => {
          const region = regions[index % regions.length]!;
          const sample = sampleScenePoint(map.map, region.surface, rng, { regionId: region.id });
          return (
            sample && {
              point: sample.point,
              bank: region.geometry.points,
              phase: rng.next(),
              rate: 0.57 + rng.next() * 0.77,
              span: 0.009 + rng.next() * this.water.span,
            }
          );
        }).filter((value): value is Ripple => Boolean(value));
    this.windSeeds =
      weather.motes === 'none'
        ? []
        : Array.from({ length: Math.round(22 * motion.drift) }, () => ({
            x: rng.next(),
            y: 0.65 + rng.next() * 0.3,
            rate: 0.42 + rng.next() * 0.74,
          }));
    const key = 'mist-soft-' + map.map.locationId;
    const texture = scene.textures.createCanvas(key, 160, 32)!;
    const ink = texture.getContext();
    ink.translate(80, 16);
    ink.scale(79, 15);
    const haze = ink.createRadialGradient(0, 0, 0, 0, 0, 1);
    haze.addColorStop(0, weather.light.tint);
    haze.addColorStop(0.35, weather.light.tint + '98');
    haze.addColorStop(1, weather.light.tint + '00');
    ink.fillStyle = haze;
    ink.fillRect(-1, -1, 2, 2);
    texture.refresh();
    this.mist = Array.from({ length: 5 }, () => scene.add.image(0, 0, key).setDepth(3));
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.remove(key));
  }

  update(nowMs: number, width: number, height: number, wash?: CoverRustle, lookLag = 0) {
    if (this.reducedMotion) {
      // A new encounter may still have a static cue. Do not redraw or subtly
      // resize the entire scene every frame when the player chose less motion.
      const layout = width + ':' + height + ':' + (wash?.id ?? '');
      if (layout === this.lastLayout) return;
      this.lastLayout = layout;
    }
    const time = this.reducedMotion ? 0 : nowMs / 1_000;
    const native = this.map.worldObjectScale(1);
    this.waterInk.clear();
    const { light, breeze } = this.weather;
    for (const ripple of this.ripples) {
      const u = positiveCycle(ripple.phase + time * this.water.pace * ripple.rate);
      const local = this.weather.wind(ripple.point, time);
      const primary = this.motion.water === 'current' ? -1 : breeze.direction;
      const x = ripple.point.x + primary * (u - 0.5) * this.water.x + local * 0.004;
      const y = ripple.point.y + (u - 0.5) * this.water.y;
      const near = Math.max(0, Math.min(1, (y - this.horizon) / 0.19));
      const span = ripple.span * (0.64 + u * 0.58) * (0.44 + 0.74 * near);
      const rise = this.motion.water === 'surf' ? -0.002 : -0.0008;
      const fade = Math.sin(Math.PI * u) ** 1.6;
      // A low, warm reflection on the river, diffuse steel-blue in rain,
      // and short cool glints on northern ponds. Never light dry ground.
      const shine = Math.exp(-(((x - light.x) / (light.softness * (0.23 + near * 0.45))) ** 2));
      this.wetStroke(
        ripple.bank,
        x,
        y,
        x + span,
        y + rise,
        native * (0.85 + near),
        this.water.tint,
        this.water.alpha * fade * (0.72 + near * 0.28),
      );
      if (shine > 0.16 || this.motion.water === 'surf') {
        const foam = this.motion.water === 'surf';
        const glint = (foam ? 0.18 + 0.21 * near : 0.39 * shine) * fade;
        this.wetStroke(
          ripple.bank,
          x + span * 0.17,
          y + 0.0027,
          x + span * 0.86,
          y + rise + 0.0031,
          native * (foam ? 1.5 : 0.95),
          light.sheen,
          glint,
        );
      }
    }

    if (wash?.cue === 'water') this.wake(wash, native);
    const air = this.airInk.clear();
    const sign = breeze.direction;
    for (let i = 0; i < this.mist.length; i++) {
      const phase = positiveCycle(i * 0.211 + 0.13 + time * sign * (0.014 + i * 0.002));
      const x = phase * 1.7 - 0.35;
      const y = this.horizon - 0.043 + i * 0.021 + Math.sin(time * 0.27 + i * 0.85) * 0.005;
      const p = this.map.toWorld({ x, y });
      this.mist[i]!.setPosition(p.x - native * 3 * lookLag * (0.55 + i * 0.11), p.y)
        .setDisplaySize(native * (412 + (i % 3) * 115), native * (32 + (i % 3) * 12))
        .setAlpha(this.motion.mist * (0.13 + (i % 3) * 0.04));
    }

    const { motes } = this.weather;
    for (const speck of this.windSeeds) {
      const local = this.weather.wind(speck, time);
      const pace = motes === 'snow' ? 0.114 : motes === 'leaf' ? 0.05 : 0.081;
      const x = positiveCycle(
        speck.x + time * pace * sign * speck.rate * this.motion.gust + local * 0.019,
      );
      const y = speck.y + Math.sin(time * speck.rate * 2.1 + speck.x * 39) * 0.011;
      const p = this.map.toWorld({ x, y });
      const color = motes === 'snow' ? 0xe3f1fa : motes === 'leaf' ? 0xe4ad64 : 0xdfca9a;
      const extent = motes === 'snow' ? 8 : motes === 'leaf' ? 3.5 : 4.5;
      const fade = Math.min(1, x * 13, (1 - x) * 13);
      air
        .lineStyle(native, color, fade * (motes === 'snow' ? 0.46 : 0.28) * speck.rate)
        .lineBetween(
          p.x,
          p.y,
          p.x + native * sign * extent * speck.rate,
          p.y + native * (motes === 'leaf' ? 1.5 : -1.2),
        );
    }
  }

  private wetStroke(
    bank: readonly NormalizedPoint[],
    x: number,
    y: number,
    x2: number,
    y2: number,
    width: number,
    color: number,
    alpha: number,
  ) {
    if (alpha < 0.013) return;
    const a = { x, y };
    const b = { x: x2, y: y2 };
    // Concave channels: check the middle too, so strands stay inside an inlet.
    if (
      !pointInPolygon(a, bank) ||
      !pointInPolygon(b, bank) ||
      !pointInPolygon({ x: (x + x2) / 2, y: (y + y2) / 2 }, bank)
    )
      return;
    const p = this.map.toWorld(a);
    const q = this.map.toWorld(b);
    this.waterInk.lineStyle(width, color, alpha).lineBetween(p.x, p.y, q.x, q.y);
  }

  private wake(wash: CoverRustle, native: number) {
    const intensity = this.reducedMotion ? 0.52 : wash.intensity;
    const { x, y } = wash.point;
    for (let ring = 0; ring <= 1; ring++) {
      const rx = 0.021 + (1 - intensity) * 0.035 + ring * 0.014;
      const ry = rx * 0.25;
      for (let i = 0; i < 16; i++) {
        const t = (i * Math.PI) / 8;
        const a = { x: x + Math.cos(t) * rx, y: y + Math.sin(t) * ry };
        const b = { x: x + Math.cos(t + Math.PI / 8) * rx, y: y + Math.sin(t + Math.PI / 8) * ry };
        const bank = this.banks.find(
          (polygon) => pointInPolygon(a, polygon) && pointInPolygon(b, polygon),
        );
        if (bank)
          this.wetStroke(
            bank,
            a.x,
            a.y,
            b.x,
            b.y,
            native * 1.4,
            0xe8f5ee,
            intensity * (ring ? 0.27 : 0.56),
          );
      }
    }
  }
}
