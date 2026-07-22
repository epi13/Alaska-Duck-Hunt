import Phaser from 'phaser';
import { hashSeed } from '../../core/rng';
import { evaluatePerspective } from '../../core/scenes/perspective-model';
import {
  environmentalMotionAt,
  propIsWithinVisibleBounds,
  resolveActorPropDepth,
  scenePropDisplayDepth,
  validateScenePropLayout,
  type ActorPropDepth,
  type EnvironmentalPropDefinition,
  type ScenePropLayout,
  type ScenePropPlacement,
} from '../../core/scenes/scene-props';
import type { NormalizedPoint } from '../../core/scenes/scene-map';
import { environmentalPropDefinitionById } from '../../data/scene-props';
import { habitatAtlasPaths } from '../../data/scene-art';
import type { SceneMapSystem } from './SceneMapSystem';

interface RenderedEnvironmentalProp {
  readonly placement: ScenePropPlacement;
  readonly definition: EnvironmentalPropDefinition;
  readonly visual: Phaser.GameObjects.Container;
  readonly displayDepth: number;
  readonly baseRotation: number;
  readonly phase: number;
  anchorX: number;
  anchorY: number;
  scaleX: number;
  scaleY: number;
}

export interface EnvironmentalPropOptions {
  readonly reducedMotion?: boolean;
}

/** Phaser presentation adapter for authored, deterministic environmental detail. */
export class EnvironmentalPropSystem {
  private readonly rendered: RenderedEnvironmentalProp[];
  private destroyed = false;

  static preload(scene: Phaser.Scene) {
    for (const [key, path] of Object.entries(habitatAtlasPaths)) {
      scene.load.spritesheet(`habitat-${key}`, path, { frameWidth: 256, frameHeight: 256 });
    }
  }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly sceneMap: SceneMapSystem,
    readonly layout: ScenePropLayout,
    private readonly options: EnvironmentalPropOptions = {},
  ) {
    const validations = validateScenePropLayout(layout, sceneMap.map, environmentalPropDefinitionById);
    const errors = validations.filter(({ valid }) => !valid);
    this.rendered = layout.placements.map((placement) => {
      const definition = environmentalPropDefinitionById.get(placement.definitionId);
      if (!definition) throw new Error(`Unknown environmental prop definition ${placement.definitionId}.`);
      const displayDepth = scenePropDisplayDepth(placement);
      const visual = createEnvironmentalVisual(scene, definition, placement)
        .setDepth(displayDepth)
        .setData({
          environmentalPropId: placement.id,
          environmentalPropType: definition.semanticType,
          mapRegionId: placement.surfaceRegionId,
          animationProfile: definition.animation,
          occlusionStrength: placement.occlusionStrength,
        });
      return {
        placement,
        definition,
        displayDepth,
        baseRotation: placement.rotation ?? 0,
        phase: (hashSeed(`${layout.locationId}:${placement.id}:environment`) / 0xffff_ffff) * Math.PI * 2,
        visual,
        anchorX: 0,
        anchorY: 0,
        scaleX: 1,
        scaleY: 1,
      };
    });
    this.sceneMap.setPropDebug(layout.placements, validations);
    if (errors.length) throw new Error(`Invalid ${layout.locationId} prop layout: ${errors.map(({ placementId, errors: messages }) => `${placementId}: ${messages.join(', ')}`).join('; ')}`);
    this.resize();
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.scene.events.emit('environmental-props-ready', {
      locationId: layout.locationId,
      count: layout.placements.length,
      invalidCount: errors.length,
      reducedMotion: Boolean(options.reducedMotion),
      types: [...new Set(layout.placements.map(({ semanticType }) => semanticType))],
    });
    this.scene.events.emit('scene-props-ready', { locationId: layout.locationId, count: layout.placements.length, invalidCount: errors.length });
  }

  resize() {
    if (this.destroyed) return;
    const visible = this.sceneMap.visibleBounds();
    let visibleCount = 0;
    for (const rendered of this.rendered) {
      const { placement, visual } = rendered;
      const world = this.sceneMap.toWorld(placement.anchor);
      const region = this.sceneMap.perspectiveRegion(placement.surfaceRegionId);
      if (!region) continue;
      const perspective = evaluatePerspective({
        locationId: this.layout.locationId,
        region,
        normalizedPosition: placement.anchor,
        normalizedDepth: placement.perspectiveDepth,
        objectType: 'environment',
        objectBaseScale: placement.baseScale,
        stateScaleModifier: 1,
      });
      const scale = perspective.renderedScale * this.sceneMap.viewportScale();
      rendered.anchorX = world.x;
      rendered.anchorY = world.y;
      rendered.scaleX = scale;
      rendered.scaleY = scale * (placement.aspectScaleY ?? 1);
      const visibleNow = propIsWithinVisibleBounds(placement.anchor, visible);
      if (visibleNow) visibleCount += 1;
      visual.setPosition(world.x, world.y).setScale(rendered.scaleX, rendered.scaleY).setActive(visibleNow).setVisible(visibleNow);
    }
    const telemetryProp = this.rendered.find(({ visual, anchorX, anchorY }) => visual.visible
      && anchorX >= 0 && anchorX <= this.scene.scale.width && anchorY >= 0 && anchorY <= this.scene.scale.height);
    if (telemetryProp) {
      this.scene.events.emit('scene-prop-position', {
        id: telemetryProp.placement.id,
        type: telemetryProp.definition.semanticType,
        regionId: telemetryProp.placement.surfaceRegionId,
        worldX: telemetryProp.anchorX,
        worldY: telemetryProp.anchorY,
        depth: telemetryProp.displayDepth,
        visibleCount,
        culledCount: this.rendered.length - visibleCount,
      });
    }
    this.sceneMap.refreshDebug();
  }

  update(nowMs: number) {
    if (this.destroyed) return;
    for (const rendered of this.rendered) {
      if (!rendered.visual.active) continue;
      const motion = environmentalMotionAt(rendered.definition.animation, rendered.placement.wind, rendered.phase, nowMs, Boolean(this.options.reducedMotion));
      rendered.visual
        .setPosition(rendered.anchorX + motion.offsetX, rendered.anchorY + motion.offsetY)
        .setAngle(rendered.baseRotation + motion.angle)
        .setScale(rendered.scaleX * motion.scaleX, rendered.scaleY * motion.scaleY)
        .setAlpha(motion.alpha);
    }
  }

  resolveActor(point: NormalizedPoint, baseDepth: number, actor: 'bird' | 'dog', actorPerspectiveDepth = point.y): ActorPropDepth {
    const result = resolveActorPropDepth(this.layout.placements, point, baseDepth, actor, actorPerspectiveDepth);
    this.sceneMap.setActorDepthDebug(actor, result.depth, result.propId, result.relation);
    return result;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const { visual } of this.rendered) visual.destroy(true);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  get placements() {
    return this.layout.placements;
  }
}

