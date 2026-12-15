import { expect, test, type Page } from '@playwright/test';
import {
  CAMPAIGN_LOCATION_IDS,
  type CampaignLocationId,
} from '../../src/core/campaign/campaign-progression';

async function enterField(page: Page, id: CampaignLocationId) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(
    (ids) => {
      localStorage.setItem(
        'adh-save',
        JSON.stringify({
          version: 1,
          campaign: { started: false, unlockedLocations: ids, completedLocations: [] },
        }),
      );
    },
    [...CAMPAIGN_LOCATION_IDS],
  );
  await page.goto('/?seed=weather-qa');
  await expect(page).toHaveTitle(/Alaska Duck Hunt/);
  await page.getByRole('button', { name: 'Choose Hunt Mode' }).click();
  await page.locator('#brief').click();
  await page.locator('[data-location-id="' + id + '"]').click();
  await page.locator('#start-hunt').click();
  await expect(page.locator('#game canvas')).toBeVisible();
  const surface = page.locator('#aim-layer');
  await expect(surface).toHaveAttribute('data-scene-prop-invalid', '0');
  return { surface, errors };
}

const fringe = { x: 5, y: 511, width: 121, height: 73 };

test('the Mat-Su foreground breathes in place, and freezes on pause', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const { surface, errors } = await enterField(page, 'matsu');
  const planted = await surface.getAttribute('data-scene-prop-world-x');
  expect(planted).toBeTruthy();
  const first = await page.screenshot({ clip: fringe });
  await expect
    .poll(async () => !(await page.screenshot({ clip: fringe })).equals(first))
    .toBe(true);
  await expect(surface).toHaveAttribute('data-scene-prop-world-x', planted!);
  await page.screenshot({ path: info.outputPath('matsu-animated-shore.png') });

  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const still = await page.screenshot({ clip: fringe });
  await page.waitForTimeout(380);
  expect((await page.screenshot({ clip: fringe })).equals(still)).toBe(true);
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('#pause')).toBeHidden();
  expect(errors).toEqual([]);
});

test('the same foreground keeps its original silhouette with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { errors } = await enterField(page, 'matsu');
  const still = await page.screenshot({ clip: fringe });
  await page.waitForTimeout(850);
  expect((await page.screenshot({ clip: fringe })).equals(still)).toBe(true);
  expect(errors).toEqual([]);
});

test('mist and reflected light leave the Southeast portrait encounter readable', async ({
  page,
}, info) => {
  test.setTimeout(80_000);
  await page.setViewportSize({ width: 393, height: 852 });
  const { surface, errors } = await enterField(page, 'southeast');
  await expect
    .poll(
      () =>
        surface.evaluate((el) => {
          const state = el.getAttribute('data-target-state') ?? '';
          const x = Number(el.getAttribute('data-target-x'));
          return (
            /takeoff|flying|banking|climbing/.test(state) &&
            x > 0 &&
            x < el.getBoundingClientRect().width
          );
        }),
      { timeout: 45_000 },
    )
    .toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(393);
  await page.screenshot({ path: info.outputPath('southeast-lit-portrait.png') });
  expect(errors).toEqual([]);
});
