import { expect, test, type Page } from '@playwright/test';
import {
  CAMPAIGN_LOCATION_IDS,
  type CampaignLocationId,
} from '../../src/core/campaign/campaign-progression';
import { campaignHabitats } from '../../src/data/campaign-habitats';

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
  await page.locator('#start-hunt').click();
  await expect(page.locator('#game canvas')).toBeVisible();
  return { surface: page.locator('#aim-layer'), failures };
}

const sceneViewport: Partial<Record<CampaignLocationId, { width: number; height: number }>> = {
  arctic: { width: 1440, height: 900 },
  aleutian: { width: 844, height: 390 },
  southeast: { width: 393, height: 852 },
  alpine: { width: 393, height: 852 },
  willow: { width: 1440, height: 900 },
};

test.describe.configure({ mode: 'parallel' });

for (const id of CAMPAIGN_LOCATION_IDS) {
  test(
    id + ' starts concealed then signals and releases a bounded campaign group',
    async ({ page }, testInfo) => {
      test.setTimeout(55_000);
      await page.setViewportSize(sceneViewport[id] ?? { width: 1280, height: 720 });
      const { surface, failures } = await openArea(page, id);
      await expect(surface).toHaveAttribute('data-cover-phase', 'searching');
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
        { timeout: 17_000 },
      );
      await expect(surface).toHaveAttribute(
        'data-target-state',
        /takeoff|flying|banking|climbing/,
        {
          timeout: 10_000,
        },
      );
      await expect(surface).toHaveAttribute('data-sprite-birds', /^[1-4]$/);
      if (id === 'matsu' || id === 'aleutian' || id === 'willow')
        await page.screenshot({ path: testInfo.outputPath(id + '-flight.png') });
      if (id === 'willow') {
        expect(await surface.getAttribute('data-target-species')).toBe('ptarmigan');
        if (process.env.PLAYWRIGHT_PRODUCTION !== '1')
          expect(await surface.getAttribute('data-bird-animation-telemetry')).toContain('winter/');
      }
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
  test.setTimeout(55_000);
  await page.setViewportSize({ width: 1605, height: 758 });
  const { surface, failures } = await openArea(page, 'matsu');
  await expect(surface).toHaveAttribute('data-cover-phase', 'searching');
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const before = await surface.getAttribute('data-cover-history');
  await page.waitForTimeout(850);
  expect(await surface.getAttribute('data-cover-history')).toBe(before);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(surface).toHaveAttribute('data-target-state', /takeoff|flying|banking|climbing/, {
    timeout: 17_000,
  });
  const bounds = await surface.boundingBox();
  expect(Number(await surface.getAttribute('data-target-x'))).toBeLessThan(bounds!.width);
  expect(Number(await surface.getAttribute('data-target-x'))).toBeGreaterThan(0);
  expect(failures).toEqual([]);
});
