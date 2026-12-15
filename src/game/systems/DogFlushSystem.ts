import Phaser from 'phaser';
import type { BirdEntity } from '../entities/BirdEntity';
import { huskySprite, type HuskyAnimationState } from '../../data/husky-sprites';
import { huskyBoundLift, huskyFlushMotion, huskyPatrolMotion } from '../../core/dog/husky-motion';
import { samplePathAt, type DogPatrolPath } from '../../core/scenes/scene-map';
import type { SeededRandom } from '../../core/rng';
import type { CoverPhase } from '../../core/campaign/cover-encounter';
import type { CampaignCover } from '../../data/campaign-habitats';
import type { SceneMapSystem } from './SceneMapSystem';
import type { ScenePropSystem } from './ScenePropSystem';

export class DogFlushSystem {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly contact: Phaser.GameObjects.Ellipse;
  private direction: 1 | -1 = 1;
  private flushStartedAt = Number.NEGATIVE_INFINITY;
  private turnUntil = 0;
  private nowMs = 0;
  private progress = 0;
  private progressRange: readonly [number, number] = [0, 1];
  private readonly path: DogPatrolPath;
  private readonly phaseOffsetMs: number;
  private readonly animationPhase: number;
  private readonly animationRateMultiplier: number;
  private readonly reducedMotion: boolean;
  private currentState: HuskyAnimationState = 'idle';
  private searchGoal?: { id: string; progress: number };

