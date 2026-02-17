import { test, expect, _electron as electron } from '@playwright/test';
import { resolve } from 'path';

test('should launch the application', async () => {
  const appPath = resolve(__dirname, '../../');
  const electronApp = await electron.launch({
    args: [resolve(appPath, 'out/main/index.js')],
    executablePath: process.env.ELECTRON_PATH, // Optional: if specific electron binary is needed
  });

  const window = await electronApp.firstWindow();
  
  // Verify title
  const title = await window.title();
  expect(title).toContain('Nexus IDE');

  // Verify that the main UI elements are visible
  await expect(window.locator('.activity-bar')).toBeVisible();
  await expect(window.locator('.sidebar')).toBeVisible();
  await expect(window.locator('.monaco-editor')).toBeVisible({ timeout: 10000 });

  await electronApp.close();
});
