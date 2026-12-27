import { birds, containsPoint, motion } from '../../core/hunt';
import Phaser from 'phaser';
import { cruiseMotion, disturbanceDelay, flockAlarmDelay, launches, launchVector } from '../../core/birds/bird-behavior';
import { animationStartFrame, isLoopingBirdAnimation, shouldStartAnimation } from '../../core/birds/bird-animation';
import { motionPose, shouldFlipSprite, type FacingDirection } from '../../core/birds/bird-facing';
import type { BirdPlan } from '../../core/birds/bird-plan';
import { assertBirdPlacement, birdPlacementCompatibility, type SpriteContactType } from '../../core/birds/bird-placement';
import { poseFacing, type BirdClip } from '../../data/bird-clips';
import { BIRD_STATES, transitionBirdState, type BirdEvent, type BirdState } from '../../core/birds/bird-state';
import { contactAnchorFor, frameFor, type BirdSpriteDefinition } from '../../data/bird-sprites';
import { birdAnimationKey } from '../systems/BirdAnimationSystem';

export interface BirdScenePlacement {
  readonly regionId: string;
  readonly normalizedX: number;
  readonly normalizedY: number;
  readonly scale: number;
  readonly authoredScale: number;
  readonly displayDepth: number;
  readonly depth: number;
  readonly occluded: boolean;
}

export class BirdEntity extends Phaser.GameObjects.Sprite {
  readonly plan: BirdPlan;
  readonly definition: BirdSpriteDefinition;
  readonly protectedBird: boolean;
  state: BirdState;
  stateSince: number;
  flightSince = 0;
  private pendingDisturbance?: number;
  private resolvedBiologicalVariant: string;
  private nowMs: number;
  private course: BirdPlan;
  private departures = 0;
  private returning = false;
  private heading: FacingDirection;
  private nextDeparture: number;
  private clip?: BirdClip;
  private vx = 0;
  private vy = 0;
  private placement: BirdScenePlacement;
  private landingTarget?: BirdScenePlacement & { readonly worldX: number; readonly worldY: number };
  private environmentalOcclusion = 0;
  private environmentalDepth?: number;
  private animationStartCount = 0;
  private lastAnimationStartFrame = 0;
  private lastAnimationKey?: string;
  private readonly reducedMotion: boolean;
  private campaignEncounter = false;
  private coverReleaseAt: number | undefined;
  private campaignScreened = false;

