// Optional differential check. Run from the repository root with
// node --import tsx scripts/replay-mncs.js in a clone with the baseline commit.
// The historical modules are read directly from Git, never from a moving branch.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { deepStrictEqual } from 'node:assert';
import { birds, motion } from '../src/core/hunt.ts';
import { birdBehaviors } from '../src/data/bird-behaviors.ts';
import { SeededRandom } from '../src/core/rng.ts';
import { createBirdPlan } from '../src/core/birds/bird-plan.ts';
import { BIRD_STATES } from '../src/core/birds/bird-state.ts';
import { CampaignCoverSystem as Current } from '../src/game/systems/CampaignCoverSystem.ts';
import { campaignPropId } from '../src/data/campaign-habitats.ts';

const baseline = '7a0b0d68871199dd2bf31c0b4bf5d9efe74ba40f';
function original(path) {
  return execFileSync('git', ['show', baseline + ':src/' + path], { encoding: 'utf8' });
}
// These original pure modules have no runtime imports. Isolate them so
// they cannot accidentally use the port's rules as their own reference.
function originalCore(path) {
  const source = original('core/' + path + '.ts');
  const js = ts.transpile(source, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  });
  const exports = {};
  new Function('exports', js)(exports);
  return exports;
}

function section(src, start, end) {
  const a = src.indexOf(start),
    b = src.indexOf(end, a + start.length);
  if (a < 0 || b < 0) throw new Error('Missing replay boundary ' + start + ' or ' + end);
  return src.slice(a, b);
}

// Exercise the actual update methods without a renderer. Keep the same
// contact anchor and placement permissions on both sides of the comparison.
async function load(src, previous) {
  const code = ts.transpile(
    'class Entity {' +
      section(src, '  get isSurfaceBound', '  get landingDirection') +
      section(src, '  updateBehavior(', '  resizeAirborne(') +
      '}',
    { target: ts.ScriptTarget.ES2022 },
  );
  const deps = {
    birds,
    motion,
    assertBirdPlacement: () => ({ contact: 'feet' }),
    contactAnchorFor: () => ({ y: 0.75 }),
    birdPlacementCompatibility: () => ({ compatible: true }),
  };
  for (const f of ['bird-state', 'bird-behavior', 'bird-facing'])
    Object.assign(
      deps,
      previous ? originalCore('birds/' + f) : await import('../src/core/birds/' + f + '.ts'),
    );
  const Entity = new Function(...Object.keys(deps), code + ';return Entity')(
    ...Object.values(deps),
  );
  return (values, args) => {
    const o = Object.assign(new Entity(), values);
    const events = [];
    Object.assign(o, {
      applyFacing() {
        events.push('face');
      },
      setPosition(x, y) {
        this.x = x;
        this.y = y;
        return this;
      },
      setRotation(r) {
        this.rotation = r;
        return this;
      },
      destroy() {
        events.push('destroy');
      },
      advanceTo(s) {
        events.push(s);
        this.state = s;
        this.stateSince = this.nowMs;
      },
      advance(e) {
        this.advanceTo(deps.transitionBirdState(this.state, e, this.plan));
      },
      playState(s) {
        events.push(s);
      },
      setVisible(b) {
        events.push(b);
      },
      setAlpha(a) {
        events.push(a);
      },
    });
    o.updateBehavior(...args);
    return [
      events,
      ...[
        'x',
        'y',
        'vx',
        'vy',
        'heading',
        'rotation',
        'departures',
        'returning',
        'nextDeparture',
        'state',
        'flightSince',
        'landingTarget',
        'placement',
        'pendingDisturbance',
      ].map((k) => o[k]),
    ];
  };
}
const old = await load(original('game/entities/BirdEntity.ts'), true),
  now = await load(readFileSync('src/game/entities/BirdEntity.ts', 'utf8'), false);
