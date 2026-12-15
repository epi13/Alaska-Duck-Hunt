import Phaser from 'phaser';
import { SeededRandom } from '../../core/rng';
import { foliageDeflection, type Foliage } from '../../core/scenes/landscape-weather';
import { foliageMaterial, type WeatherField } from '../../data/landscape-weather';
import { landscapes, type Landscape } from '../../data/landscapes';
import { habitatFrame, type HabitatAtlas } from '../../data/scene-art';
import { bakeFoliage, neutralFoliageFrame, renderFoliage } from './FoliagePose';
import type { SceneMapSystem } from './SceneMapSystem';

type Ink = CanvasRenderingContext2D;
type Source = HTMLCanvasElement | HTMLImageElement;

// Match the hand-painted pixel scale. Small foliage groups share a silhouette;
// don't tile the same high-contrast, isolated plant every few feet.
// Dither the two sides of each tuft instead of a dark continuous platform.
// The small broken tips are visible against open water without forming a
// hard line through the tree trunks or covering the painted reflections.
function bank(
  ink: Ink,
  rng: SeededRandom,
  colors: Landscape['ink'],
  [left, right, y, height]: Landscape['banks'][number],
) {
  const phase = rng.next() * Math.PI * 2;
  for (let x = left; x < right; x += rng.int(3, 10)) {
    const taper = Math.sin((Math.PI * (x - left)) / (right - left)) ** 0.45;
    const h = height * taper * (0.66 + 0.2 * Math.cos(x * 0.058 + phase) + 0.21 * rng.next());
    const foot =
      y +
      Math.floor((rng.next() - 0.5) * height * 0.42 + 0.32 * height * Math.cos(x * 0.014 + phase));
    for (let i = 0; i < 9; i++) {
      const root = x + rng.int(-5, 5);
      const top = foot - Math.floor(h * (0.38 + 0.64 * rng.next()));
      const sway = Math.floor((i - 3) * h * 0.08);
      ink.fillStyle = colors[rng.int(0, 1)]!;
      ink.fillRect(root, top + 2, 2, Math.max(1, foot - top - 2));
      ink.fillStyle = colors[rng.int(1, 2)]!;
      ink.fillRect(root + sway, top, 2, Math.max(1, Math.round(h * 0.42)));
      if (rng.next() < 0.09) {
        ink.fillStyle = colors[3];
        ink.fillRect(root + sway + 1, top - 1, 2, 2);
      }
    }
  }
}

// Coarse blades at the very bottom span just a few screen pixels. Their
// curvature and broken highlights give the nearest plane its own silhouette.
function blades(ink: Ink, rng: SeededRandom, colors: Landscape['ink']) {
  for (let x = -overhang; x < 1280 + overhang; x += rng.int(14, 64)) {
    const height = rng.int(9, 42);
    for (let i = 0; i < 19; i++) {
      const root = x + rng.int(-14, 14);
      const h = Math.round(height * (0.34 + 0.74 * rng.next()));
      const sweep = (rng.next() - 0.47) * h * 1.7;
      for (let j = 0; j < h; j += 2) {
        const t = j / h;
        const col = Math.floor((root + sweep * t * t) / 2) * 2;
        ink.fillStyle = colors[t > 0.75 ? 2 : t > 0.39 ? 1 : 0];
        ink.fillRect(col, 719 - j, t > 0.6 ? 2 : 4, 3);
      }
    }
  }
}

function clumps(
  ink: Ink,
  sheet: Source,
  atlas: HabitatAtlas,
  plants: Landscape['understory'],
  rng: SeededRandom,
) {
  ink.save();
  ink.imageSmoothingEnabled = false;
  for (const [frame, x, y, h] of plants) {
    const rect = habitatFrame(atlas, frame);
    const w = Math.round((h * rect.width) / rect.height);
    ink.imageSmoothingEnabled = h < rect.height;
    ink.save();
    ink.translate(x, y);
    if (rng.next() < 0.5) ink.scale(-1, 1);
    ink.drawImage(sheet, rect.x, rect.y, rect.width, rect.height, -Math.floor(w / 2), -h, w, h);
    ink.restore();
  }
  ink.restore();
}

