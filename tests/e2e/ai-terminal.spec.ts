import { test, expect, _electron as electron } from '@playwright/test';
import { resolve } from 'path';

test.describe('Integration Services', () => {
  let electronApp: any;
  let window: any;

  test.beforeAll(async () => {
    const appPath = resolve(__dirname, '../../');
    electronApp = await electron.launch({
      args: [resolve(appPath, 'out/main/index.js')],
    });
    window = await electronApp.firstWindow();
  });

  test.afterAll(async () => {
    await electronApp.close();
  });

  test('should initialize terminal service', async () => {
    // Check if terminal is initialized in the UI
    const terminalTab = window.locator('role=tab[name="Terminal"]');
    await terminalTab.click();
    await expect(window.locator('.xterm-viewport')).toBeVisible({ timeout: 15000 });
  });

  test('should verify AI Chat response', async () => {
    // Open AI Chat panel
    await window.locator('role=button[name="AI Chat"]').click();
    
    // Type a message
    const input = window.locator('textarea[placeholder*="Ask me anything"]');
    await input.fill('Hello AI');
    await window.keyboard.press('Enter');

    // Wait for response bubble
    const lastMessage = window.locator('.message-bubble.assistant').last();
    await expect(lastMessage).toBeVisible({ timeout: 20000 });
    const text = await lastMessage.innerText();
    expect(text.length).toBeGreaterThan(0);
  });
});
