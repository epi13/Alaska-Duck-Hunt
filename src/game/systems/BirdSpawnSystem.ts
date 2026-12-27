import { birds as birdRules } from '../../core/hunt';
import type Phaser from 'phaser';
import { createFlockPlans, type BirdSurface } from '../../core/birds/bird-plan';
import { assertBirdPlacement } from '../../core/birds/bird-placement';
import type { BirdState } from '../../core/birds/bird-state';
import type { CampaignCover } from '../../data/campaign-habitats';
import type { SeededRandom } from '../../core/rng';
import { birdBehaviors, type BirdBehaviorProfile } from '../../data/bird-behaviors';
import { profilesForLocation } from '../../data/bird-habitats';
import { birdSpriteBySpecies } from '../../data/bird-sprites';
import { BirdEntity, type BirdScenePlacement } from '../entities/BirdEntity';
import type { SceneMapSystem, WorldScenePoint } from './SceneMapSystem';
import type { ScenePropSystem } from './ScenePropSystem';

export interface BirdSpawnOptions {
  readonly cap: number;
  readonly cadenceMs: number;
  readonly speedMultiplier: number;
  readonly species: readonly {
    readonly speciesId: string;
    readonly weight: number;
    readonly role: 'target' | 'non-target' | 'protected';
  }[];
  readonly escalating: boolean;
  readonly guided?: boolean;
}

export class BirdSpawnSystem {
  readonly birds: BirdEntity[] = [];
  private profiles: BirdBehaviorProfile[];
  private lastSpawn = -10_000;
  private nowMs = 0;
  private viewport: { width: number; height: number };
  private nextCallAt = 4_800;
  private readonly callRng: SeededRandom;
  private spawnCount = 0;
  private lastCount = 0;
  private hadTarget = false;
  constructor(
    private scene: Phaser.Scene,
    private rng: SeededRandom,
    locationId: string,
    private sceneMap: SceneMapSystem,
    private sceneProps: ScenePropSystem,
    private options: BirdSpawnOptions,
  ) {
    this.viewport = { width: scene.scale.width, height: scene.scale.height };
    const allowed = new Set(options.species.map(({ speciesId }) => speciesId));
    if (import.meta.env.DEV) {
      const debugSpecies = new URLSearchParams(globalThis.location?.search ?? '').get(
        'debugBirdSpecies',
      );
      if (debugSpecies) allowed.add(debugSpecies);
    }
    this.profiles = profilesForLocation(locationId, birdBehaviors)
      .filter(({ speciesId }) => allowed.has(speciesId))
      .map((profile) => ({
        ...profile,
        speed: [
          profile.speed[0] * options.speedMultiplier,
          profile.speed[1] * options.speedMultiplier,
        ] as const,
      }));
    this.callRng = rng.fork(`audio-calls-${locationId}`);
    if (import.meta.env.DEV) this.applyDebugSpawnOverride();
  }

  seedInitialFlocks() {
    if (this.options.guided) return;
    this.spawnFlock();
    this.spawnFlock();
  }

