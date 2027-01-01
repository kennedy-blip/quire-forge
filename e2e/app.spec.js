import { test, expect } from '@playwright/test';

test('splash resolves and the shell renders', async ({ page }) => {
  await page.goto('/');
  // Splash is at most 1.5s and skippable; the dock must be visible before the end of the flow.
  await expect(page.locator('.qf-dock')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.qf-topbar')).toBeVisible();
});

test('first run opens the setup wizard', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.qf-dock')).toBeVisible({ timeout: 10000 });
  const wizard = page.locator('.qf-wizard');
  await expect(wizard).toBeVisible({ timeout: 10000 });
});

test('dock switches workspaces', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.qf-dock')).toBeVisible({ timeout: 10000 });
  const wizard = page.locator('.qf-wizard');
  await expect(wizard).toBeVisible({ timeout: 10000 });
  // Close/skip the wizard before navigating (the wizard is a modal for first run).
  await page.keyboard.press('Escape');
  await page.locator('.qf-dock-item', { hasText: 'Bind' }).click();
  await expect(page.locator('.qf-dock-item.is-active')).toHaveText('Bind');
});