  constructor(scene: Phaser.Scene, plan: BirdPlan, definition: BirdSpriteDefinition, x: number, y: number, protectedBird: boolean, placement: BirdScenePlacement, nowMs: number) {
    const variantIndex = Math.max(0, definition.biologicalVariants.findIndex((variant) => plan.biologicalVariant === variant));
    const biologicalVariant = definition.biologicalVariants[variantIndex] ?? definition.biologicalVariants[0];
    super(scene, x, y, definition.textureKey, frameFor(definition, biologicalVariant, plan.individualVisualVariant, definition.animations[plan.initialState as BirdClip].frames[0]!));
    this.plan = plan;
    this.course = plan;
    this.heading = plan.idleDirection;
    this.nowMs = nowMs;
    this.nextDeparture = nowMs + 9_000 + (plan.flockId % 5_000) + plan.reactionDelayMs;
    this.definition = definition;
    this.protectedBird = protectedBird;
    this.placement = placement;
    this.resolvedBiologicalVariant = biologicalVariant;
    this.reducedMotion = document.querySelector('#app')?.classList.contains('reduce-motion') === true
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.state = plan.initialState;
    this.stateSince = nowMs;
    scene.add.existing(this);
    this.applyStateVisual();
    this.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.applyFacing, this);
    this.playState(this.state);
    scene.events.emit('bird-state', { speciesId: plan.speciesId, from: null, to: this.state, surface: plan.surface });
  }

  holdInCampaignCover() {
    this.campaignEncounter = true;
    this.coverReleaseAt = Infinity;
    this.setVisible(false);
  }

  releaseFromCampaignCover(nowMs: number) {
    if (this.coverReleaseAt !== undefined) this.coverReleaseAt = nowMs;
  }

  get campaignExposed() {
    return Boolean(birds.exposed(BIRD_STATES.indexOf(this.state), Number(this.campaignEncounter),
      Number(this.visible), Number(this.campaignScreened), this.nowMs - this.stateSince));
  }

  applyCampaignFlightCover(covered: boolean) {
    if (!this.campaignEncounter || this.isSurfaceBound) return;
    this.campaignScreened = covered;
    const depth = this.definition.visuals[this.state]?.depth ?? 50;
    // Once clear, fly ahead of mid-depth cover but still behind the foremost scenery.
    this.setDepth(covered ? depth : Math.max(depth, 67));
  }

  get targetable() {
    const visual = this.definition.visuals[this.state];
    return Boolean(birds.eligible(BIRD_STATES.indexOf(this.state), Number(this.campaignEncounter),
      Number(this.campaignExposed), Number(this.definition.targetableStates.includes(this.state)),
      visual?.occlusion ?? 0, this.environmentalOcclusion));
  }

  get hitbox() {
    return this.definition.visuals[this.state]?.hitbox ?? ([60, 45] as const);
  }

  get sceneRegionId() { return this.placement.regionId; }
  get sceneDepth() { return this.placement.depth; }
  get normalizedAnchor() { return { x: this.placement.normalizedX, y: this.placement.normalizedY }; }
  get authoredSceneScale() { return this.placement.authoredScale; }
  get mappedDisplayDepth() { return this.placement.displayDepth; }
  get isSurfaceBound() { return Boolean(motion.surfaceBound(BIRD_STATES.indexOf(this.state))); }
  get landingDirection() { return this.heading; }
  get needsLandingAnchor() { return this.state === 'descending' && !this.landingTarget; }
  get pendingLandingAnchor() {
    return this.landingTarget
      ? { x: this.landingTarget.normalizedX, y: this.landingTarget.normalizedY, authoredScale: this.landingTarget.authoredScale }
      : undefined;
  }
  get contactType(): SpriteContactType | undefined {
    if (!this.isSurfaceBound && !(this.state === 'landing' && this.landingTarget)) return undefined;
    const contactState = this.state === 'landing' ? 'settled' : this.state;
    return assertBirdPlacement(this.plan.speciesId, this.definition.family, contactState, this.plan.surface, this.perchId).contact;
  }
  private get perchId() { return this.plan.surface === 'lowBranch' ? this.placement.regionId : undefined; }

  reanchor(x: number, y: number, normalizedX: number, normalizedY: number, scale = this.placement.scale) {
    if (!this.isSurfaceBound) return;
    this.setPosition(x, y);
    this.placement = { ...this.placement, normalizedX, normalizedY, scale };
    this.applyStateVisual();
  }

  setLandingTarget(placement: BirdScenePlacement & { readonly worldX: number; readonly worldY: number }) {
    if (this.state !== 'descending') throw new Error(`Cannot assign a landing anchor while bird is ${this.state}.`);
    const compatibility = assertBirdPlacement(
      this.plan.speciesId,
      this.definition.family,
      'settled',
      this.plan.surface,
      this.plan.surface === 'lowBranch' ? placement.regionId : undefined,
    );
    contactAnchorFor(this.definition, 'settled', compatibility.contact);
    this.landingTarget = placement;
  }

  abortLanding() {
    if (this.state !== 'descending') return;
    this.returning = false;
    this.departures = Math.max(2, this.departures);
    this.course = { ...this.plan, direction: this.heading };
    this.advanceTo('flying');
  }

  relocateAnchor(anchor: BirdScenePlacement & { readonly worldX: number; readonly worldY: number }) {
    if (this.landingTarget) this.landingTarget = anchor;
    if (this.isSurfaceBound || this.state === 'landing') {
      this.placement = anchor;
      this.setPosition(anchor.worldX, anchor.worldY);
      this.applyStateVisual();
    }
  }

  relayoutLandingTarget(worldX: number, worldY: number, scale: number) {
    if (!this.landingTarget) return;
    this.landingTarget = { ...this.landingTarget, worldX, worldY, scale };
    if (this.state === 'landing') this.relocateAnchor(this.landingTarget);
  }

  renderedContactPoint() {
    const type = this.contactType;
    if (!type) return undefined;
    const anchor = contactAnchorFor(this.definition, this.state, type);
    const renderedX = this.flipX ? 1 - anchor.x : anchor.x;
    return {
      x: this.x + (renderedX - this.originX) * this.displayWidth,
      y: this.y + (anchor.y - this.originY) * this.displayHeight,
    };
  }

  assertContactAt(expectedX: number, expectedY: number, tolerance = 2) {
    const rendered = this.renderedContactPoint();
    if (!rendered) return;
    const error = Math.hypot(rendered.x - expectedX, rendered.y - expectedY);
    if (error > tolerance) throw new Error(`${this.plan.speciesId}/${this.state} contact is ${error.toFixed(2)}px from its scene-map anchor.`);
  }

  containsHitPoint(x: number, y: number) {
    const [width, height] = this.hitbox;
    const { x: centerX, y: centerY } = this.hitCenter;
    const radiusX = width * Math.abs(this.scaleX) * .5;
    const radiusY = height * Math.abs(this.scaleY) * .5;
    return containsPoint(x - centerX, y - centerY, radiusX, radiusY);
  }

  get hitCenter() {
    return {
      x: this.x + (.5 - this.originX) * this.displayWidth,
      y: this.y + (.5 - this.originY) * this.displayHeight,
    };
  }

  get animationTelemetry() {
    const animation = this.clip && this.definition.animations[this.clip];
    const key = this.lastAnimationKey;
    return {
      speciesId: this.plan.speciesId,
      individualVisualSeed: this.plan.individualVisualSeed,
      state: this.state,
      visible: this.visible,
      exposed: this.campaignExposed,
      targetable: this.targetable,
      animationKey: key ?? 'static',
      frame: String(this.frame.name),
      x: this.x, y: this.y, vx: this.vx, vy: this.vy,
      flipX: this.flipX, flipY: this.flipY, rotation: this.rotation,
      heading: this.heading, clip: this.clip,
      animationPhase: this.plan.animationPhase,
      animationProgress: this.anims.currentAnim ? this.anims.getProgress() : 0,
      animationRateMultiplier: this.anims.timeScale,
      animationStartFrame: this.lastAnimationStartFrame,
      animationStartCount: this.animationStartCount,
      looping: animation ? isLoopingBirdAnimation(this.state, animation.repeat) : false,
    };
  }

  applyEnvironmentalCover(occlusion: number, depth?: number) {
    this.environmentalOcclusion = this.isSurfaceBound ? occlusion : 0;
    this.environmentalDepth = this.isSurfaceBound ? depth : undefined;
    if (this.environmentalDepth !== undefined) this.setDepth(this.environmentalDepth);
  }

  disturb(dogX: number, dogY: number, nowMs: number): boolean {
    if (!birds.alarm(BIRD_STATES.indexOf(this.state), Number(this.campaignEncounter),
      Number(this.pendingDisturbance !== undefined), 0, 0, 0)) return false;
    const delay = disturbanceDelay(this.plan, { dogX, dogY, birdX: this.x, birdY: this.y, nowMs });
    if (delay === undefined) return false;
    this.pendingDisturbance = nowMs + delay;
    return true;
  }

  hearFlockAlarm(source: BirdEntity, nowMs: number) {
    if (!birds.alarm(BIRD_STATES.indexOf(this.state), Number(this.campaignEncounter),
      Number(this.pendingDisturbance !== undefined), 1, Number(this === source), Number(this.plan.flockId === source.plan.flockId))) return;
    const delay = flockAlarmDelay(this.plan, Math.hypot(source.x - this.x, source.y - this.y));
    if (delay !== undefined) this.pendingDisturbance = Math.min(this.pendingDisturbance ?? Infinity, nowMs + delay);
  }

  strike() {
    if (!this.targetable) return false;
    this.advance('hit');
    return true;
  }

  updateBehavior(nowMs: number, deltaMs: number, width: number, height: number) {
    if (!this.active) return;
    this.nowMs = nowMs;
    if (this.coverReleaseAt !== undefined) {
      if (nowMs < this.coverReleaseAt) return;
      this.coverReleaseAt = undefined;
      this.nextDeparture = nowMs;
    }
    const elapsed = nowMs - this.stateSince;
    const launch = launches[this.plan.takeoffStyle];
    const dt = deltaMs / 1_000;
    this.vx = this.vy = 0;
    const due = nowMs >= Math.min(this.pendingDisturbance ?? Infinity, this.nextDeparture);
    const action = birds.action(BIRD_STATES.indexOf(this.state), elapsed, Number(due),
      Number(this.pendingDisturbance !== undefined), this.plan.revealDurationMs, this.plan.alertDurationMs,
      launch.windup, launch.duration, this.plan.idleDelay ?? 0);
    if (action === birds.actions.Disturb) {
      this.pendingDisturbance = undefined;
      this.advance('disturbed');
    } else if (action === birds.actions.Reveal) this.advance('reveal-complete');
    else if (action === birds.actions.Fall) this.advanceTo('falling');
    else if (action === birds.actions.Orient) {
      const preferred = this.returning ? -this.course.direction : this.plan.direction;
      const direction = birds.orient(this.x, width, this.plan.speed, preferred) as FacingDirection;
      this.course = { ...this.plan, direction, flightProfile: this.returning ? 'circlingReturn' : this.plan.flightProfile };
      this.heading = direction;
      this.advance('alert-complete');
    } else if (action === birds.actions.Launch) this.advance('anticipation-complete');
    else if (action === birds.actions.Depart) {
      this.flightSince = nowMs;
      this.departures += 1;
      if (this.returning) this.advanceTo('returning');
      else this.advance('takeoff-complete');
    } else if (action === birds.actions.Settle) {
      this.returning = Boolean(motion.repeat(this.departures, Number(this.plan.willReturn)));
      this.nextDeparture = motion.departAt(nowMs, Number(this.returning), this.plan.reactionDelayMs);
      this.advance('settle');
      this.landingTarget = undefined;
    } else if (action === birds.actions.Idle) {
      this.updateIdle();
    }

    const state = BIRD_STATES.indexOf(this.state);
    const kind = motion.kind(state, Number(this.landingTarget !== undefined));
    let step: ReturnType<typeof motion.surface> | undefined;
    if (kind === motion.kinds.Approach && this.landingTarget) {
      const target = this.landingTarget;
      const dx = target.worldX - this.x;
      const contact = assertBirdPlacement(this.plan.speciesId, this.definition.family, 'settled',
        this.plan.surface, this.plan.surface === 'lowBranch' ? target.regionId : undefined).contact;
      const contactY = contactAnchorFor(this.definition, 'landing', contact).y;
      const dy = target.worldY - (contactY - 0.5) * this.displayHeight - this.y;
      step = motion.landing(this.x, this.y, target.worldX, target.worldY, dx, dy,
        Math.hypot(dx, dy), this.plan.speed, dt);
    } else if (kind === motion.kinds.Cruise) {
      const elapsed = nowMs - this.flightSince;
      const vector = cruiseMotion(this.course, elapsed, this.y, height);
      step = motion.airborne(state, this.x, this.y, width, vector.x, vector.y, dt, elapsed,
        this.plan.flightDurationMs, Number(this.plan.willLand), this.departures,
        Number(this.returning), Number(vector.gliding), Number(this.plan.flightProfile === 'dartingFlight'));
    } else if (kind === motion.kinds.Launching) {
      const vector = launchVector(this.course, nowMs - this.stateSince);
      step = motion.integrate(this.x, this.y, vector.x, vector.y, dt, motion.cues.None);
    } else if (kind === motion.kinds.Drop) {
      step = motion.drop(this.x, this.y, height, dt);
    } else if (kind === motion.kinds.Surface) {
      step = motion.surface(state, this.x, this.y, width, this.heading, dt);
      // Surface turns change facing before computing sprite pitch.
      this.heading = Math.sign(step.vx) as FacingDirection;
    }
    if (step) this.applyMotion(step, dt);

    if (this.campaignEncounter) {
      // Stay concealed through the ground reaction. Blend into view as the bird rises
      // above the solid cover, instead of exposing an immobile pre-takeoff silhouette.
      this.setVisible(!this.isSurfaceBound);
      this.setAlpha(this.state === 'takeoff' ? Math.min(1, Math.max(.16, (nowMs - this.stateSince) / 190)) : 1);
    }

    // Only retire departing birds once their whole silhouette has cleared the sky.
    if (motion.retire(BIRD_STATES.indexOf(this.state), this.x, this.y, width, this.displayWidth)) this.destroy();
  }

  private updateIdle() {
    const water = this.plan.surface === 'openWater' || this.plan.surface === 'shallowWater';
    const dive = ['diver', 'seaDuck'].includes(this.definition.family);
    const proposed = BIRD_STATES[motion.idle(BIRD_STATES.indexOf(this.state), Number(water), Number(dive))]!;
    if (birdPlacementCompatibility(this.plan.speciesId, this.definition.family, proposed, this.plan.surface).compatible) {
      this.advanceTo(proposed);
    }
  }

  private applyMotion(step: ReturnType<typeof motion.surface>, dt: number) {
    this.x = step.x;
    this.y = step.y;
    this.vx = step.vx;
    this.vy = step.vy;
    if (step.moving) {
      const { direction, pitch } = motionPose(this.heading, this.rotation, step.vx, step.vy, this.plan.maximumTurnRate, dt);
      this.heading = direction;
      this.rotation = this.reducedMotion ? 0 : pitch;
      this.applyFacing();
    }
    switch (step.cue) {
      case motion.cues.Land:
        this.placement = this.landingTarget!;
        this.setRotation(0);
        this.advance('land');
        break;
      case motion.cues.Descend: this.advance('descend'); break;
      case motion.cues.Fallen: this.advance('fall-complete'); break;
      case motion.cues.Glide: this.playState('glide'); break;
      case motion.cues.Bank: this.playState('banking'); break;
      case motion.cues.Fly: this.playState('flying'); break;
    }
  }

  resizeAirborne(xRatio: number, yRatio: number, scale: number) {
    if (this.isSurfaceBound || this.state === 'landing') return;
    this.setPosition(this.x * xRatio, this.y * yRatio);
    this.placement = { ...this.placement, scale };
    this.applyStateVisual();
  }

  private advance(event: BirdEvent) {
    this.advanceTo(transitionBirdState(this.state, event, { revealBeforeFlush: this.plan.revealBeforeFlush }));
  }

  private advanceTo(next: BirdState) {
    if (next === this.state) return;
    const previous = this.state;
    if (next === 'takeoff' || next === 'hit') {
      const center = this.hitCenter;
      this.setPosition(center.x, center.y);
      this.landingTarget = undefined;
      this.environmentalDepth = undefined;
      this.environmentalOcclusion = 0;
      if (next === 'hit') this.setRotation(0);
    }
    this.state = next;
    this.stateSince = this.nowMs;
    if (next === 'escaped') return;
    this.applyStateVisual();
    this.playState(next);
    const spatial = {
      speciesId: this.plan.speciesId,
      family: this.definition.family,
      surface: this.plan.surface,
      worldX: this.x,
      mapDepth: this.sceneDepth,
      occlusion: this.environmentalOcclusion,
      rear: this.isSurfaceBound && this.environmentalDepth !== undefined && this.environmentalDepth < this.depth,
    };
    if (['alert', 'revealing'].includes(next) && ['concealed', 'resting', 'foraging', 'walking', 'swimming', 'diving', 'perched', 'settled'].includes(previous)) {
      this.scene.events.emit('bird-flush', spatial);
    } else if (next === 'takeoff') {
      this.scene.events.emit('bird-takeoff', spatial);
    } else if (next === 'settled') {
      this.scene.events.emit('bird-land', spatial);
    }
    this.scene.events.emit('bird-state', { speciesId: this.plan.speciesId, from: previous, to: next, surface: this.plan.surface });
  }

  private applyStateVisual() {
    const visual = this.definition.visuals[this.state] ?? this.definition.visuals.flying!;
    const surfaceBound = this.isSurfaceBound;
    const anchoredLanding = this.state === 'landing' && this.landingTarget !== undefined;
    const anchored = surfaceBound || anchoredLanding;
    const origin = anchored
      ? (() => {
          const contactState = anchoredLanding ? 'settled' : this.state;
          const compatibility = assertBirdPlacement(this.plan.speciesId, this.definition.family, contactState, this.plan.surface, this.perchId);
          const contact = contactAnchorFor(this.definition, this.state, compatibility.contact);
          return [contact.x, contact.y] as const;
        })()
      : visual.origin;
    this.setScale(visual.scale * this.plan.scaleMultiplier * this.placement.scale)
      .setOrigin(...origin)
      .setDepth(anchored ? (this.environmentalDepth ?? this.placement.displayDepth) : visual.depth);
  }

  private applyFacing() {
    const pose = String(this.frame.name).split('/')[2]!;
    const facing = poseFacing(this.plan.speciesId, this.resolvedBiologicalVariant, pose, this.definition.authoredFacing);
    this.setFlipX(shouldFlipSprite(facing, this.heading));
  }

  private playState(clip: BirdClip | 'escaped') {
    if (clip === 'escaped' || clip === this.clip || (this.reducedMotion && clip === 'glide')) return;
    const key = birdAnimationKey(this.definition, this.resolvedBiologicalVariant, this.plan.individualVisualVariant, clip);
    if (!shouldStartAnimation(this.lastAnimationKey, key)) return;
    this.clip = clip;
    this.lastAnimationKey = key;
    const animation = this.definition.animations[clip];
    const looping = isLoopingBirdAnimation(this.state, animation.repeat);
    const startFrame = animationStartFrame(this.plan.animationPhase, animation.frames.length, looping);
    if (this.reducedMotion) {
      this.anims.stop();
      this.setFrame(frameFor(this.definition, this.resolvedBiologicalVariant, this.plan.individualVisualVariant, animation.frames[startFrame]!));
      this.anims.timeScale = 1;
    } else {
      this.play({ key, startFrame }, true);
      this.anims.timeScale = looping ? this.plan.animationRateMultiplier : 1;
    }
    this.applyFacing();
    this.lastAnimationStartFrame = startFrame;
    this.animationStartCount += 1;
  }
}