  update(nowMs: number, deltaMs: number) {
    this.nowMs = nowMs;
    const escalation = birdRules.escalation(nowMs, Number(this.options.escalating));
    if (birdRules.spawn(nowMs, this.lastSpawn, this.options.cadenceMs, escalation,
      Number(this.options.guided), this.birds.filter((bird) => bird.active).length, this.options.cap))
      this.spawnFlock(escalation);
    for (const bird of this.birds) {
      bird.updateBehavior(nowMs, deltaMs, this.scene.scale.width, this.scene.scale.height);
      if (!bird.active) continue;
      if (bird.needsLandingAnchor) {
        const current = this.sceneMap.fromWorld({
          x: Math.max(32, Math.min(this.scene.scale.width - 32, bird.x + bird.landingDirection * 110)),
          y: bird.y,
        });
        const query = { speciesId: bird.plan.speciesId, birdFamily: bird.definition.family };
        const landing =
          this.sceneMap.projectNear(bird.plan.surface, current, query, Number.POSITIVE_INFINITY) ??
          this.sceneMap.sample(bird.plan.surface, this.rng, query);
        if (landing) bird.setLandingTarget(this.toBirdPlacement(landing));
        else bird.abortLanding();
      }
      if (bird.isSurfaceBound) {
        const normalized = this.sceneMap.fromWorld({ x: bird.x, y: bird.y });
        const projected = this.sceneMap.project(normalized, bird.sceneRegionId);
        if (projected) {
          const world = this.sceneMap.toWorld(projected);
          bird.reanchor(world.x, world.y, projected.x, projected.y);
        }
        const cover = this.sceneProps.resolveActor(
          bird.normalizedAnchor,
          bird.mappedDisplayDepth,
          'bird',
        );
        bird.applyEnvironmentalCover(cover.occlusion, cover.depth);
        if (import.meta.env.DEV) bird.assertContactAt(bird.x, bird.y);
        const contact = bird.renderedContactPoint();
        this.scene.events.emit('bird-surface-contact', {
          speciesId: bird.plan.speciesId,
          state: bird.state,
          surface: bird.plan.surface,
          contactType: bird.contactType,
          sceneRegionId: bird.sceneRegionId,
          sceneDepth: bird.sceneDepth,
          worldX: bird.x,
          worldY: bird.y,
          renderedContactX: contact?.x,
          renderedContactY: contact?.y,
          contactError: contact ? Math.hypot(contact.x - bird.x, contact.y - bird.y) : undefined,
        });
        this.scene.events.emit('bird-prop-depth', {
          speciesId: bird.plan.speciesId,
          propId: cover.propId,
          depth: cover.depth,
          occlusion: cover.occlusion,
          relation: cover.relation,
        });
      } else {
        bird.applyEnvironmentalCover(0);
        if (this.options.guided) {
          const center = bird.hitCenter;
          const point = this.sceneMap.fromWorld(center);
          const cover = this.sceneProps.resolveActor(point, bird.depth, 'bird');
          const outside = center.x < 5 || center.x > this.viewport.width - 5 ||
            center.y < 0 || center.y > this.viewport.height - 10;
          bird.applyCampaignFlightCover(outside || cover.occlusion >= .7);
        }
      }
    }
    for (let index = this.birds.length - 1; index >= 0; index -= 1)
      if (!this.birds[index]!.active) this.birds.splice(index, 1);
    if (this.lastCount !== this.birds.length) {
      this.lastCount = this.birds.length;
      this.scene.events.emit('bird-count', this.lastCount);
    }
    if (nowMs >= this.nextCallAt) {
      const candidates = this.birds.filter(
        (bird) => bird.active && bird.visible && !['hit', 'falling', 'escaped'].includes(bird.state),
      );
      const bird = candidates.length ? this.callRng.pick(candidates) : undefined;
      if (bird) {
        this.scene.events.emit('bird-call', {
          speciesId: bird.plan.speciesId,
          family: bird.definition.family,
          worldX: bird.x,
          mapDepth: bird.sceneDepth,
          occlusion: bird.isSurfaceBound ? 0.12 : 0,
          rear: false,
        });
      }
      this.nextCallAt = nowMs + this.callRng.int(6_500, 13_500);
    }
    if (import.meta.env.DEV) {
      this.scene.events.emit(
        'bird-individual-plans',
        this.birds.map(({ plan }) => ({
          speciesId: plan.speciesId,
          biologicalVariant: plan.biologicalVariant,
          individualVisualSeed: plan.individualVisualSeed,
          individualVisualVariant: plan.individualVisualVariant,
          scaleMultiplier: plan.scaleMultiplier,
          animationPhase: plan.animationPhase,
          animationRateMultiplier: plan.animationRateMultiplier,
          idleDelay: plan.idleDelay,
          preferredIdleAnimation: plan.preferredIdleAnimation,
          posePreference: plan.posePreference,
          speedOffset: plan.speedOffset,
          reactionOffsetMs: plan.reactionOffsetMs,
          formationOffsetX: plan.formationOffsetX,
          formationOffsetY: plan.formationOffsetY,
        })),
      );
      this.scene.events.emit(
        'bird-animation-telemetry',
        this.birds.map((bird) => bird.animationTelemetry),
      );
    }
    const target = this.birds.find((bird) => bird.active && bird.targetable);
    if (!target && this.hadTarget && this.options.guided) this.scene.events.emit('bird-target-cleared');
    this.hadTarget = Boolean(target);
    if (target)
      this.scene.events.emit('bird-target', {
        speciesId: target.plan.speciesId,
        state: target.state,
        ...target.hitCenter,
        protected: target.protectedBird,
      });
  }

