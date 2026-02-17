
import * as path from 'path';
import * as fs from 'fs';
import { extensionManager } from '../../src/backend/extensions/extension-manager';
import { app } from 'electron';

// Mock Electron app.getPath
// We need to override this because we are running this script probably via ts-node or similar, 
// and app.getPath might fail or return something else if acts as node process.
// However, if we run this INSIDE the electron app (e.g. by importing it in main), it works.

// For now, let's assume we run this manually.
// We will create a temp extension.

async function runTest() {
  const testExtDir = path.join(__dirname, 'temp-extension');
  const packageJsonPath = path.join(testExtDir, 'package.json');
  const mainPath = path.join(testExtDir, 'extension.js');

  console.log('--- Setting up Test Extension ---');
  if (!fs.existsSync(testExtDir)) fs.mkdirSync(testExtDir, { recursive: true });

  const packageJson = {
    name: "test-extension",
    displayName: "Test Extension",
    version: "0.0.1",
    main: "./extension.js",
    engines: { "vscode": "^1.85.0" }
  };

  fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2));

  const extensionCode = `
    const vscode = require('vscode');
    
    function activate(context) {
        console.log('Test Extension ACTIVATED!');
        
        const disposable = vscode.commands.registerCommand('test.hello', () => {
            vscode.window.showInformationMessage('Hello from Test Extension!');
        });
        
        context.subscriptions.push(disposable);
    }
    
    function deactivate() {}
    
    module.exports = { activate, deactivate };
  `;

  fs.writeFileSync(mainPath, extensionCode);

  console.log('--- Loading Extension ---');
  
  // We need to manually invoke loadExtension because initialize() looks in user data dir.
  await extensionManager.loadExtension(testExtDir);
  
  console.log('--- Verifying ---');
  // We can check if command is registered if we exposed it, or just rely on logs.
  // In a real test we would access the shim's command registry.
  
  console.log('Done.');
}

runTest().catch(console.error);