// The two northern aerial plates show very narrow channels where the game
// maps a broad, shallow pool. Bring that water to eye level using horizontal
// pixel runs: dark undercut, reflected bank, sky, then wind-cat's-paws.
function pool(
  ink: Ink,
  rng: SeededRandom,
  [cx, cy, rx, ry, lit, shade]: NonNullable<Landscape['pool']>,
) {
  const reflection = ink.createLinearGradient(0, cy - ry, 0, cy + ry);
  reflection.addColorStop(0, shade);
  reflection.addColorStop(0.24, lit);
  reflection.addColorStop(0.9, shade);
  reflection.addColorStop(1, shade);
  for (let x = cx - rx; x < cx + rx; x += 3) {
    const u = (x - cx) / rx;
    const height = Math.pow(1 - u * u, 0.68) * ry;
    const bend = Math.sin(u * 5) * 0.09 * ry + Math.cos(u * 10);
    const top = Math.round(cy + bend - height + rng.next());
    const bottom = Math.round(cy + bend + height * (0.86 + 0.14 * Math.sin(u * 12)) + rng.next());
    if (bottom <= top) continue;
    ink.globalAlpha = Math.min(0.95, 0.36 + 0.06 * height);
    ink.fillStyle = reflection;
    ink.fillRect(x, top, 3, bottom - top);
    ink.fillStyle = '#22333436';
    ink.fillRect(x, top, 3, Math.min(bottom - top, rng.int(0, 3)));
    if (height < 7) continue;
    for (let i = 0; i < 4; i++) {
      ink.fillStyle = i === 0 ? '#f6f1e72b' : '#2f546513';
      ink.fillRect(x, rng.int(top + 2, bottom - 2), rng.int(4, 18), 1);
    }
  }
}

function paintBack(
  ink: Ink,
  plate: Source,
  sheet: Source,
  atlas: HabitatAtlas,
  profile: Landscape,
  light: WeatherField['light'],
  rng: SeededRandom,
) {
  // Project from the actual plate's horizon into the authored water plane.
  // Render touching source bands into ONE texture, avoiding subpixel seams on resize.
  let source = 0,
    rendered = 0;
  for (const [from, to] of [...profile.rows, [720, 720] as const]) {
    ink.drawImage(plate, 0, source, 1280, from - source, 0, rendered, 1280, to - rendered);
    source = from;
    rendered = to;
  }
  const { horizon, haze, ink: colors } = profile;
  const air = ink.createLinearGradient(0, horizon - 220, 0, horizon + 141);
  air.addColorStop(0, haze + '00');
  air.addColorStop(0.48, haze + '20');
  air.addColorStop(0.62, haze + '38');
  air.addColorStop(1, haze + '00');
  ink.fillStyle = air;
  ink.fillRect(0, horizon - 220, 1280, 361);
  // Diffuse backlight follows the existing sky and never overprints actors.
  ink.save();
  ink.translate(light.x * 1280, horizon - light.height * 720);
  ink.scale(1280 * light.softness, 225);
  const scatter = ink.createRadialGradient(0, 0, 0, 0, 0, 1);
  scatter.addColorStop(0, light.tint);
  scatter.addColorStop(0.44, light.tint + '70');
  scatter.addColorStop(1, light.tint + '00');
  ink.globalAlpha = light.intensity;
  ink.fillStyle = scatter;
  ink.fillRect(-1, -1, 2, 2);
  ink.restore();
  if (profile.pool) pool(ink, rng, profile.pool);
  ink.globalAlpha = 0.46;
  for (const strip of profile.banks) bank(ink, rng, colors, strip);
  ink.globalAlpha = 0.61;
  clumps(ink, sheet, atlas, profile.understory, rng);
  ink.globalAlpha = 1;
  const falloff = ink.createLinearGradient(0, 534, 0, 720);
  falloff.addColorStop(0, colors[0] + '00');
  falloff.addColorStop(0.68, colors[0] + '1a');
  falloff.addColorStop(1, colors[0] + '55');
  ink.fillStyle = falloff;
  ink.fillRect(0, 534, 1280, 186);
}

const edgeHeight = 240;
const overhang = 24;

interface FringePlant {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly material: Foliage;
  readonly phase: number;
}

/** The painted horizon and ground never pan. A separate close fringe has
 * restrained parallax and rooted leaf poses; no encounter geometry moves. */