  constructor(private scene: Phaser.Scene, private sceneMap: SceneMapSystem, private sceneProps: ScenePropSystem, rng: SeededRandom, guided = false) {
    this.path = rng.pick(sceneMap.dogPatrolPaths());
    if (guided) this.progress = .5;
    this.phaseOffsetMs = rng.int(0, 9_799);
    this.animationPhase = this.phaseOffsetMs / 9_800;
    this.animationRateMultiplier = .96 + ((this.phaseOffsetMs * 2_654_435_761) >>> 0) / 0xffff_ffff * .08;
    this.reducedMotion = document.querySelector('#app')?.classList.contains('reduce-motion') === true
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const animation of huskySprite.animations) {
      const animationKey = `husky-${animation.key}`;
      if (!scene.anims.exists(animationKey)) {
        scene.anims.create({
          key: animationKey,
          frames: animation.frames.map((frame) => ({ key: huskySprite.textureKey, frame })),
          frameRate: this.reducedMotion ? 1 : animation.frameRate,
          repeat: this.reducedMotion ? 0 : animation.repeat,
        });
      }
    }
    this.contact = scene.add.ellipse(0, 0, 96, 12, sceneMap.map.locationId === 'willow' ? 0x2f4f86 : 0x0d1019, .43);
    this.sprite = scene.add.sprite(0, 0, huskySprite.textureKey, 'idle/0')
      .setOrigin(huskySprite.contactAnchor.x, huskySprite.contactAnchor.y)
      .setDepth(this.path.displayDepth);
    this.playState('idle');
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.sprite.destroy());
    this.resize();
  }

  update(nowMs: number, deltaMs: number, birds: readonly BirdEntity[]) {
    this.nowMs = nowMs;
    const flushElapsed = nowMs - this.flushStartedAt;
    const flushMotion = huskyFlushMotion(flushElapsed);
    const patrolMotion = huskyPatrolMotion(nowMs, this.phaseOffsetMs);
    const motion = flushMotion ?? patrolMotion;
    const dt = deltaMs / 1_000;
    this.progress += this.direction * .12 * motion.speedFactor * dt;
    if ((this.direction > 0 && this.progress >= this.progressRange[1]) || (this.direction < 0 && this.progress <= this.progressRange[0])) {
      this.progress = Math.min(this.progressRange[1], Math.max(this.progressRange[0], this.progress));
      this.direction = this.direction === 1 ? -1 : 1;
      this.turnUntil = nowMs + (this.reducedMotion ? 100 : 280);
      this.sprite.setFlipX(this.direction < 0);
    }
    const state = flushMotion?.state ?? (nowMs < this.turnUntil ? 'turnTransition' : patrolMotion.state);
    this.playState(state);
    this.positionOnPath(flushElapsed);
    if (flushMotion) return;
    const candidates = birds.filter(bird => bird.isSurfaceBound)
      .sort((a, b) => Math.hypot(a.x - this.sprite.x, a.y - this.sprite.y)
        - Math.hypot(b.x - this.sprite.x, b.y - this.sprite.y));
    for (const bird of candidates) {
      if (bird.disturb(this.sprite.x, this.sprite.y, nowMs)) {
        for (const other of candidates) other.hearFlockAlarm(bird, nowMs);
        this.flushStartedAt = nowMs;
        this.playState('boundCover');
        this.scene.events.emit('dog-flush', { speciesId: bird.plan.speciesId, surface: bird.plan.surface, initialState: bird.state });
        break;
      }
    }
  }

  seekCampaignCover(deltaMs: number, intent?: { site: CampaignCover; phase: CoverPhase; nowMs: number }) {
    if (!intent) {
      this.playState('idle');
      this.positionOnPath(0);
      return false;
    }
    const { site, phase, nowMs } = intent;
    this.nowMs = nowMs;
    if (site.id !== this.searchGoal?.id) {
      const [low, high] = this.progressRange;
      let goal = this.progress;
      let best = Infinity;
      // Follow the mapped dry-path bend nearest this cover pocket. The dog does
      // not wade out to a sea duck or run directly through a shoreline rock.
      for (let index = 0; index <= 48; index++) {
        const sample = low + (high - low) * index / 48;
        const point = samplePathAt(this.path.points, sample);
        const distance = Math.hypot(point.x - site.point.x, (point.y - site.point.y) * .7);
        if (distance < best) {
          best = distance;
          goal = sample;
        }
      }
      this.searchGoal = { id: site.id, progress: goal };
    }
    const distance = this.searchGoal.progress - this.progress;
    const near = Math.abs(distance) < .024;
    const water = site.cue === 'water';
    if (phase === 'searching' && !near) {
      this.direction = distance < 0 ? -1 : 1;
      const rate = Math.abs(distance) < .097 ? .15 : water ? .24 : .31;
      this.progress += this.direction * Math.min(Math.abs(distance), rate * deltaMs / 1_000);
    } else {
      const point = samplePathAt(this.path.points, this.progress);
      if (Math.abs(site.point.x - point.x) > .014) this.direction = site.point.x < point.x ? -1 : 1;
    }
    this.sprite.setFlipX(this.direction < 0);
    const searching = near ? water ? 'stopWatch' : 'sniff'
      : Math.abs(distance) < .097 ? 'slowCautious' : water ? 'searchWalk' : 'searchTrot';
    this.playState(phase === 'searching' ? searching
      : phase === 'signalling' ? water ? 'lookHiddenBird' : 'sniff'
      : phase === 'flushing' && !water ? 'flushReaction' : 'stopWatch');
    this.positionOnPath(0);
    return near;
  }

  celebrate() {
    this.playState('celebrate');
  }

  resize() {
    this.searchGoal = undefined;
    const visible = this.sceneMap.visibleBounds();
    const spriteMargin = 62 * this.sceneMap.worldObjectScale(this.path.objectScale[1]);
    const visibleSamples = Array.from({ length: 101 }, (_, index) => index / 100).filter((progress) => {
      const point = samplePathAt(this.path.points, progress);
      const world = this.sceneMap.toWorld(point);
      return point.x >= visible.minX && point.x <= visible.maxX && point.y >= visible.minY && point.y <= visible.maxY
        && world.x >= spriteMargin && world.x <= this.scene.scale.width - spriteMargin;
    });
    this.progressRange = visibleSamples.length ? [visibleSamples[0]!, visibleSamples[visibleSamples.length - 1]!] : [0, 1];
    this.progress = Math.min(this.progressRange[1], Math.max(this.progressRange[0], this.progress || this.progressRange[0]));
    this.positionOnPath(this.nowMs - this.flushStartedAt);
  }

  private playState(state: HuskyAnimationState) {
    if (this.currentState === state && (this.reducedMotion || this.sprite.anims.currentAnim)) return;
    this.currentState = state;
    const definition = huskySprite.animations.find(({ key }) => key === state);
    if (!definition) throw new Error(`Missing Alaskan Husky animation: ${state}`);
    if (this.reducedMotion) {
      this.sprite.anims.stop();
      this.sprite.setFrame(definition.frames[0]!);
    } else {
      const looping = definition.repeat === -1 && !['boundCover', 'flushReaction'].includes(state);
      this.sprite.play(`husky-${state}`, true);
      this.sprite.anims.timeScale = looping ? this.animationRateMultiplier : 1;
      if (looping && definition.frames.length > 1) this.sprite.anims.setProgress(this.animationPhase);
    }
    const vocalization = state === 'sniff'
      ? 'sniff'
      : state === 'alert' || state === 'flushReaction'
        ? 'bark'
        : state === 'stopWatch'
          ? 'pant'
          : state === 'searchTrot' || state === 'run'
            ? 'movement'
            : state === 'celebrate'
              ? 'celebrate'
              : undefined;
    if (vocalization) this.scene.events.emit('dog-vocalization', { vocalization });
  }

  private positionOnPath(flushElapsed: number) {
    const normalized = samplePathAt(this.path.points, this.progress);
    const world = this.sceneMap.toWorld(normalized);
    const scale = this.path.objectScale[0] + (this.path.objectScale[1] - this.path.objectScale[0]) * normalized.y;
    const worldScale = this.sceneMap.worldObjectScale(scale);
    const lift = this.currentState === 'boundCover' ? huskyBoundLift(flushElapsed, this.reducedMotion) * worldScale : 0;
    this.sprite.setPosition(world.x, world.y - lift).setScale(worldScale);
    const propDepth = this.sceneProps.resolveActor(normalized, this.path.displayDepth, 'dog');
    this.sprite.setDepth(propDepth.depth);
    this.contact.setPosition(world.x, world.y - worldScale).setScale(worldScale)
      .setDepth(propDepth.depth - .1).setAlpha(lift > 0 ? .45 : 1);
    this.scene.events.emit('dog-map-position', {
      characterId: huskySprite.characterId,
      animationState: this.currentState,
      frame: this.sprite.frame.name,
      facing: this.direction > 0 ? 'right' : 'left',
      flipX: this.sprite.flipX,
      reducedMotion: this.reducedMotion,
      animationPhase: this.animationPhase,
      animationRateMultiplier: this.sprite.anims.timeScale,
      pathId: this.path.id,
      worldX: world.x,
      worldY: world.y,
      renderedContactY: this.sprite.y,
      contactError: Math.abs(this.sprite.y - world.y),
      progress: this.progress,
      scale: worldScale,
      depth: propDepth.depth,
      propId: propDepth.propId,
      relation: propDepth.relation,
      mapDepth: normalized.y,
      occlusion: propDepth.relation === 'behind' ? .32 : 0,
    });
  }
}