  hitAt(x: number, y: number, assistRadius = 0): BirdEntity | undefined {
    return [...this.birds]
      .sort((a, b) => b.depth - a.depth)
      .find((bird) => {
        if (!bird.active || !bird.targetable) return false;
        if (bird.containsHitPoint(x, y)) return true;
        if (assistRadius <= 0) return false;
        const center = bird.hitCenter;
        return Math.hypot(center.x - x, center.y - y) <= assistRadius;
      });
  }

  coverSpecies(site: CampaignCover, targets: boolean) {
    const region = this.sceneMap.map.regions.find(({ id }) => id === site.regionId);
    if (!region) return [];
    return this.profiles.filter((profile) =>
      profile.surfaces.includes(region.surface) &&
      this.options.species.some(({ speciesId, role }) =>
        profile.speciesId === speciesId && (role === 'target') === targets) &&
      this.sceneMap.regions(region.surface, {
        regionId: region.id, speciesId: profile.speciesId, birdFamily: profile.family,
      }).length > 0,
    );
  }

  stageCover(site: CampaignCover, speciesId: string, count: number, nowMs: number, rng: SeededRandom) {
    this.nowMs = nowMs;
    const region = this.sceneMap.map.regions.find(({ id }) => id === site.regionId);
    const profile = this.profiles.find((entry) => entry.speciesId === speciesId);
    const definition = birdSpriteBySpecies.get(speciesId);
    if (!region || !profile || !definition || count <= 0) return [];
    const water = ['openWater', 'shallowWater'].includes(region.surface);
    const hiddenState = water ? 'swimming' :
      site.cue === 'scent' && assertCompatible(profile, 'concealed', region.surface) ? 'concealed' : 'resting';
    const speedScale = Math.max(.69, Math.min(1, this.scene.scale.width / 960));
    const plans = createFlockPlans({
      ...profile,
      surfaces: [region.surface],
      initialStates: [hiddenState],
      flockSize: [count, count],
      speed: [profile.speed[0] * speedScale, profile.speed[1] * speedScale],
      revealBeforeFlush: false,
      landingProbability: 0,
      returnProbability: 0,
    }, rng, count);
    const query = { regionId: site.regionId, speciesId, birdFamily: profile.family };
    const placed = plans.map((plan, index) => {
      const point = index === 0 ? site.point : {
        x: site.point.x + (plan.direction > 0 ? -.034 : .034),
        y: site.point.y - .018,
      };
      return this.sceneMap.projectNear(region.surface, point, query, .055);
    });
    if (!placed[0]) return [];
    if (placed[1] && Math.hypot(placed[0].worldX - placed[1].worldX, placed[0].worldY - placed[1].worldY) < 17)
      placed[1] = undefined;
    return this.instantiateFlock(plans, placed, definition, true);
  }

  private spawnFlock(escalation = 1) {
    const remaining = this.options.cap - this.birds.length;
    if (!this.profiles.length || remaining <= 0) return;
    const baseProfile = this.rng.weighted(
      this.profiles.map((profile) => ({
        value: profile,
        weight:
          this.options.species.find(({ speciesId }) => speciesId === profile.speciesId)?.weight ??
          1,
      })),
    );
    const profile =
      escalation === 1
        ? baseProfile
        : {
            ...baseProfile,
            speed: [baseProfile.speed[0] * escalation, baseProfile.speed[1] * escalation] as const,
          };
    const definition = birdSpriteBySpecies.get(profile.speciesId);
    if (!definition) throw new Error(`No bird atlas manifest entry for ${profile.speciesId}.`);
    const plans = createFlockPlans(profile, this.rng, remaining);
    const leaderPlan = plans[0];
    if (!leaderPlan) return;
    const query = { speciesId: leaderPlan.speciesId, birdFamily: definition.family };
    const placements = this.resolveFlockPlacements(plans, query);
    if (!placements[0]) {
      if (import.meta.env.DEV)
        throw new Error(
          `${leaderPlan.speciesId}/${leaderPlan.initialState} has no visible mapped ${leaderPlan.surface} region.`,
        );
      return;
    }
    this.instantiateFlock(plans, placements, definition, false, escalation);
  }

