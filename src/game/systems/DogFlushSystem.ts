import Phaser from 'phaser';
import type { BirdEntity } from '../entities/BirdEntity';
import { huskySprite, type HuskyAnimationState } from '../../data/husky-sprites';
import { huskyBoundLift, huskyFlushMotion, huskyPatrolMotion, huskySearchPlan, huskySearchMotion, stepHuskyToward, type HuskySearchPlan } from '../../core/dog/husky-motion';
import { samplePathAt, type DogPatrolPath } from '../../core/scenes/scene-map';
import { SeededRandom } from '../../core/rng';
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
  private searchGoal?: { id: string; visit: number; progress: number; plan: HuskySearchPlan };
  private searchVelocity = 0;
  private celebrationUntil = 0;
  private readonly searchRng: SeededRandom;
  private phaseSince = 0;
  private currentPhase?: CoverPhase;

  constructor(private scene: Phaser.Scene, private sceneMap: SceneMapSystem, private sceneProps: ScenePropSystem, rng: SeededRandom, guided = false) {
    this.searchRng = rng.fork('cover-search');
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
    const terrain = sceneMap.map.locationId;
    const contactColor = ['arctic', 'willow', 'alpine'].includes(terrain) ? 0x304f76
      : ['cook', 'aleutian', 'copper', 'southeast'].includes(terrain) ? 0x14232d : 0x191c15;
    this.contact = scene.add.ellipse(0, 0, 84, 10, contactColor, .45);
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
    const celebrating = !flushMotion && nowMs < this.celebrationUntil;
    const motion = flushMotion ?? (celebrating ? { state: 'celebrate', speedFactor: 0 } : patrolMotion);
    const dt = deltaMs / 1_000;
    this.progress += this.direction * .12 * motion.speedFactor * dt;
    if ((this.direction > 0 && this.progress >= this.progressRange[1]) || (this.direction < 0 && this.progress <= this.progressRange[0])) {
      this.progress = Math.min(this.progressRange[1], Math.max(this.progressRange[0], this.progress));
      this.direction = this.direction === 1 ? -1 : 1;
      this.turnUntil = nowMs + (this.reducedMotion ? 100 : 280);
      this.sprite.setFlipX(this.direction < 0);
    }
    const state = flushMotion || celebrating ? motion.state : nowMs < this.turnUntil ? 'turnTransition' : patrolMotion.state;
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

  seekCampaignCover(nowMs: number, deltaMs: number, intent?: { site: CampaignCover; phase: CoverPhase; visit: number }) {
    this.nowMs = nowMs;
    if (!intent) {
      const cycle = (nowMs + this.phaseOffsetMs) % 3_700;
      this.playState(nowMs < this.celebrationUntil ? 'celebrate' : cycle < 650 ? 'lookHiddenBird' : 'idle');
      this.positionOnPath(0);
      return false;
    }
    const { site, phase, visit } = intent;
    if (site.id !== this.searchGoal?.id || visit !== this.searchGoal.visit) {
      const [low, high] = this.progressRange;
      let goal = this.progress;
      let best = Infinity;
      // Follow the mapped dry-path bend nearest this cover pocket. The dog does
      // not wade out to a sea duck or run directly through a shoreline rock.
      for (let index = 0; index <= 56; index++) {
        const sample = low + (high - low) * index / 56;
        const point = samplePathAt(this.path.points, sample);
        const distance = Math.hypot(point.x - site.point.x, (point.y - site.point.y) * .7);
        if (distance < best) {
          best = distance;
          goal = sample;
        }
      }
      this.searchGoal = { id: site.id, visit, progress: goal, plan: huskySearchPlan(site.cue, this.searchRng.fork(visit + ':' + site.id).next()) };
      this.currentPhase = undefined;
    }
    if (this.currentPhase !== phase) {
      this.currentPhase = phase;
      this.phaseSince = nowMs;
    }
    let distance = this.searchGoal.progress - this.progress;
    const motion = huskySearchMotion(this.searchGoal.plan, phase, nowMs - this.phaseSince, Math.abs(distance));
    if (phase === 'searching') {
      const step = stepHuskyToward(distance, this.searchVelocity, motion.speedFactor, deltaMs / 1_000);
      this.progress += step.delta;
      this.searchVelocity = step.velocity;
      if (motion.speedFactor > 0) this.direction = distance < 0 ? -1 : 1;
      distance -= step.delta;
    } else {
      this.searchVelocity = 0;
      const point = samplePathAt(this.path.points, this.progress);
      if (Math.abs(site.point.x - point.x) > .014) this.direction = site.point.x < point.x ? -1 : 1;
    }
    this.sprite.setFlipX(this.direction < 0);
    this.playState(phase === 'watching' && nowMs < this.celebrationUntil ? 'celebrate' : motion.state);
    this.positionOnPath(0);
    return Math.abs(distance) < .024;
  }

  celebrate() {
    this.celebrationUntil = this.nowMs + 1_250;
    this.playState('celebrate');
  }

  resize() {
    this.searchGoal = undefined;
    this.searchVelocity = 0;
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
    const airborne = Math.min(1, lift / Math.max(1, 18 * worldScale));
    this.contact.setPosition(world.x, world.y - worldScale)
      .setScale(worldScale * (1 + airborne * .28), worldScale * (1 + airborne * .16))
      .setDepth(propDepth.depth - .1).setAlpha(1 - airborne * .57);
    this.scene.events.emit('dog-map-position', {
      characterId: huskySprite.characterId,
      animationState: this.currentState,
      searchStyle: this.searchGoal?.plan.style ?? 'patrol',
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