export class LandscapeSystem {
  private readonly distance: Phaser.GameObjects.Image;
  private readonly fringe: Phaser.GameObjects.Image;
  private readonly plants: FringePlant[] = [];
  private look = 0;
  private centerX = 0;

  get lookLag() {
    return this.look;
  }
  constructor(
    scene: Phaser.Scene,
    private readonly map: SceneMapSystem,
    atlas: HabitatAtlas,
    private readonly weather: WeatherField,
    reducedMotion: boolean,
  ) {
    const id = map.map.locationId;
    const profile = landscapes[id as keyof typeof landscapes];
    const rng = new SeededRandom('shore:' + id);
    const plate = scene.textures.get('scene-' + id).getSourceImage() as Source;
    const sheet = scene.textures.get('habitat-' + atlas).getSourceImage() as Source;
    const layer = (
      name: string,
      width: number,
      height: number,
      depth: number,
      draw: (ink: Ink) => void,
    ) => {
      const key = name + '-' + id;
      const canvas = scene.textures.createCanvas(key, width, height)!;
      const ink = canvas.getContext();
      ink.imageSmoothingEnabled = false;
      draw(ink);
      canvas.refresh();
      const image = scene.add.image(0, 0, key).setDepth(depth).setOrigin(0.5, 1);
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.remove(key));
      return image;
    };
    this.distance = layer('distance', 1280, 720, 0, (ink) =>
      paintBack(ink, plate, sheet, atlas, profile, weather.light, rng),
    );
    this.fringe = layer('fringe', 1280 + overhang * 2, edgeHeight, 85, (ink) => {
      ink.translate(overhang, edgeHeight - 720);
      clumps(
        ink,
        sheet,
        atlas,
        reducedMotion
          ? profile.apron
          : profile.apron.filter(([frame]) => !foliageMaterial(atlas, frame)),
        rng,
      );
      if (id !== 'willow') blades(ink, rng, profile.ink);
      ink.globalCompositeOperation = 'source-atop';
      ink.fillStyle = profile.ink[0] + (id === 'willow' ? '36' : '50');
      ink.fillRect(-overhang, 720 - edgeHeight, 1280 + overhang * 2, edgeHeight);
    });
    if (!reducedMotion) {
      for (const [frame, x, y, height] of profile.apron) {
        const material = foliageMaterial(atlas, frame);
        if (!material) continue;
        const pose = bakeFoliage(scene, atlas, frame);
        const sprite = scene.add
          .sprite(0, 0, pose.key, neutralFoliageFrame)
          .setOrigin(0.5, 1)
          .setDepth(85.01)
          .setFlipX(rng.next() < 0.5)
          .setTint(id === 'willow' ? 0xcddded : 0xc5b9ac);
        this.plants.push({
          sprite,
          x,
          y,
          scale: height / pose.height,
          material,
          phase: rng.next() * Math.PI * 2,
        });
      }
    }
    this.resize();
  }

  resize() {
    const { x, y } = this.map.toWorld({ x: 0.5, y: 1 });
    this.centerX = x;
    this.distance.setPosition(x, y).setScale(this.map.worldObjectScale(1));
    const offset = Math.round(this.map.worldObjectScale(13 * this.look));
    this.fringe.setPosition(x - offset, y).setScale(this.map.worldObjectScale(1));
    for (const plant of this.plants) {
      const root = this.map.toWorld({ x: plant.x / 1280, y: plant.y / 720 });
      plant.sprite
        .setPosition(root.x - offset, root.y)
        .setScale(this.map.worldObjectScale(plant.scale));
    }
  }

  update(nowMs: number, look: number, delta: number) {
    this.look += (look - this.look) * (1 - Math.exp(-delta / 215));
    const offset = Math.round(this.map.worldObjectScale(13 * this.look));
    this.fringe.x = this.centerX - offset;
    const seconds = nowMs / 1_000;
    const scale = this.map.worldObjectScale(1);
    for (const plant of this.plants) {
      plant.sprite.x = this.fringe.x + (plant.x - 640) * scale;
      const point = { x: plant.x / 1280, y: 1 };
      const wind = this.weather.wind(point, seconds);
      renderFoliage(plant.sprite, foliageDeflection(plant.material, wind, 1, plant.phase, seconds));
    }
  }
}