  private instantiateFlock(
    plans: ReturnType<typeof createFlockPlans>,
    placements: Array<WorldScenePoint | undefined>,
    definition: NonNullable<ReturnType<typeof birdSpriteBySpecies.get>>,
    guided: boolean,
    escalation = 1,
  ): BirdEntity[] {
    const spawned: BirdEntity[] = [];
    for (const [index, plan] of plans.entries()) {
      const placement = placements[index];
      if (!placement) continue;
      const compatibility = assertBirdPlacement(
        plan.speciesId,
        definition.family,
        plan.initialState,
        plan.surface,
        plan.surface === 'lowBranch' ? placement.regionId : undefined,
      );
      const bird = new BirdEntity(
        this.scene,
        plan,
        definition,
        placement.worldX,
        placement.worldY,
        plan.speciesId === 'spectacled',
        {
          regionId: placement.regionId,
          normalizedX: placement.point.x,
          normalizedY: placement.point.y,
          scale: placement.worldScale,
          authoredScale: placement.scale,
          displayDepth: placement.displayDepth,
          depth: placement.depth,
          occluded: guided || placement.occluded,
        },
        this.nowMs,
      );
      if (guided) bird.holdInCampaignCover();
      const cover = this.sceneProps.resolveActor(placement.point, placement.displayDepth, 'bird');
      bird.applyEnvironmentalCover(cover.occlusion, cover.depth);
      if (import.meta.env.DEV) bird.assertContactAt(placement.worldX, placement.worldY);
      this.birds.push(bird);
      spawned.push(bird);
      this.scene.events.emit('bird-spawned', {
        speciesId: plan.speciesId,
        illustrated: true,
        lane: guided ? 'cover' : 'habitat',
        initialState: plan.initialState,
        surface: plan.surface,
        contactType: compatibility.contact,
        spawnZone: placement.regionId,
        sceneRegionId: placement.regionId,
        sceneDepth: placement.depth,
        worldX: placement.worldX,
        worldY: placement.worldY,
        biologicalVariant: plan.biologicalVariant,
        individualVisualSeed: plan.individualVisualSeed,
        individualVisualVariant: plan.individualVisualVariant,
        scaleMultiplier: plan.scaleMultiplier,
        animationPhase: plan.animationPhase,
        animationRateMultiplier: plan.animationRateMultiplier,
        posePreference: plan.posePreference,
        speedOffset: plan.speedOffset,
        reactionOffsetMs: plan.reactionOffsetMs,
        formationOffsetX: plan.formationOffsetX,
        formationOffsetY: plan.formationOffsetY,
        occluded: placement.occluded,
        fallback: false,
      });
    }
    this.lastSpawn = this.nowMs;
    this.spawnCount += 1;
    this.scene.events.emit('spawn-pressure', {
      wave: this.spawnCount,
      speedMultiplier: this.options.speedMultiplier * escalation,
      cadenceMs: this.options.cadenceMs / escalation,
    });
    return spawned;
  }

  resize() {
    const { width, height } = this.scene.scale;
    for (const bird of this.birds) {
      if (!bird.active) continue;
      bird.resizeAirborne(width / this.viewport.width, height / this.viewport.height,
        this.sceneMap.worldObjectScale(bird.authoredSceneScale));
      const pending = bird.pendingLandingAnchor;
      if (!pending && !bird.isSurfaceBound) continue;
      const anchor = pending ?? bird.normalizedAnchor;
      const world = this.sceneMap.toWorld(anchor);
      const margin = Math.min(36, width / 6);
      if (world.x < margin || world.x > width - margin || world.y < 0 || world.y > height) {
        const projected = this.sceneMap.projectNear(bird.plan.surface, this.sceneMap.fromWorld({
          x: Math.max(margin, Math.min(width - margin, world.x)), y: world.y,
        }), { speciesId: bird.plan.speciesId, birdFamily: bird.definition.family }, Infinity);
        if (projected) {
          bird.relocateAnchor(this.toBirdPlacement(projected));
          continue;
        }
      }
      const scale = this.sceneMap.worldObjectScale(pending?.authoredScale ?? bird.authoredSceneScale);
      if (pending) bird.relayoutLandingTarget(world.x, world.y, scale);
      else bird.reanchor(world.x, world.y, anchor.x, anchor.y, scale);
    }
    this.viewport = { width, height };
  }

  private toBirdPlacement(
    placement: WorldScenePoint,
  ): BirdScenePlacement & { readonly worldX: number; readonly worldY: number } {
    return {
      regionId: placement.regionId,
      normalizedX: placement.point.x,
      normalizedY: placement.point.y,
      scale: placement.worldScale,
      authoredScale: placement.scale,
      displayDepth: placement.displayDepth,
      depth: placement.depth,
      occluded: placement.occluded,
      worldX: placement.worldX,
      worldY: placement.worldY,
    };
  }

