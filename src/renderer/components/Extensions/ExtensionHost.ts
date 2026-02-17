// VSCode Extension Compatibility Layer
// Provides VSCode-like API for extension support

import { EventEmitter } from 'events';
import * as path from 'path';
import * as fs from 'fs';

export type Thenable<T> = PromiseLike<T>;

// VSCode API Types
export interface ExtensionContext {
  subscriptions: { dispose: () => void }[];
  workspaceState: Memento;
  globalState: Memento;
  extensionPath: string;
  asAbsolutePath(relativePath: string): string;
  getExtension(id: string): Extension<unknown> | undefined;
}

export interface Memento {
  get<T>(key: string, defaultValue?: T): T | undefined;
  set(key: string, value: any): Thenable<void>;
  update(key: string, value: any): Thenable<void>;
}

export interface Extension<T> {
  id: string;
  packageJSON: any;
  extensionPath: string;
  isActive: boolean;
  activate(): Thenable<T>;
}

export interface ExtensionHost extends EventEmitter {
  loadExtension(ext: ExtensionContext): void;
  start(): Promise<void>;
  stop(): Promise<void>;
}

export interface Command {
  id: string;
  handler?: (...args: any[]) => any;
}

// Extension Manifest
export interface VSIXManifest {
  name: string;
  version: string;
  publisher: string;
  description?: string;
  main?: string;
  engines?: {
    vscode?: string;
  };
  contributes?: {
    commands?: any[];
    languages?: any[];
    themes?: any[];
    breakpoints?: any[];
    grammars?: any[];
    configuration?: any;
    keybindings?: any[];
  };
}

// Simple Memento implementation
class SimpleMemento implements Memento {
  private data = new Map<string, any>();

  get<T>(key: string, defaultValue?: T): T | undefined {
    return this.data.get(key) ?? defaultValue;
  }

  set(key: string, value: any): Thenable<void> {
    this.data.set(key, value);
    return Promise.resolve();
  }

  update(key: string, value: any): Thenable<void> {
    return this.set(key, value);
  }
}

// Extension Host Implementation
export class ExtensionHostImpl extends EventEmitter implements ExtensionHost {
  private extensions = new Map<string, ExtensionContext>();
  private loadedExtensions = new Map<string, Extension<any>>();
  private workspaceState = new SimpleMemento();
  private globalState = new SimpleMemento();
  private commands = new Map<string, Command>();
  private languages = new Map<string, any>();
  private themes = new Map<string, any>();

  constructor(private extensionsPath: string) {
    super();
  }

  async start(): Promise<void> {
    console.log('[ExtensionHost] Starting extension host');

    // Load built-in extensions
    await this.loadBuiltInExtensions();

    // Load user extensions
    await this.loadUserExtensions();

    this.emit('start');
  }

  async stop(): Promise<void> {
    console.log('[ExtensionHost] Stopping extension host');

    // Dispose all subscriptions
    for (const [, ext] of this.extensions) {
      for (const sub of ext.subscriptions) {
        try {
          sub.dispose();
        } catch (e) {
          console.error('[ExtensionHost] Error disposing subscription:', e);
        }
      }
    }

    this.extensions.clear();
    this.loadedExtensions.clear();
    this.emit('stop');
  }

  loadExtension(ext: ExtensionContext): void {
    const extId = ext.extensionPath.split(path.sep).pop() || 'unknown';
    this.extensions.set(extId, ext);
    console.log(`[ExtensionHost] Loaded extension: ${extId}`);
  }

