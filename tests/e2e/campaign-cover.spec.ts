import { expect, test, type Page } from '@playwright/test';
import {
  CAMPAIGN_LOCATION_IDS,
  type CampaignLocationId,
} from '../../src/core/campaign/campaign-progression';
import { campaignHabitats } from '../../src/data/campaign-habitats';
import { habitatReferences } from '../../src/data/habitat-references';

async function openArea(page: Page, id: CampaignLocationId) {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  await page.addInitScript(
    (locations) => {
      localStorage.setItem(
        'adh-save',
        JSON.stringify({
          version: 1,
          campaign: { started: false, unlockedLocations: locations, completedLocations: [] },
        }),
      );
    },
    [...CAMPAIGN_LOCATION_IDS],
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Choose Hunt Mode' }).click();
  await page.locator('#brief').click();
  await page.locator('[data-location-id="' + id + '"]').click();
  await expect(page.locator('.brief-habitat')).toContainText(campaignHabitats[id].season);
  const field = page.locator('.habitat-source');
  await field.locator('summary').click();
  await expect(field).toContainText(habitatReferences[id].observation);
  await expect(field.getByRole('link')).toHaveAttribute('href', habitatReferences[id].url);
  await field.locator('summary').click();
  await page.locator('#start-hunt').click();
  await expect(page.locator('#game canvas')).toBeVisible();
  return { surface: page.locator('#aim-layer'), failures };
}

const sceneViewport: Partial<Record<CampaignLocationId, { width: number; height: number }>> = {
  arctic: { width: 1440, height: 900 },
  aleutian: { width: 844, height: 390 },
  southeast: { width: 393, height: 852 },
  alpine: { width: 393, height: 852 },
  willow: { width: 1280, height: 720 },
};

test.describe.configure({ mode: 'parallel' });

for (const id of CAMPAIGN_LOCATION_IDS) {
  test(
    id + ' starts concealed then signals and releases a bounded campaign group',
    async ({ page }, testInfo) => {
      // The Phaser scene clock follows rendered frames, not wall time. Give
      // headless software rendering time for the same full search and release.
      test.setTimeout(95_000);
      await page.setViewportSize(sceneViewport[id] ?? { width: 1280, height: 720 });
      const { surface, failures } = await openArea(page, id);
      await expect(surface).toHaveAttribute('data-cover-phase', 'searching', { timeout: 20_000 });
      await expect(surface).toHaveAttribute('data-cover-count', '1');
      await expect(surface).not.toHaveAttribute('data-target-x', /[0-9]/);
      await expect(surface).toHaveAttribute('data-scene-prop-invalid', '0');
      const openingSite = await surface.getAttribute('data-cover-site');
      expect(campaignHabitats[id].covers.some(({ id: siteId }) => siteId === openingSite)).toBe(
        true,
      );
      if (id === 'matsu' || id === 'aleutian' || id === 'willow')
        await page.screenshot({ path: testInfo.outputPath(id + '-searching.png') });

      await expect(surface).toHaveAttribute(
        'data-cover-history',
        />1:searching>1:signalling>1:flushing/,
        { timeout: 45_000 },
      );
      if (id === 'willow') {
        // Observe the live winter target and its state together: the screenshot
        // may take longer than this species' short crossing on CI.
        await expect.poll(
          () => surface.evaluate((element, inspectArt) => {
            const { targetSpecies, targetState, birdAnimationTelemetry } = element.dataset;
            if (targetSpecies !== 'ptarmigan' || !/takeoff|flying|banking|climbing/.test(targetState ?? ''))
              return false;
            if (!inspectArt) return true;
            const birds = JSON.parse(birdAnimationTelemetry ?? '[]') as Array<{
              speciesId: string; targetable: boolean; frame: string;
            }>;
            return birds.some(({ speciesId, targetable, frame }) =>
              speciesId === 'ptarmigan' && targetable && frame.startsWith('winter/'),
            );
          }, process.env.PLAYWRIGHT_PRODUCTION !== '1'),
          { timeout: 16_000 },
        ).toBe(true);
      } else {
        await expect(surface).toHaveAttribute(
          'data-target-state',
          /takeoff|flying|banking|climbing/,
          { timeout: 16_000 },
        );
      }
      await expect(surface).toHaveAttribute('data-sprite-birds', /^[1-4]$/);
      if (id === 'matsu' || id === 'aleutian' || id === 'willow')
        await page.screenshot({ path: testInfo.outputPath(id + '-flight.png') });
      if (id === 'aleutian') {
        await expect(surface).toHaveAttribute('data-cover-cue', 'water');
        await expect(surface).not.toHaveAttribute('data-dog-flush', /[a-z]/);
      }
      expect(failures).toEqual([]);
    },
  );
}

test('cropping and pausing preserves a visible encounter and restarts its search only if needed', async ({
  page,
}) => {
  test.setTimeout(95_000);
  await page.setViewportSize({ width: 1605, height: 758 });
  const { surface, failures } = await openArea(page, 'matsu');
  await expect(surface).toHaveAttribute('data-cover-phase', 'searching', { timeout: 20_000 });
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const before = await surface.getAttribute('data-cover-history');
  await page.waitForTimeout(850);
  expect(await surface.getAttribute('data-cover-history')).toBe(before);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.getByRole('button', { name: 'Resume' }).click();
  // The bird may leave this narrow crop between two automation calls.
  // Check its state and the shared viewport bounds in a single browser frame.
  await expect
    .poll(
      () =>
        surface.evaluate((element) => {
          const x = Number(element.dataset.targetX);
          return (
            /takeoff|flying|banking|climbing/.test(element.dataset.targetState ?? '') &&
            x > 0 &&
            x < element.getBoundingClientRect().width
          );
        }),
      { timeout: 45_000, intervals: [50, 100, 200] },
    )
    .toBe(true);
  expect(failures).toEqual([]);
});

test('winter Willow Ptarmigan poses keep pale feathering and dark tail tips', async ({ page }) => {
  await page.goto('/');
  const points = await page.evaluate(async () => {
    const image = new Image();
    image.src = './assets/birds/ptarmigan/atlas.png';
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ink = canvas.getContext('2d')!;
    ink.drawImage(image, 0, 0);
    return [1024, 1536].map((offset) => {
      const channels = (x: number, y: number) =>
        Array.from(ink.getImageData(offset + x, y, 1, 1).data);
      return [
        channels(173, 49),
        channels(159, 307), // Alert and flight neck.
        channels(230, 94),
        channels(232, 320), // Black tail feathers in the same poses.
      ];
    });
  });
  for (const [neck, flightNeck, tail, flightTail] of points) {
    for (const pale of [neck!, flightNeck!]) {
      expect(Math.min(...pale.slice(0, 3))).toBeGreaterThan(185);
      expect(pale[3]).toBe(255);
    }
    for (const dark of [tail!, flightTail!]) {
      expect(Math.max(...dark.slice(0, 3))).toBeLessThan(80);
      expect(dark[3]).toBe(255);
    }
  }
});
