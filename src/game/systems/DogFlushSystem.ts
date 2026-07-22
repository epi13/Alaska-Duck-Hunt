import Phaser from 'phaser';
import type { BirdEntity } from '../entities/BirdEntity';
import { retrieverSheet } from '../../data/scene-art';
import { evaluatePerspective, smoothPerspectiveDepth } from '../../core/scenes/perspective-model';
import { sampleDepthPathAt, type DogPatrolPath } from '../../core/scenes/scene-map';
import type { SeededRandom } from '../../core/rng';
import type { SceneMapSystem } from './SceneMapSystem';
import type { EnvironmentalPropSystem } from './EnvironmentalPropSystem';

export class DogFlushSystem {
  readonly sprite: Phaser.GameObjects.Sprite;
  private direction: 1 | -1 = 1;
  private boundUntil = 0;
  private progress = 0;
  private progressRange: readonly [number, number] = [0, 1];
  private readonly path: DogPatrolPath;
  private currentDepth: number;
  private debugDisableFlush = false;
  constructor(private scene: Phaser.Scene, private sceneMap: SceneMapSystem, private sceneProps: EnvironmentalPropSystem, rng: SeededRandom) {
    this.path = rng.pick(sceneMap.dogPatrolPaths());
    this.currentDepth = this.path.points[0]!.depth;
    if (import.meta.env.DEV) this.applyDebugDepthOverride();
    for (const [key, start, end, frameRate] of [['search', 4, 7, 7], ['bound', 8, 11, 9], ['run', 0, 3, 10]] as const) {
      const animationKey = `retriever-${key}`;
      if (!scene.anims.exists(animationKey)) scene.anims.create({ key: animationKey, frames: scene.anims.generateFrameNumbers(retrieverSheet.key, { start, end }), frameRate, repeat: -1 });
    }
    this.sprite = scene.add.sprite(0, 0, retrieverSheet.key, 4).setOrigin(0.5, 1).setDepth(this.path.displayDepth).play('retriever-search');
    this.resize();
  }

  private applyDebugDepthOverride() {
    const params = new URLSearchParams(globalThis.location?.search ?? '');
    const preference = params.get('debugDogDepth');
    this.debugDisableFlush = params.get('debugFreezeAnimals') === '1';
    if (preference !== 'near' && preference !== 'far') return;
    const target = preference === 'near' ? 1 : 0;
    const candidates = Array.from({ length: 101 }, (_, index) => {
      const progress = index / 100;
      const point = sampleDepthPathAt(this.path.points, progress);
      return { progress, depth: point.depth };
    });
    candidates.sort((a, b) => Math.abs(a.depth - target) - Math.abs(b.depth - target) || a.progress - b.progress);
    this.progress = candidates[0]?.progress ?? 0;
    this.currentDepth = candidates[0]?.depth ?? this.currentDepth;
  }

  update(nowMs: number, deltaMs: number, birds: readonly BirdEntity[]) {
    const dt = deltaMs / 1_000;
    this.progress += this.direction * .085 * dt;
    if ((this.direction > 0 && this.progress >= this.progressRange[1]) || (this.direction < 0 && this.progress <= this.progressRange[0])) {
      this.progress = Math.min(this.progressRange[1], Math.max(this.progressRange[0], this.progress));
      this.direction = this.direction === 1 ? -1 : 1;
      this.sprite.setFlipX(this.direction < 0);
    }
    this.positionOnPath(nowMs, deltaMs);
    if (nowMs >= this.boundUntil) this.sprite.play('retriever-search', true);
    if (this.debugDisableFlush) return;
    for (const bird of birds) {
      const dogPoint = sampleDepthPathAt(this.path.points, this.progress);
      if (bird.disturb(dogPoint, this.sceneMap.map.sourceSize, nowMs)) {
        this.boundUntil = nowMs + 520;
        this.sprite.play('retriever-bound', true);
        this.scene.events.emit('dog-flush', { speciesId: bird.plan.speciesId, surface: bird.plan.surface, initialState: bird.state });
      }
    }
  }

  resize() {
    const visible = this.sceneMap.visibleBounds();
    const visibleSamples = Array.from({ length: 101 }, (_, index) => index / 100).filter((progress) => {
      const point = sampleDepthPathAt(this.path.points, progress);
      return point.x >= visible.minX && point.x <= visible.maxX && point.y >= visible.minY && point.y <= visible.maxY;
    });
    this.progressRange = visibleSamples.length ? [visibleSamples[0]!, visibleSamples[visibleSamples.length - 1]!] : [0, 1];
    this.progress = Math.min(this.progressRange[1], Math.max(this.progressRange[0], this.progress || this.progressRange[0]));
    this.positionOnPath(this.scene.time.now, 0);
  }

  private positionOnPath(nowMs: number, deltaMs: number) {
    const normalized = sampleDepthPathAt(this.path.points, this.progress);
    const world = this.sceneMap.toWorld(normalized);
    this.currentDepth = smoothPerspectiveDepth(this.currentDepth, normalized.depth, deltaMs);
    const perspective = evaluatePerspective({
      locationId: this.sceneMap.map.locationId,
      region: this.path,
      normalizedPosition: normalized,
      normalizedDepth: this.currentDepth,
      objectType: 'dog',
      objectBaseScale: 1,
      stateScaleModifier: nowMs < this.boundUntil ? 1.04 : 1,
    });
    const finalScale = perspective.renderedScale * this.sceneMap.viewportScale();
    this.sprite.setPosition(world.x, world.y).setScale(finalScale);
    this.sprite.anims.timeScale = perspective.movementSpeedPresentationFactor;
    const propDepth = this.sceneProps.resolveActor(normalized, perspective.displayDepth, 'dog', perspective.mapDepth);
    this.sprite.setDepth(propDepth.depth);
    this.scene.events.emit('dog-map-position', {
      pathId: this.path.id,
      worldX: world.x,
      worldY: world.y,
      progress: this.progress,
      depth: propDepth.depth,
      mapDepth: perspective.mapDepth,
      baseScale: perspective.baseScale,
      perspectiveMultiplier: perspective.perspectiveMultiplier,
      finalScale,
      hitboxWidth: retrieverSheet.frameWidth * perspective.effectiveHitboxScale * this.sceneMap.viewportScale(),
      hitboxHeight: retrieverSheet.frameHeight * perspective.effectiveHitboxScale * this.sceneMap.viewportScale(),
      movementSpeedPresentationFactor: perspective.movementSpeedPresentationFactor,
      audioDistance: perspective.audioDistance,
      shadowScale: perspective.shadowScale * this.sceneMap.viewportScale(),
      contactError: Math.hypot(this.sprite.x - world.x, this.sprite.y - world.y),
      propId: propDepth.propId,
      relation: propDepth.relation,
    });
  }
}