  private async loadBuiltInExtensions(): Promise<void> {
    const builtInPath = path.join(this.extensionsPath, 'builtin');

    if (!fs.existsSync(builtInPath)) return;

    const entries = fs.readdirSync(builtInPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        await this.loadExtensionFromPath(path.join(builtInPath, entry.name));
      }
    }
  }

  private async loadUserExtensions(): Promise<void> {
    const userPath = path.join(this.extensionsPath, 'user');

    if (!fs.existsSync(userPath)) return;

    const entries = fs.readdirSync(userPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        await this.loadExtensionFromPath(path.join(userPath, entry.name));
      }
    }
  }

  private async loadExtensionFromPath(extPath: string): Promise<void> {
    try {
      const packagePath = path.join(extPath, 'package.json');

      if (!fs.existsSync(packagePath)) return;

      const packageJSON = JSON.parse(fs.readFileSync(packagePath, 'utf-8'));
      const extensionId = packageJSON.name || path.basename(extPath);

      console.log(`[ExtensionHost] Loading extension: ${extensionId}`);

      // Create extension context
      const context: ExtensionContext = {
        subscriptions: [],
        workspaceState: new SimpleMemento(),
        globalState: this.globalState,
        extensionPath: extPath,
        asAbsolutePath: (relativePath: string) => path.join(extPath, relativePath),
        getExtension: (id: string) => this.loadedExtensions.get(id),
      };

      // Load extension main if exists
      if (packageJSON.main) {
        const mainPath = path.join(extPath, packageJSON.main);

        // For now, we can't actually load the extension JS
        // This would require a proper extension host
        console.log(`[ExtensionHost] Would load: ${mainPath}`);
      }

      // Register commands from contributes
      if (packageJSON.contributes?.commands) {
        for (const cmd of packageJSON.contributes.commands) {
          this.registerCommand(`${extensionId}.${cmd.command}`, () => {
            console.log(`[ExtensionHost] Execute command: ${cmd.command}`);
          });
        }
      }

      // Register languages
      if (packageJSON.contributes?.languages) {
        for (const lang of packageJSON.contributes.languages) {
          this.languages.set(lang.id, lang);
        }
      }

      // Register themes
      if (packageJSON.contributes?.themes) {
        for (const theme of packageJSON.contributes.themes) {
          this.themes.set(theme.id, theme);
        }
      }

      this.extensions.set(extensionId, context);
    } catch (error) {
      console.error(`[ExtensionHost] Failed to load extension from ${extPath}:`, error);
    }
  }

  registerCommand(id: string, handler?: (...args: any[]) => any): void {
    this.commands.set(id, { id, handler });
    console.log(`[ExtensionHost] Registered command: ${id}`);
  }

  executeCommand(id: string, ...args: any[]): any {
    const cmd = this.commands.get(id);
    if (cmd?.handler) {
      return cmd.handler(...args);
    }
    console.warn(`[ExtensionHost] Command not found: ${id}`);
    return undefined;
  }

  getCommands(): string[] {
    return Array.from(this.commands.keys());
  }

  getLanguages(): Map<string, any> {
    return this.languages;
  }

  getThemes(): Map<string, any> {
    return this.themes;
  }

  getExtension(id: string): Extension<unknown> | undefined {
    return this.loadedExtensions.get(id);
  }
}

// VSCode-like Workspace API
export class Workspace {
  private _rootPath: string | null = null;

  setRootPath(path: string | null): void {
    this._rootPath = path;
  }

  get rootPath(): string | null {
    return this._rootPath;
  }

  get name(): string {
    return this.rootPath ? path.basename(this.rootPath) : 'Untitled';
  }

  asRelativePath(pathOrUri: string, includeWorkspaceFolder?: boolean): string {
    if (!this.rootPath) return pathOrUri;

    if (path.isAbsolute(pathOrUri)) {
      return path.relative(this.rootPath, pathOrUri);
    }

    return pathOrUri;
  }

  matches(globPattern: string): boolean {
    // Simple glob matching
    return true;
  }
}

// VSCode-like Commands API
export const commands = {
  registerCommand: (command: string, handler: (...args: any[]) => any) => {
    console.log(`[Commands] Registered: ${command}`);
    return { dispose: () => console.log(`[Commands] Unregistered: ${command}`) };
  },
  executeCommand: (command: string, ...args: any[]) => {
    console.log(`[Commands] Executed: ${command}`, args);
    return Promise.resolve();
  },
};

// VSCode-like Window API
export const window = {
  showInformationMessage: (message: string) => {
    console.log(`[Window] Info: ${message}`);
  },
  showWarningMessage: (message: string) => {
    console.log(`[Window] Warning: ${message}`);
  },
  showErrorMessage: (message: string) => {
    console.log(`[Window] Error: ${message}`);
  },
  createStatusBarItem: (alignment?: number, priority?: number) => {
    return {
      text: '',
      show: () => {},
      hide: () => {},
      dispose: () => {},
    };
  },
};

// VSCode-like Languages API
export const languages = {
  registerCompletionItemProvider: (selector: any, provider: any) => {
    return { dispose: () => {} };
  },
  registerHoverProvider: (selector: any, provider: any) => {
    return { dispose: () => {} };
  },
  registerDefinitionProvider: (selector: any, provider: any) => {
    return { dispose: () => {} };
  },
  registerReferenceProvider: (selector: any, provider: any) => {
    return { dispose: () => {} };
  },
  registerDocumentSymbolProvider: (selector: any, provider: any) => {
    return { dispose: () => {} };
  },
};

// VSCode-like Workspace API
export const workspace = {
  rootPath: null as string | null,
  workspaceFolders: [] as any[],
  getConfiguration: (section?: string) => {
    return {
      get: (key: string, defaultValue?: any) => defaultValue,
      has: (key: string) => false,
      update: (key: string, value: any) => Promise.resolve(),
    };
  },
  onDidChangeConfiguration: (callback: () => void) => {
    return { dispose: () => {} };
  },
  onDidChangeWorkspaceFolders: (callback: () => void) => {
    return { dispose: () => {} };
  },
};

// Extension Manager
export class ExtensionManager {
  private host: ExtensionHostImpl;
  private workspace: Workspace;

  constructor(extensionsPath: string) {
    this.host = new ExtensionHostImpl(extensionsPath);
    this.workspace = new Workspace();
  }

  async initialize(rootPath: string | null): Promise<void> {
    this.workspace.setRootPath(rootPath);
    await this.host.start();
  }

  async dispose(): Promise<void> {
    await this.host.stop();
  }

  getHost(): ExtensionHostImpl {
    return this.host;
  }

  getWorkspace(): Workspace {
    return this.workspace;
  }
}

export default ExtensionManager;
