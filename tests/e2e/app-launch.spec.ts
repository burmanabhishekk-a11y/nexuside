import { test, expect, _electron as electron } from '@playwright/test';
import { resolve } from 'path';

test('should launch the application', async () => {
  const appPath = resolve(__dirname, '../../');

  // Launch Electron app with proper args
  const electronApp = await electron.launch({
    args: [resolve(appPath, 'out/main/index.js')],
    env: {
      ...process.env,
      NODE_ENV: 'development',
    },
  });

  const window = await electronApp.firstWindow();

  // Wait for the window to load
  await window.waitForLoadState('domcontentloaded');

  // Verify title
  const title = await window.title();
  console.log('Page title:', title);

  // Wait a bit for React to render
  await window.waitForTimeout(3000);

  // Check for any console errors
  window.on('console', msg => {
    if (msg.type() === 'error') {
      console.log('Console error:', msg.text());
    }
  });

  await electronApp.close();
});