  private resolveFlockPlacements(
    plans: ReturnType<typeof createFlockPlans>,
    query: { speciesId: string; birdFamily: BirdBehaviorProfile['family'] },
  ): Array<WorldScenePoint | undefined> {
    const leaderPlan = plans[0];
    if (!leaderPlan) return [];
    const { width, height } = this.scene.scale;
    const gap = Math.min(width * 0.17, this.sceneMap.worldObjectScale(
      query.birdFamily === 'crane' ? 110 : query.birdFamily === 'goose' ? 82 : 66,
    ));
    const occupied = this.birds.filter(bird => bird.isSurfaceBound).map(({ x, y }) => ({ x, y }));
    const clearance = ({ worldX: x, worldY: y }: WorldScenePoint) => Math.min(
      x * 2, (width - x) * 2, (height - y) * 2,
      ...occupied.map(point => Math.hypot(x - point.x, (y - point.y) * 1.65)),
    );

    let leader: WorldScenePoint | undefined;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const candidate = this.sceneMap.sample(leaderPlan.surface, this.rng, query);
      if (!candidate) continue;
      if (!leader || clearance(candidate) > clearance(leader)) leader = candidate;
      if (clearance(leader) >= gap * 1.5) break;
    }
    if (!leader) return [];
    const placed: WorldScenePoint[] = [leader];
    occupied.push({ x: leader.worldX, y: leader.worldY });

    for (const [index, plan] of plans.entries()) {
      if (index === 0) continue;
      const side = Math.sign(plan.formationOffsetX) || 1;
      const rank = Math.ceil(index / 2);
      const dx = Math.max(gap * rank, this.sceneMap.worldObjectScale(Math.abs(plan.formationOffsetX) * 1280));
      const dy = this.sceneMap.worldObjectScale(plan.formationOffsetY * 720);
      let best: WorldScenePoint | undefined;
      // Try the intended slot first, then the other flank and staggered rows.
      // A narrow shore can project several nominal slots onto the same point.
      for (const row of [0, 0.65, -0.65, 1.25, -1.25]) {
        for (const sign of [side, -side]) {
          const target = this.sceneMap.fromWorld({
            x: Math.max(gap / 2, Math.min(width - gap / 2, leader.worldX + sign * dx)),
            y: leader.worldY + dy + row * gap,
          });
          const candidate = this.sceneMap.projectNear(plan.surface, target, query, 0.16);
          if (candidate && (!best || clearance(candidate) > clearance(best))) best = candidate;
          if (best && clearance(best) >= gap * 0.92) break;
        }
        if (best && clearance(best) >= gap * 0.92) break;
      }
      if (!best || clearance(best) < gap * 0.42) break;
      placed.push(best);
      occupied.push({ x: best.worldX, y: best.worldY });
    }
    return placed;
  }

  private applyDebugSpawnOverride() {
    const params = new URLSearchParams(globalThis.location?.search ?? '');
    const speciesId = params.get('debugBirdSpecies');
    const surface = params.get('debugBirdSurface') as BirdSurface | null;
    const state = params.get('debugBirdState') as BirdState | null;
    const requestedFlockSize = Number(params.get('debugFlockSize') ?? 1);
    const debugFlockSize = Math.max(
      1,
      Math.min(8, Number.isFinite(requestedFlockSize) ? Math.round(requestedFlockSize) : 1),
    );
    if (!speciesId && !surface && !state && !params.has('debugFlockSize')) return;
    this.profiles = this.profiles
      .filter((profile) => !speciesId || profile.speciesId === speciesId)
      .map((profile) => ({
        ...profile,
        surfaces: surface ? [surface] : profile.surfaces,
        initialStates: state ? [state] : profile.initialStates,
        flockSize: [debugFlockSize, debugFlockSize] as const,
      }))
      .filter((profile) =>
        profile.surfaces.some((candidateSurface) =>
          profile.initialStates.some((candidateState) =>
            assertCompatible(profile, candidateState, candidateSurface),
          ),
        ),
      );
  }
}

function assertCompatible(profile: BirdBehaviorProfile, state: BirdState, surface: BirdSurface) {
  try {
    assertBirdPlacement(
      profile.speciesId,
      profile.family,
      state,
      surface,
      surface === 'lowBranch' ? 'debug-perch' : undefined,
    );
    return true;
  } catch {
    return false;
  }
}
