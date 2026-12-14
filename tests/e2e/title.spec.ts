import { expect, test } from '@playwright/test';

test('every title wingbeat is a complete, isolated silhouette with an empty border', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Alaska Duck Hunt' })).toBeVisible();
  const results = await page.locator('.front-bird i').evaluateAll(async (birds) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    return Promise.all(
      birds.map(async (bird) => {
        const file = getComputedStyle(bird).backgroundImage.slice(5, -2);
        const image = new Image();
        image.src = file;
        await image.decode();

        const size = image.naturalHeight;
        canvas.width = canvas.height = size;
        const frames = Array.from({ length: image.naturalWidth / size }, (_, index) => {
          ctx.clearRect(0, 0, size, size);
          ctx.drawImage(image, index * size, 0, size, size, 0, 0, size, size);
          const alpha = ctx.getImageData(0, 0, size, size).data;
          const seen = new Uint8Array(size * size);
          let pieces = 0;
          let touchesBorder = false;
          let area = 0;
          for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
              const point = y * size + x;
              if (!alpha[point * 4 + 3] || seen[point]) continue;
              pieces++;
              seen[point] = 1;
              const queue = [point];
              for (let i = 0; i < queue.length; i++) {
                const p = queue[i]!;
                const a = p % size;
                const b = Math.floor(p / size);
                area++;
                if (Math.min(a, b, size - a - 1, size - b - 1) < 2) touchesBorder = true;
                for (let dy = -1; dy <= 1; dy++) {
                  for (let dx = -1; dx <= 1; dx++) {
                    const col = a + dx;
                    const row = b + dy;
                    if (col < 0 || row < 0 || col >= size || row >= size) continue;
                    const n = row * size + col;
                    if (!alpha[n * 4 + 3] || seen[n]) continue;
                    seen[n] = 1;
                    queue.push(n);
                  }
                }
              }
            }
          }
          return { pieces, touchesBorder, area };
        });

        const animation = bird.getAnimations()[0]!;
        const { duration, delay } = animation.effect!.getTiming();
        animation.pause();
        const positions = [0, 1, 2, 3, 4].map((index) => {
          animation.currentTime = (3 + (index + 0.1) / 4) * Number(duration) + delay;
          return Number.parseFloat(getComputedStyle(bird).backgroundPositionX);
        });
        return { file, frames, positions };
      }),
    );
  });

  expect(results.map(({ file }) => file.split('/').at(-1))).toEqual([
    'title-flight-mallard.png',
    'title-flight-pintail.png',
    'title-flight-teal.png',
  ]);
  for (const { frames, positions } of results) {
    expect(frames).toHaveLength(4);
    for (const frame of frames) {
      expect(frame.pieces).toBe(1);
      expect(frame.touchesBorder).toBe(false);
      expect(frame.area).toBeGreaterThan(1000);
    }
    [0, 100 / 3, 200 / 3, 100, 0].forEach((x, i) => expect(positions[i]).toBeCloseTo(x));
  }
});

test('the husky keeps its paws on the trail and behind the same reeds under cover crops', async ({
  page,
}) => {
  await page.goto('/');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [1920, 911],
    [1605, 758],
    [768, 1024],
    [844, 390],
    [393, 852],
  ]) {
    await page.setViewportSize({ width, height });
    const placement = await page.locator('.front-terrain').evaluate(async (scene) => {
      const dog = scene.querySelector<HTMLElement>('.front-husky')!;
      const reeds = scene.querySelector<HTMLElement>('.front-reeds')!;
      const ancestor = scene.getBoundingClientRect();
      const ratioX = ancestor.width / 1280;
      const ratioY = ancestor.height / 720;
      const dogBox = dog.getBoundingClientRect();
      const reedBox = reeds.getBoundingClientRect();
      const layerBox = scene.parentElement!.getBoundingClientRect();
      const [dogArt, reedArt] = await Promise.all(
        [dog, reeds].map(async (el) => {
          const im = new Image();
          im.src = getComputedStyle(el).backgroundImage.slice(5, -2);
          await im.decode();
          const canvas = document.createElement('canvas');
          canvas.width = im.naturalWidth;
          canvas.height = im.naturalHeight;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(im, 0, 0);
          return ctx.getImageData(0, 0, canvas.width, canvas.height);
        }),
      );
      function opaque(im: ImageData, x: number, y: number) {
        return (
          x >= 0 &&
          x < im.width &&
          y >= 0 &&
          y < im.height &&
          im.data[(y * im.width + x) * 4 + 3]! > 128
        );
      }
      const ground = [];
      for (let pose = 0; pose < 2; pose++) {
        let lastPaw = 0;
        let pawOverlap = 0;
        for (let y = 0; y < 128; y++) {
          for (let x = 0; x < 128; x++) {
            if (!opaque(dogArt!, pose * 128 + x, y)) continue;
            lastPaw = Math.max(lastPaw, y);
            const reedX = Math.round(
              (dogBox.left + (x / 128) * dogBox.width - reedBox.left) / ratioX,
            );
            const reedY = Math.round(
              (dogBox.top + (y / 128) * dogBox.height - reedBox.top) / ratioY,
            );
            if (y > 90 && opaque(reedArt!, reedX, reedY)) pawOverlap++;
          }
        }
        ground.push({ lastPaw, pawOverlap });
      }
      return {
        equalScales: Math.abs(ratioX - ratioY) < 0.001,
        inFrame:
          dogBox.left >= layerBox.left &&
          dogBox.right <= layerBox.right &&
          dogBox.bottom <= layerBox.bottom,
        foregroundLast: dog.parentElement?.nextElementSibling === reeds,
        ground,
      };
    });
    expect(placement.equalScales).toBe(true);
    expect(placement.inFrame).toBe(true);
    expect(placement.foregroundLast).toBe(true);
    expect(placement.ground.map(({ lastPaw }) => lastPaw)).toEqual([111, 111]);
    for (const pose of placement.ground) expect(pose.pawOverlap).toBeGreaterThan(15);
  }
});
