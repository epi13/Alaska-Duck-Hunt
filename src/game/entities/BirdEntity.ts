import Phaser from 'phaser';
import {
  awayFromDisturbance, cruiseMotion, departureDirection, disturbanceDelay, flockAlarmDelay,
  isTargetableState, launches, launchVector,
} from '../../core/birds/bird-behavior';
import { animationStartFrame, isLoopingBirdAnimation, shouldStartAnimation } from '../../core/birds/bird-animation';
import { compensatedBirdOrigin, motionPose, shouldFlipSprite, type FacingDirection } from '../../core/birds/bird-facing';
import type { BirdPlan } from '../../core/birds/bird-plan';
import { birdTone, createBirdRhythm, type BirdRhythm } from '../../core/birds/bird-rhythm';
import { assertBirdPlacement, birdPlacementCompatibility, type SpriteContactType } from '../../core/birds/bird-placement';
import { poseFacing, type BirdClip } from '../../data/bird-clips';
import { AIRBORNE_STATES, canFlush, transitionBirdState, type BirdEvent, type BirdState } from '../../core/birds/bird-state';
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
  private pendingDisturbance?: { at: number; away?: FacingDirection };
  private departureBias?: FacingDirection;
  private readonly rhythm: BirdRhythm;
  private nextAirCueAt = 0;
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
  private logicalOrigin: readonly [number, number] = [.5, .5];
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
    this.rhythm = createBirdRhythm(plan);
    this.heading = AIRBORNE_STATES.has(plan.initialState) ? plan.direction : plan.idleDirection;
    this.flightSince = nowMs;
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
    this.setTint(birdTone(this.rhythm.colorValue));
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

  releaseFromCampaignCover(nowMs: number, cueX?: number) {
    if (this.coverReleaseAt === undefined) return;
    this.coverReleaseAt = nowMs;
    if (cueX !== undefined) this.pendingDisturbance = { at: nowMs, away: awayFromDisturbance(this.x, cueX) };
  }

  get campaignExposed() {
    return this.campaignEncounter && this.visible && !this.campaignScreened &&
      (this.state !== 'takeoff' || this.nowMs - this.stateSince >= 220);
  }

  applyCampaignFlightCover(covered: boolean) {
    if (!this.campaignEncounter || this.isSurfaceBound) return;
    this.campaignScreened = covered;
    const depth = this.definition.visuals[this.state]?.depth ?? 50;
    // Once clear, fly ahead of mid-depth cover but still behind the foremost scenery.
    this.setDepth(covered ? depth : Math.max(depth, 67));
  }

  get targetable() {
    if (this.campaignEncounter && !this.campaignExposed) return false;
    const visual = this.definition.visuals[this.state];
    return this.definition.targetableStates.includes(this.state) && isTargetableState(this.state, Math.max(visual?.occlusion ?? 0, this.environmentalOcclusion));
  }

  get hitbox() {
    return this.definition.visuals[this.state]?.hitbox ?? ([60, 45] as const);
  }

  get sceneRegionId() { return this.placement.regionId; }
  get sceneDepth() { return this.placement.depth; }
  get normalizedAnchor() { return { x: this.placement.normalizedX, y: this.placement.normalizedY }; }
  get authoredSceneScale() { return this.placement.authoredScale; }
  get mappedDisplayDepth() { return this.placement.displayDepth; }
  get isSurfaceBound() { return !AIRBORNE_STATES.has(this.state) && this.state !== 'escaped'; }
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
    const { x: ox, y: oy } = this.artOffset();
    const placedX = anchor.x + ox / this.definition.frameSize;
    const placedY = anchor.y + oy / this.definition.frameSize;
    const renderedX = this.flipX ? 1 - placedX : placedX;
    return {
      x: this.x + (renderedX - this.originX) * this.displayWidth,
      y: this.y + (placedY - this.originY) * this.displayHeight,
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
    const dx = (x - centerX) / radiusX;
    const dy = (y - centerY) / radiusY;
    return dx * dx + dy * dy <= 1;
  }

  get hitCenter() {
    return {
      x: this.x + (.5 - this.logicalOrigin[0]) * this.displayWidth,
      y: this.y + (.5 - this.logicalOrigin[1]) * this.displayHeight,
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
      individualRhythm: {
        poweredMs: this.rhythm.poweredMs,
        glideMs: this.rhythm.glideMs,
        wingRate: this.rhythm.wingRate,
        colorValue: this.rhythm.colorValue,
      },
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
    if (this.campaignEncounter || this.pendingDisturbance !== undefined || !canFlush(this.state)) return false;
    const delay = disturbanceDelay(this.plan, { dogX, dogY, birdX: this.x, birdY: this.y, nowMs });
    if (delay === undefined) return false;
    this.pendingDisturbance = { at: nowMs + delay, away: awayFromDisturbance(this.x, dogX) };
    return true;
  }

  hearFlockAlarm(source: BirdEntity, nowMs: number) {
    if (this.campaignEncounter || this === source || this.plan.flockId !== source.plan.flockId || !canFlush(this.state)) return;
    const delay = flockAlarmDelay(this.plan, Math.hypot(source.x - this.x, source.y - this.y));
    if (delay === undefined) return;
    const at = nowMs + delay;
    if (at < (this.pendingDisturbance?.at ?? Infinity)) {
      this.pendingDisturbance = { at, away: source.pendingDisturbance?.away };
    }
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
    if (canFlush(this.state) && nowMs >= Math.min(this.pendingDisturbance?.at ?? Infinity, this.nextDeparture)) {
      this.departureBias = this.pendingDisturbance && this.pendingDisturbance.at <= this.nextDeparture
        ? this.pendingDisturbance.away : undefined;
      this.pendingDisturbance = undefined;
      this.advance('disturbed');
    } else if (this.state === 'revealing' && elapsed >= this.plan.revealDurationMs) this.advance('reveal-complete');
    else if (this.state === 'hit' && elapsed >= 180) this.advanceTo('falling');
    else if ((this.state === 'standingBonus' || this.state === 'alert') && elapsed >= this.plan.alertDurationMs) {
      const opposite = this.course.direction === 1 ? -1 : 1;
      const preferred = this.returning ? opposite : this.departureBias ?? this.plan.direction;
      const direction = departureDirection(this.x, width, this.plan.speed, preferred);
      this.departureBias = undefined;
      this.course = { ...this.plan, direction, flightProfile: this.returning ? 'circlingReturn' : this.plan.flightProfile };
      this.heading = direction;
      this.advance('alert-complete');
    } else if (this.state === 'preTakeoff' && elapsed >= launch.windup) this.advance('anticipation-complete');
    else if (this.state === 'takeoff' && elapsed >= launch.duration) {
      this.flightSince = nowMs;
      this.nextAirCueAt = nowMs;
      this.departures += 1;
      if (this.returning) this.advanceTo('returning');
      else this.advance('takeoff-complete');
    } else if (this.state === 'landing' && elapsed >= 620) {
      this.returning = this.departures === 1 && this.plan.willReturn;
      this.nextDeparture = nowMs + (this.returning ? 1_600 : 6_000) + this.plan.reactionDelayMs;
      this.advance('settle');
      this.landingTarget = undefined;
    } else if (this.pendingDisturbance === undefined && canFlush(this.state)) {
      this.updateIdle(elapsed);
    }

    if (this.state === 'descending' && this.landingTarget) {
      const target = this.landingTarget;
      const dx = target.worldX - this.x;
      const contact = assertBirdPlacement(this.plan.speciesId, this.definition.family, 'settled',
        this.plan.surface, this.plan.surface === 'lowBranch' ? target.regionId : undefined).contact;
      const contactY = contactAnchorFor(this.definition, 'landing', contact).y;
      const dy = target.worldY - (contactY - 0.5) * this.displayHeight - this.y;
      const distance = Math.hypot(dx, dy);
      const speed = Math.min(Math.max(90, this.plan.speed * 0.76), 62 + distance * 1.5);
      if (distance <= Math.max(1, speed * dt)) {
        this.placement = target;
        this.setPosition(target.worldX, target.worldY).setRotation(0);
        this.advance('land');
      } else {
        this.move(dx * speed / distance, dy * speed / distance, dt);
      }
    } else if (['flying', 'banking', 'climbing', 'returning'].includes(this.state)) {
      const flightElapsed = nowMs - this.flightSince;
      const vector = cruiseMotion(this.course, flightElapsed, this.y, height, this.rhythm);
      this.move(vector.x, vector.y, dt);
      const approachingEdge = vector.x > 0 ? this.x > width * 0.88 : this.x < width * 0.12;
      const shouldLand = this.plan.willLand && (this.departures === 1 || this.returning);
      if (shouldLand && (approachingEdge || flightElapsed >= this.plan.flightDurationMs)) {
        this.advance('descend');
      } else if (!this.reducedMotion && flightElapsed > 320 && nowMs >= this.nextAirCueAt) {
        const clip = vector.banking ? 'banking' : vector.gliding ? 'glide'
          : this.state === 'returning' ? 'returning' : 'flying';
        if (clip !== this.clip) {
          this.playState(clip);
          this.nextAirCueAt = nowMs + this.rhythm.minimumCueMs;
        }
      }
    } else if (this.state === 'takeoff') {
      const launchVelocity = launchVector(this.course, nowMs - this.stateSince, this.rhythm);
      this.move(launchVelocity.x, launchVelocity.y, dt);
    } else if (this.state === 'falling') {
      this.y += 230 * dt;
      if (this.y > height + 90) this.advance('fall-complete');
    } else if (this.state === 'walking' || this.state === 'swimming') {
      const speed = (this.state === 'walking' ? 12 : 8) / this.rhythm.idlePace;
      if (this.x < 30) this.heading = 1;
      if (this.x > width - 30) this.heading = -1;
      this.move(this.heading * speed, 0, dt);
    }

    if (this.campaignEncounter) {
      // Stay concealed through the ground reaction. Blend into view as the bird rises
      // above the solid cover, instead of exposing an immobile pre-takeoff silhouette.
      this.setVisible(!this.isSurfaceBound);
      this.setAlpha(this.state === 'takeoff' ? Math.min(1, Math.max(.16, (nowMs - this.stateSince) / 190)) : 1);
    }

    // Only retire departing birds once their whole silhouette has cleared the sky.
    const margin = this.displayWidth / 2;
    if (this.state === 'escaped' || (!this.isSurfaceBound && this.state !== 'descending'
      && (this.x < -margin || this.x > width + margin || this.y < -margin))) this.destroy();
  }

  private updateIdle(elapsed: number) {
    if (!['resting', 'foraging', 'walking', 'swimming', 'diving'].includes(this.state)) return;
    const dwell = (this.state === 'diving' ? 1_650 : 2_000 + (this.plan.idleDelay ?? 0) * 7) * this.rhythm.idlePace;
    if (elapsed < dwell) return;
    const water = this.plan.surface === 'openWater' || this.plan.surface === 'shallowWater';
    const dive = ['diver', 'seaDuck'].includes(this.definition.family);
    const proposed = water
      ? this.state === 'swimming' ? dive ? 'diving' : 'resting' : 'swimming'
      : transitionBirdState(this.state, 'idle-shift', this.plan);
    if (birdPlacementCompatibility(this.plan.speciesId, this.definition.family, proposed, this.plan.surface).compatible) {
      this.advanceTo(proposed);
    }
  }

  private move(vx: number, vy: number, dt: number) {
    this.vx = vx;
    this.vy = vy;
    this.x += vx * dt;
    this.y += vy * dt;
    const { direction, pitch } = motionPose(this.heading, this.rotation, vx, vy, this.plan.maximumTurnRate, dt);
    this.heading = direction;
    this.rotation = this.reducedMotion ? 0 : pitch;
    this.applyFacing();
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
    this.logicalOrigin = origin;
    this.setScale(visual.scale * this.plan.scaleMultiplier * this.placement.scale)
      .setDepth(anchored ? (this.environmentalDepth ?? this.placement.displayDepth) : visual.depth);
    this.applyFrameOrigin();
  }

  private artOffset() {
    const data = this.frame.customData as { artOffset?: { x: number; y: number } };
    return data.artOffset ?? { x: 0, y: 0 };
  }

  private applyFrameOrigin() {
    const [x, y] = compensatedBirdOrigin(this.logicalOrigin, this.artOffset(), this.definition.frameSize, this.flipX);
    if (x !== this.originX || y !== this.originY) this.setOrigin(x, y);
  }

  private applyFacing() {
    const pose = String(this.frame.name).split('/')[2]!;
    const facing = poseFacing(this.plan.speciesId, this.resolvedBiologicalVariant, pose, this.definition.authoredFacing);
    this.setFlipX(shouldFlipSprite(facing, this.heading));
    this.applyFrameOrigin();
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
      const airborne = !this.isSurfaceBound && this.state !== 'landing';
      const takeoffRate = animation.frames.length * 1_000
        / (animation.frameRate * launches[this.plan.takeoffStyle].duration);
      this.anims.timeScale = clip === 'takeoff' ? takeoffRate
        : looping ? this.plan.animationRateMultiplier * (airborne ? this.rhythm.wingRate : 1)
          : 1;
    }
    this.applyFacing();
    this.lastAnimationStartFrame = startFrame;
    this.animationStartCount += 1;
  }
}
