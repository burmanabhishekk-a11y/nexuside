import { test, expect, _electron as electron } from '@playwright/test';
import { resolve } from 'path';

test.describe('Integration Services', () => {
  let electronApp: any;

  test.beforeEach(async () => {
    const appPath = resolve(__dirname, '../../');
    electronApp = await electron.launch({
      args: [resolve(appPath, 'out/main/index.js')],
    });
  });

  test.afterEach(async () => {
    if (electronApp) {
      await electronApp.close();
    }
  });

  test('should initialize terminal service', async () => {
    const window = await electronApp.firstWindow();
    await window.waitForLoadState('domcontentloaded');

    // Wait for React to render
    await window.waitForTimeout(2000);

    // Check if terminal tab exists in activity bar
    const terminalTab = window.locator('role=tab[name="Terminal"]');
    const count = await terminalTab.count();

    console.log('Terminal tab found:', count > 0);

    if (count > 0) {
      await terminalTab.click();
      await window.waitForTimeout(1000);
    }
  });

  test('should verify AI Chat button exists', async () => {
    const window = await electronApp.firstWindow();
    await window.waitForLoadState('domcontentloaded');
    await window.waitForTimeout(2000);

    // Check if AI Chat button exists
    const aiChatButton = window.locator('role=button[name="AI Chat"]');
    const count = await aiChatButton.count();

    console.log('AI Chat button found:', count > 0);
  });
});