import Phaser from 'phaser';
import { habitatFrame } from '../../data/scene-art';
import { hashSeed } from '../../core/rng';
import {
  resolveActorPropDepth,
  scenePropDisplayDepth,
  validateScenePropLayout,
  type ScenePropLayout,
  type ScenePropPlacement,
  type ActorPropDepth,
} from '../../core/scenes/scene-props';
import type { NormalizedPoint } from '../../core/scenes/scene-map';
import type { SceneMapSystem } from './SceneMapSystem';

interface RenderedProp {
  readonly placement: ScenePropPlacement;
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly displayDepth: number;
  readonly baseRotation: number;
  readonly windPhase: number;
}

export class ScenePropSystem {
  private readonly rendered: RenderedProp[];
  private readonly ground: Phaser.GameObjects.Graphics;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly sceneMap: SceneMapSystem,
    readonly layout: ScenePropLayout,
  ) {
    this.ground = scene.add.graphics().setDepth(8);
    const validations = validateScenePropLayout(layout, sceneMap.map);
    const errors = validations.filter(({ valid }) => !valid);
    // The atlas edge tiles are little rectangular swatches of unrelated
    // water. Keep their semantic anchors and occlusion, but draw broken
    // glints in place of the swatch so the actual water shows through.
    this.rendered = layout.placements
      .filter((p) => p.type !== 'shorelineEdge')
      .map((placement) => {
        const displayDepth = scenePropDisplayDepth(placement);
        const texture = scene.textures.get(`habitat-${placement.atlas}`);
        const frame = `prop-${placement.frame}`;
        if (!texture.has(frame)) {
          const { x, y, width, height } = habitatFrame(placement.atlas, placement.frame);
          texture.add(frame, 0, x, y, width, height);
        }
        return {
          placement,
          displayDepth,
          baseRotation: placement.rotation ?? 0,
          windPhase: (hashSeed(placement.id) / 0xffff_ffff) * Math.PI * 2,
          sprite: scene.add
            .sprite(0, 0, texture, frame)
            .setAlpha(placement.layer === 'background-detail' ? 0.62 : 0.95)
            .setAngle(placement.rotation ?? 0)
            .setOrigin(...placement.origin)
            .setFlipX(Boolean(placement.flip))
            .setDepth(displayDepth),
        };
      });
    this.sceneMap.setPropDebug(layout.placements, validations);
    if (errors.length)
      throw new Error(
        `Invalid ${layout.locationId} prop layout: ${errors.map(({ placementId, errors: messages }) => `${placementId}: ${messages.join(', ')}`).join('; ')}`,
      );
    this.resize();
    this.scene.events.emit('scene-props-ready', {
      locationId: layout.locationId,
      count: layout.placements.length,
      invalidCount: errors.length,
    });
  }

  resize() {
    const ground = this.ground.clear();
    for (const p of this.layout.placements) {
      if (p.type !== 'shorelineEdge') continue;
      const { x, y } = this.sceneMap.toWorld(p.anchor);
      const step = this.sceneMap.worldObjectScale(p.baseScale);
      for (let i = 0; i < 11; i++) {
        const phase = hashSeed(p.id + i);
        ground
          .fillStyle(i % 3 ? 0xd4e3d8 : 0x1a2b36, 0.26)
          .fillRect(
            x + ((phase % 122) - 72) * step,
            y - (phase % 17) * step,
            (8 + (phase % 26)) * step,
            2 * step,
          );
      }
    }
    for (const rendered of this.rendered) {
      const world = this.sceneMap.toWorld(rendered.placement.anchor);
      const p = rendered.placement;
      const factor = p.layer === 'gameplay-cover' ? 0.86 : 0.28 + 0.66 * p.perspectiveDepth;
      const scale = this.sceneMap.worldObjectScale(p.baseScale * factor);
      const span = rendered.sprite.width * scale;
      ground
        .fillStyle(this.layout.locationId === 'willow' ? 0x294771 : 0x171626, 0.31)
        .fillEllipse(world.x, world.y - span * 0.031, span * 0.94, span * 0.12, 16);
      rendered.sprite
        .setPosition(world.x, world.y)
        .setScale(scale, scale * (rendered.placement.aspectScaleY ?? 1));
    }
    const visible = this.sceneMap.visibleBounds();
    const telemetryProp = this.rendered.find(
      ({ placement }) =>
        placement.anchor.x >= visible.minX &&
        placement.anchor.x <= visible.maxX &&
        placement.anchor.y >= visible.minY &&
        placement.anchor.y <= visible.maxY,
    );
    if (telemetryProp) {
      const world = this.sceneMap.toWorld(telemetryProp.placement.anchor);
      this.scene.events.emit('scene-prop-position', {
        id: telemetryProp.placement.id,
        worldX: world.x,
        worldY: world.y,
        depth: telemetryProp.displayDepth,
      });
    }
    this.sceneMap.refreshDebug();
  }

  update(nowMs: number, gust = 1, disturbance?: { id: string; intensity: number }) {
    for (const rendered of this.rendered) {
      const wind = windAmplitude(rendered.placement.wind);
      const speed = windSpeed(rendered.placement.wind);
      const shaken = disturbance?.id === rendered.placement.id ? disturbance.intensity * wind : 0;
      const sway = Math.sin(nowMs * speed + rendered.windPhase) * wind * gust;
      const rustle = Math.sin(nowMs * 0.017 + rendered.windPhase) * shaken * 1.7;
      rendered.sprite.setAngle(rendered.baseRotation + sway + rustle);
    }
  }

  resolveActor(point: NormalizedPoint, baseDepth: number, actor: 'bird' | 'dog'): ActorPropDepth {
    const result = resolveActorPropDepth(this.layout.placements, point, baseDepth, actor);
    this.sceneMap.setActorDepthDebug(actor, result.depth, result.propId, result.relation);
    return result;
  }

  get placements() {
    return this.layout.placements;
  }
}

function windAmplitude(profile: ScenePropPlacement['wind']) {
  if (profile === 'light') return 0.6;
  if (profile === 'moderate') return 1.2;
  if (profile === 'strong') return 2;
  return 0;
}

function windSpeed(profile: ScenePropPlacement['wind']) {
  if (profile === 'light') return 0.0007;
  if (profile === 'moderate') return 0.0011;
  if (profile === 'strong') return 0.0016;
  return 0;
}
