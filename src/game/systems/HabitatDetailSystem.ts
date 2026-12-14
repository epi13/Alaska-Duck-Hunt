import type Phaser from 'phaser';
import type { Weather } from '../../core/round-generator';
import type { SeededRandom } from '../../core/rng';
import type { BirdEntity } from '../entities/BirdEntity';

/** Two shared draw lists, not a particle emitter or texture per animal. */
export class HabitatDetailSystem {
  private readonly surface: Phaser.GameObjects.Graphics;
  private readonly sky: Phaser.GameObjects.Graphics;
  private readonly specks: ReadonlyArray<{ x: number; y: number; depth: number }>;

  constructor(
    scene: Phaser.Scene,
    private readonly weather: Weather,
    private readonly reducedMotion: boolean,
    rng: SeededRandom,
  ) {
    this.surface = scene.add.graphics().setDepth(5);
    this.sky = scene.add.graphics().setDepth(81);
    const count = weather === 'rain' ? 72 : weather === 'snow' ? 58 : weather === 'wind' ? 14 : 0;
    this.specks = Array.from({ length: count }, () => ({
      x: rng.next(), y: rng.next(), depth: 0.45 + rng.next() * 0.55,
    }));
  }

  update(nowMs: number, width: number, height: number, birds: readonly BirdEntity[]) {
    const time = this.reducedMotion ? 0 : nowMs / 1_000;
    const surface = this.surface.clear();
    for (const bird of birds) {
      if ((!bird.isSurfaceBound && bird.state !== 'landing') || bird.state === 'concealed') continue;
      const { x, y, displayWidth, plan } = bird;
      if (plan.surface === 'lowBranch') continue;
      const wet = plan.surface === 'openWater' || plan.surface === 'shallowWater';
      const radius = displayWidth * (wet ? 0.32 : 0.21);
      surface.fillStyle(0x142933, wet ? 0.18 : 0.25).fillEllipse(x, y + 1, radius * 2, radius * 0.32, 20);
      if (!wet) continue;
      const wave = (time * 0.68 + plan.animationPhase) % 1;
      surface.lineStyle(1.3, 0xd8f5ff, 0.52 * (1 - wave));
      surface.strokeEllipse(x, y + 1, radius * (1.8 + wave * 1.5), radius * (0.3 + wave * 0.42), 24);
      surface.lineStyle(1, 0xd8f5ff, 0.48).lineBetween(x - radius * 0.68, y + 2, x + radius * 0.68, y + 2);
    }

    const sky = this.sky.clear();
    for (const speck of this.specks) {
      const d = speck.depth;
      const drift = time * d;
      const x = (speck.x * width + drift * (this.weather === 'wind' ? 205 : 38)) % (width + 24) - 12;
      const y = (speck.y * height + drift * (this.weather === 'rain' ? 370 : this.weather === 'snow' ? 52 : 7)) % (height + 20) - 10;
      if (this.weather === 'snow') {
        sky.fillStyle(0xf6faff, 0.62 * d).fillCircle(x + Math.sin(drift + y / 64) * 8, y, 2.2 * d);
      } else if (this.weather === 'rain') {
        sky.lineStyle(1, 0xc6dfef, 0.48 * d).lineBetween(x, y, x + 2 * d, y + 13 * d);
      } else {
        sky.lineStyle(1, 0xf3e5ba, 0.37 * d).lineBetween(x, y, x + 12 * d, y - 2);
      }
    }
  }
}
