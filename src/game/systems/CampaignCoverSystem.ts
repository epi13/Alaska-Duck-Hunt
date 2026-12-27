import type Phaser from 'phaser';
import {
  shouldOpenCover,
  observeCover,
  coverResponse,
  coverWeight,
  coverPhase,
  sampleGroup,
  FIRST_COVER_AT,
  isCoverOnScreen,
  isLookalikeWave,
  type CoverTiming,
} from '../../core/campaign/cover-encounter';
import { cover } from '../../core/hunt';
import type { SeededRandom } from '../../core/rng';
import {
  campaignPropId,
  type CampaignCover,
  type CampaignHabitat,
} from '../../data/campaign-habitats';
import type { BirdEntity } from '../entities/BirdEntity';
import type { BirdSpawnSystem } from './BirdSpawnSystem';
import type { DogFlushSystem } from './DogFlushSystem';
import type { SceneMapSystem } from './SceneMapSystem';

interface Encounter extends CoverTiming {
  readonly site: CampaignCover;
  readonly birds: readonly BirdEntity[];
  readonly wave: number;
  signalledAt?: number;
  releasedAt?: number;
  visibleAt?: number;
}

/** One active search vignette. Earlier birds can finish crossing the scene, but not stack on the ground. */
export class CampaignCoverSystem {
  private current?: Encounter;
  private lastSite?: string;
  private lastSpecies?: string;
  private nextAt = FIRST_COVER_AT;
  private index = 0;
  private nowMs = 0;
  private phaseKey = '';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: SceneMapSystem,
    private readonly birds: BirdSpawnSystem,
    private readonly dog: DogFlushSystem,
    private readonly habitat: CampaignHabitat,
    private readonly cadenceMs: number,
    private readonly cap: number,
    private readonly rng: SeededRandom,
  ) {}

  get disturbance() {
    const active = this.current;
    if (!active || active.signalledAt === undefined) return undefined;
    const intensity = cover.intensity(this.nowMs - active.signalledAt);
    if (intensity < 0) return undefined;
    return {
      id: campaignPropId(this.map.map.locationId, active.site.id),
      point: active.site.point,
      cue: active.site.cue,
      intensity,
    };
  }

  update(nowMs: number, deltaMs: number) {
    this.nowMs = nowMs;
    const last = this.current;
    if (shouldOpenCover(nowMs, this.nextAt, last)) this.openEncounter(nowMs);
    const active = this.current;
    if (!active) {
      this.dog.seekCampaignCover(deltaMs);
      return;
    }
    if (
      observeCover(
        active,
        active.birds.some((bird) => bird.active && bird.campaignExposed),
      )
    )
      active.visibleAt = nowMs;
    const phase = coverPhase(nowMs, active);
    const close = this.dog.seekCampaignCover(deltaMs, {
      site: active.site,
      phase,
      nowMs,
    });
    const response = coverResponse(phase, nowMs, active, close, active.site.cue);
    if (response === cover.responses.Signal) {
      active.signalledAt = nowMs;
    } else if (response === cover.responses.FlushScent || response === cover.responses.FlushWater) {
      active.releasedAt = nowMs;
      active.birds.forEach((bird, index) =>
        bird.releaseFromCampaignCover(cover.stagger(nowMs, index, this.rng.next())),
      );
      if (response === cover.responses.FlushScent)
        this.scene.events.emit('dog-flush', {
          speciesId: active.birds[0]!.plan.speciesId,
          surface: active.birds[0]!.plan.surface,
          initialState: active.birds[0]!.state,
        });
      this.nextAt = cover.following(active.startedAt, nowMs, this.cadenceMs, this.rng.next());
    }
    const nextPhase = coverPhase(nowMs, active);
    const key = active.wave + ':' + nextPhase;
    if (key !== this.phaseKey) {
      this.phaseKey = key;
      this.scene.events.emit('cover-phase', {
        wave: active.wave,
        phase: nextPhase,
        siteId: active.site.id,
        label: active.site.label,
        cue: active.site.cue,
        count: active.birds.length,
      });
    }
  }

  resize() {
    const active = this.current;
    if (
      !active ||
      !cover.cancel(Number(active.releasedAt !== undefined), Number(this.visible(active.site)))
    )
      return;
    for (const bird of active.birds) bird.destroy();
    this.current = undefined;
    this.nextAt = cover.retry(this.nowMs, cover.retries.Cropped);
  }

  private visible(site: CampaignCover) {
    return isCoverOnScreen(
      this.map.toWorld(site.point),
      this.scene.scale.width,
      this.scene.scale.height,
    );
  }

  private openEncounter(nowMs: number) {
    const remaining = this.cap - this.birds.birds.filter(({ active }) => active).length;
    if (!remaining) return;
    const visible = this.habitat.covers.filter((site) => this.visible(site));
    const pool = (targets: boolean) =>
      visible.flatMap((site) =>
        this.birds.coverSpecies(site, targets).map(({ speciesId }) => ({ site, speciesId })),
      );
    let selected = pool(!isLookalikeWave(this.index));
    if (!selected.length) selected = pool(true);
    if (!selected.length) {
      this.nextAt = cover.retry(nowMs, cover.retries.NoSite);
      return;
    }

    // Favor another cover pocket and another species, without repeating a predictable circuit.
    const choice = this.rng.weighted(
      selected.map((entry) => ({
        value: entry,
        weight: coverWeight(entry.site.id === this.lastSite, entry.speciesId === this.lastSpecies),
      })),
    );
    const size = sampleGroup(this.index, this.rng.next(), remaining);
    const staged = this.birds.stageCover(choice.site, choice.speciesId, size, nowMs, this.rng);
    if (!staged.length) {
      this.nextAt = cover.retry(nowMs, cover.retries.EmptyGroup);
      return;
    }
    this.index++;
    this.lastSite = choice.site.id;
    this.lastSpecies = choice.speciesId;
    this.current = { site: choice.site, birds: staged, startedAt: nowMs, wave: this.index };
  }
}
