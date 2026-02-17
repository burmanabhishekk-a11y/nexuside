
import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';
import * as vscodeShim from './vscode-shim';

export class ExtensionManager {
  private extensionsPath: string;
  private extensions = new Map<string, any>();

  constructor() {
    this.extensionsPath = path.join(app.getPath('userData'), 'extensions');
    if (!fs.existsSync(this.extensionsPath)) {
      fs.mkdirSync(this.extensionsPath, { recursive: true });
    }
  }

  /**
   * Initialize and load all extensions
   */
  async initialize() {
    console.log('[ExtensionManager] Initializing...');
    await this.loadExtensions();
  }

  /**
   * Load extensions from the extensions directory
   */
  private async loadExtensions() {
    const entries = fs.readdirSync(this.extensionsPath, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isDirectory()) {
        await this.loadExtension(path.join(this.extensionsPath, entry.name));
      }
    }
  }

  /**
   * Load a single extension
   */
  async loadExtension(extensionDir: string) {
    try {
      const packageJsonPath = path.join(extensionDir, 'package.json');
      if (!fs.existsSync(packageJsonPath)) {
        console.warn(`[ExtensionManager] No package.json found in ${extensionDir}`);
        return;
      }

      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
      const mainFile = packageJson.main;

      if (!mainFile) {
        console.warn(`[ExtensionManager] No main file defined for ${packageJson.name}`);
        return;
      }
      
      const mainPath = path.join(extensionDir, mainFile);
      console.log(`[ExtensionManager] Loading extension: ${packageJson.name} version ${packageJson.version}`);

      // INTERCEPT REQUIRE
      // We need to inject 'vscode' module.
      // Since we are in Electron Main (Node), we can use a custom require or Module override.
      // But a simpler way for individual files is to use a construct that provides 'vscode'.
      
      // CAUTION: This is a simplified loader. Real VS Code loader is much more complex.
      // We are going to try to require the file. 
      // If the file does `require('vscode')`, it will fail unless we patch Module.
      
      this.patchRequire();

      const extensionModule = require(mainPath);
      
      if (extensionModule && extensionModule.activate) {
         const context: vscodeShim.ExtensionContext = {
             subscriptions: [],
             workspaceState: { get: () => undefined, update: () => Promise.resolve() } as any,
             globalState: { get: () => undefined, update: () => Promise.resolve() } as any,
             extensionPath: extensionDir,
             storagePath: undefined,
             globalStoragePath: path.join(app.getPath('userData'), 'globalStorage', packageJson.name),
             logPath: path.join(app.getPath('userData'), 'logs', packageJson.name),
             asAbsolutePath: (relativePath: string) => path.join(extensionDir, relativePath)
         };
         
         console.log(`[ExtensionManager] Activating ${packageJson.name}...`);
         await Promise.resolve(extensionModule.activate(context));
         console.log(`[ExtensionManager] Activated ${packageJson.name}`);
         
         this.extensions.set(packageJson.name, {
             manifest: packageJson,
             module: extensionModule,
             context
         });
      }

    } catch (error) {
      console.error(`[ExtensionManager] Failed to load extension at ${extensionDir}:`, error);
    }
  }
  
  private patched = false;
  
  private patchRequire() {
      if (this.patched) return;
      
      const Module = require('module');
      const originalRequire = Module.prototype.require;
      
      Module.prototype.require = function(id: string) {
          if (id === 'vscode') {
              return vscodeShim;
          }
          return originalRequire.apply(this, arguments);
      };
      
      this.patched = true;
  }

  getExtensions() {
    return Array.from(this.extensions.values()).map((ext: any) => ({
      id: ext.manifest.name,
      name: ext.manifest.displayName || ext.manifest.name,
      description: ext.manifest.description,
      version: ext.manifest.version,
      author: ext.manifest.author,
      installed: true
    }));
  }

  async installExtension(id: string) {
    // For now, this is a placeholder. Real implementation would download from OpenVSX.
    console.log(`[ExtensionManager] Installing ${id}...`);
    return true;
  }

  async uninstallExtension(id: string) {
    console.log(`[ExtensionManager] Uninstalling ${id}...`);
    this.extensions.delete(id);
    return true;
  }
}

export const extensionManager = new ExtensionManager();