function createEnvironmentalVisual(scene: Phaser.Scene, definition: EnvironmentalPropDefinition, placement: ScenePropPlacement) {
  const container = scene.add.container(0, 0);
  if (definition.renderKind === 'atlas-frame') {
    container.add(scene.add.sprite(0, 0, `habitat-${definition.atlas}`, definition.frame)
      .setOrigin(...placement.origin)
      .setFlipX(Boolean(placement.flip)));
    return container;
  }
  const seed = hashSeed(`${placement.id}:shape`);
  if (definition.renderKind === 'fog-strip') {
    for (let index = 0; index < 4; index += 1) {
      const x = -72 + index * 46 + ((seed >>> (index * 3)) & 7);
      container.add(scene.add.ellipse(x, -8 - index % 2 * 5, 105, 28, 0xc8d4d8, .13));
    }
  } else if (definition.renderKind === 'rain-streaks') {
    for (let index = 0; index < 14; index += 1) {
      const x = -70 + ((seed + index * 37) % 140);
      const y = -105 + ((seed >>> (index % 16)) + index * 29) % 150;
      container.add(scene.add.rectangle(x, y, 2, 22 + index % 4 * 4, 0xc5dce8, .34).setAngle(-8));
    }
  } else {
    for (let index = 0; index < 16; index += 1) {
      const x = -76 + ((seed + index * 43) % 152);
      const y = -62 + ((seed >>> (index % 16)) + index * 31) % 80;
      container.add(scene.add.ellipse(x, y, 3 + index % 3, 2 + index % 2, 0xf4f8ff, .7));
    }
  }
  return container;
}