let count = 0;
for (const profile of birdBehaviors)
  for (let i = 0; i < 128; i++) {
    const rng = new SeededRandom(i + 7),
      plan = createBirdPlan(profile, rng);
    const x = [0, 30, 910, 1280, -75, 1290, 640, 317][i % 8],
      y = [0, 810, 500, 820, -60, 180, 320, 517][i % 8];
    for (const state of BIRD_STATES) {
      const values = {
        active: true,
        plan,
        course: plan,
        definition: { family: profile.family },
        state,
        stateSince: 0,
        flightSince: 0,
        departures: i % 3,
        returning: !!(i % 2),
        nextDeparture: i % 7 === 0 ? 0 : 1e7,
        heading: plan.direction,
        x,
        y,
        rotation: 0.2,
        campaignEncounter: !!(i % 2),
        displayWidth: 100,
        displayHeight: 80,
        landingTarget:
          i % 3 === 0
            ? undefined
            : { worldX: i % 3 === 1 ? x : 600, worldY: i % 3 === 1 ? y + 20 : 470 },
      };
      const args = [
        [0, 180, 320, 420, 620, 1600, 2200, 3500, 5500, 7150, 65][i % 11],
        [0, 16.67, 250, 33][i % 4],
        1280,
        720,
      ];
      try {
        deepStrictEqual(now(values, args), old(values, args));
      } catch (e) {
        console.log(profile.speciesId, i, state);
        throw e;
      }
      count++;
    }
  }
console.log(count, 'entity frames matched');

// Replay complete campaigns against identical, deterministic scene doubles.
// Record the next draw to catch a changed stream even when two waves look alike.
const { SeededRandom: Before } = originalCore('rng');
const oldTiming = originalCore('campaign/cover-encounter');
const src = original('game/systems/CampaignCoverSystem.ts');
const deps = { ...oldTiming, campaignPropId };
const Old = new Function(
  ...Object.keys(deps),
  ts.transpile(src.slice(src.indexOf('export class')).replace('export class', 'class'), {
    target: ts.ScriptTarget.ES2022,
  }) + ';return CampaignCoverSystem',
)(...Object.values(deps));
function replay(C, R, seed) {
  const rng = new R(seed),
    events = [],
    frames = [],
    birds = [];
  let now = 0,
    crop = false;
  const scene = {
    scale: { width: 1280, height: 720 },
    events: {
      emit(...e) {
        events.push([now, ...e]);
      },
    },
  };
  const map = { map: { locationId: 'copper' }, toWorld: (p) => ({ x: crop ? 0 : p.x, y: 450 }) };
  const sites = {
    covers: ['water', 'scent', 'scent'].map((cue, i) => ({
      id: 's' + i,
      cue,
      label: 'test',
      point: { x: 200 + i * 200, y: 450 },
    })),
  };
  const dog = { seekCampaignCover: (d, t) => !!t && (seed % 3 === 0 || now % 5000 > 2500) };
  const spawn = {
    birds,
    coverSpecies: (site, target) =>
      !target && seed % 4 === 0
        ? []
        : [{ speciesId: target ? 'mallard' : 'crane' }, { speciesId: target ? 'teal' : 'goose' }],
    stageCover(site, id, n) {
      if (now % 7100 < 450 && seed % 2 === 1) return [];
      const group = Array.from({ length: n }, () => ({
        active: true,
        state: 'resting',
        plan: { speciesId: id, surface: 'grass' },
        destroy() {
          this.active = false;
        },
        releaseFromCampaignCover(at) {
          events.push(['release', at]);
          this.at = at;
        },
      }));
      birds.push(...group);
      return group;
    },
  };
  const sys = new C(scene, map, spawn, dog, sites, 5200, 4, rng);
  const dt = [50, 100, 137, 241][seed % 4];
  for (let i = 0; i < 512; i++) {
    now += dt;
    for (const bird of birds) {
      if (bird.at !== undefined) {
        bird.active = now - bird.at < 3300;
        bird.campaignExposed = seed % 7 !== 0 && now - bird.at >= 320;
      }
    }
    crop = i % 113 === 35 || i % 113 === 36;
    if (crop) sys.resize();
    sys.update(now, dt);
    const a = sys.current;
    frames.push([
      sys.nextAt,
      sys.index,
      a?.site.id,
      a?.startedAt,
      a?.signalledAt,
      a?.releasedAt,
      a?.visibleAt,
      sys.disturbance?.intensity,
    ]);
  }
  return [events, frames, rng.next()];
}
let waves = 0;
for (let i = 1; i <= 128; i++) {
  const original = replay(Old, Before, i);
  const port = replay(Current, SeededRandom, i);
  deepStrictEqual(port, original);
  waves += original[1].at(-1)[1];
}
console.log({ waves, frames: 128 * 512 });
