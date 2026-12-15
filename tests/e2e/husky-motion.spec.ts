import { expect, test } from '@playwright/test';

for (const reducedMotion of [false, true]) {
  test('Aleutian husky stays grounded and ' + (reducedMotion ? 'holds the watch pose' : 'animates the watch pose'), async ({ page }) => {
    test.setTimeout(65_000);
    await page.emulateMedia({ reducedMotion: reducedMotion ? 'reduce' : 'no-preference' });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.addInitScript(() => {
      localStorage.setItem('adh-save', JSON.stringify({
        version: 1,
        campaign: { started: false, unlockedLocations: ['matsu', 'aleutian'], completedLocations: [] },
      }));
    });
    await page.goto('/?seed=shore-husky-liveliness');
    await page.getByRole('button', { name: 'Choose Hunt Mode' }).click();
    await page.locator('#brief').click();
    await page.locator('[data-location-id="aleutian"]').click();
    await page.locator('#start-hunt').click();
    const surface = page.locator('#aim-layer');
    await expect(surface).toHaveAttribute('data-dog-search-style', 'shoreWatch', { timeout: 25_000 });
    await expect(surface).toHaveAttribute('data-cover-cue', 'water');
    await expect(surface).toHaveAttribute('data-dog-contact-error', '0.000');
    await expect(surface).toHaveAttribute('data-dog-reduced-motion', String(reducedMotion));
    // Record deployed atlas frame IDs while the dog is watching, regardless of render FPS.
    const frames = await surface.evaluate((element) => new Promise<string[]>((resolve) => {
      const seen = new Set<string>();
      const startedAt = performance.now();
      function sample() {
        const frame = element.dataset.dogFrame;
        if (element.dataset.dogAnimationState === 'stopWatch' && frame) seen.add(frame);
        if (seen.size >= 2 || performance.now() - startedAt >= 9900) resolve([...seen]);
        else requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }));
    expect(frames.sort()).toEqual(reducedMotion ? ['stop-watch/0'] : ['stop-watch/0', 'stop-watch/1']);
    await expect(surface).toHaveAttribute('data-dog-contact-error', '0.000');
    await expect(surface).not.toHaveAttribute('data-dog-flush', /[a-z]/);
  });
}
