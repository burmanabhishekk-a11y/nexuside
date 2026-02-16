import { EventEmitter } from 'events';

// VSCode Extension API Types
export interface VSCodeExtension {
  id: string;
  extensionPath: string;
  packageJSON: ExtensionManifest;
  extension: any;
}

export interface ExtensionManifest {
  name: string;
  version: string;
  publisher: string;
  description?: string;
  main?: string;
  contributes?: {
    commands?: CommandContribution[];
    keybindings?: KeybindingContribution[];
    languages?: LanguageContribution[];
    snippets?: SnippetContribution[];
    themes?: ThemeContribution[];
    breakpoints?: BreakpointContribution[];
    configuration?: ConfigurationContribution;
    [key: string]: any;
  };
  engines?: { vscode?: string };
  dependencies?: Record<string, string>;
}

export interface CommandContribution {
  command: string;
  title: string;
  category?: string;
}

export interface KeybindingContribution {
  command: string;
  key: string;
  when?: string;
  mac?: string;
  linux?: string;
  windows?: string;
}

export interface LanguageContribution {
  id: string;
  aliases?: string[];
  extensions?: string[];
  filenames?: string[];
  filenamePatterns?: string[];
  firstLine?: string;
  mimetypes?: string[];
}

export interface SnippetContribution {
  language: string;
  path: string;
}

export interface ThemeContribution {
  label: string;
  path: string;
  uiTheme?: string;
}

export interface BreakpointContribution {
  language: string;
}

export interface ConfigurationContribution {
  type?: string;
  title?: string;
  properties?: Record<string, any>;
}

// Extension Context
export class ExtensionContext {
  public extensionId: string;
  public extensionPath: string;
  public subscriptions: (() => void)[] = [];

  constructor(extensionId: string, extensionPath: string) {
    this.extensionId = extensionId;
    this.extensionPath = extensionPath;
  }

  subscribe(disposable: { dispose: () => void }): void {
    this.subscriptions.push(() => disposable.dispose());
  }

  getState(): any {
    return {};
  }

  setState(state: any): void {}
}

// Extension Host
export class VSCodeExtensionHost extends EventEmitter {
  private extensions = new Map<string, VSCodeExtension>();
  private commands = new Map<string, (args: any[]) => any>();
  private languages = new Map<string, LanguageContribution>();
  private themes = new Map<string, ThemeContribution>();
  private keybindings: KeybindingContribution[] = [];

  constructor() {
    super();
  }

  async loadExtension(extension: VSCodeExtension): Promise<void> {
    try {
      // Load the extension's main entry point
      if (extension.packageJSON.main) {
        const extPath = `${extension.extensionPath}/${extension.packageJSON.main}`;

        // Create a mock extension context
        const ctx = new ExtensionContext(extension.id, extension.extensionPath);

        // Register commands
        if (extension.packageJSON.contributes?.commands) {
          for (const cmd of extension.packageJSON.contributes.commands) {
            this.registerCommand(cmd.command, async (...args: any[]) => {
              try {
                // Try to load and call the extension's activate function
                const mod = require(extPath);
                if (mod && mod.activate) {
                  await mod.activate(ctx);
                }
                if (mod && mod[cmd.command.replace(`${extension.id}.`, '')]) {
                  return mod[cmd.command.replace(`${extension.id}.`, '')](...args);
                }
              } catch (err) {
                console.error(`Failed to execute command ${cmd.command}:`, err);
              }
              return null;
            });
          }
        }

        // Register languages
        if (extension.packageJSON.contributes?.languages) {
          for (const lang of extension.packageJSON.contributes.languages) {
            this.languages.set(lang.id, lang);
          }
        }

        // Register themes
        if (extension.packageJSON.contributes?.themes) {
          for (const theme of extension.packageJSON.contributes.themes) {
            this.themes.set(theme.label, theme);
          }
        }

        // Register keybindings
        if (extension.packageJSON.contributes?.keybindings) {
          this.keybindings.push(...extension.packageJSON.contributes.keybindings);
        }

        this.extensions.set(extension.id, extension);
        this.emit('extensionLoaded', extension);
      }
    } catch (err) {
      console.error('Failed to load extension:', extension.id, err);
      this.emit('extensionError', extension.id, err);
    }
  }

  unloadExtension(extensionId: string): void {
    const ext = this.extensions.get(extensionId);
    if (ext) {
      this.extensions.delete(extensionId);
      this.emit('extensionUnloaded', ext);
    }
  }

  registerCommand(command: string, handler: (...args: any[]) => any): void {
    this.commands.set(command, handler);
  }

  unregisterCommand(command: string): void {
    this.commands.delete(command);
  }

  async executeCommand(command: string, ...args: any[]): Promise<any> {
    const handler = this.commands.get(command);
    if (handler) {
      return handler(args);
    }
    console.warn(`Command not found: ${command}`);
    return null;
  }

  getCommands(): string[] {
    return Array.from(this.commands.keys());
  }

  getLanguages(): LanguageContribution[] {
    return Array.from(this.languages.values());
  }

  getThemes(): ThemeContribution[] {
    return Array.from(this.themes.values());
  }

  getKeybindings(): KeybindingContribution[] {
    return this.keybindings;
  }

  getExtension(extensionId: string): VSCodeExtension | undefined {
    return this.extensions.get(extensionId);
  }

  getLoadedExtensions(): VSCodeExtension[] {
    return Array.from(this.extensions.values());
  }

  findExtensionById(id: string): VSCodeExtension | undefined {
    return this.extensions.get(id);
  }

  findExtensionByPath(path: string): VSCodeExtension | undefined {
    for (const ext of this.extensions.values()) {
      if (ext.extensionPath === path) {
        return ext;
      }
    }
    return undefined;
  }
}

// VSCode-like API for extensions
export function createVSCodeAPI(host: VSCodeExtensionHost): any {
  return {
    // Commands
    commands: {
      registerCommand: (command: string, handler: (...args: any[]) => any) => {
        host.registerCommand(command, handler);
        return { dispose: () => host.unregisterCommand(command) };
      },
      executeCommand: (command: string, ...args: any[]) => {
        return host.executeCommand(command, ...args);
      },
      getCommands: () => host.getCommands(),
    },

    // Languages
    languages: {
      register: (language: LanguageContribution) => {
        host.getLanguages(); // This would trigger registration
      },
      getLanguages: () => host.getLanguages(),
    },

    // Window
    window: {
      showInformationMessage: (message: string, ...items: string[]) => {
        console.log('[VSCode API]', message, items);
      },
      showWarningMessage: (message: string, ...items: string[]) => {
        console.warn('[VSCode API]', message, items);
      },
      showErrorMessage: (message: string, ...items: string[]) => {
        console.error('[VSCode API]', message, items);
      },
      createTerminal: (options?: any) => {
        // Would create terminal via IPC
        console.log('[VSCode API] createTerminal', options);
      },
      showTextDocument: (document: any) => {
        console.log('[VSCode API] showTextDocument', document);
      },
      activeTextEditor: {
        document: {
          uri: '',
          fileName: '',
          isDirty: false,
        },
      },
    },

    // Workspace
    workspace: {
      rootPath: '',
      getWorkspaceFolder: (uri: any) => null,
      findFiles: async (include: any, exclude: any) => [],
      openTextDocument: async (uri: any) => null,
      registerTextDocumentContentProvider: (scheme: string, provider: any) => {
        return { dispose: () => {} };
      },
    },

    // Extensions
    extensions: {
      getExtension: (id: string) => host.getExtension(id),
      getAll: () => host.getLoadedExtensions(),
    },

    // EventEmitter
    EventEmitter,

    // Environment
    env: {
      language: 'en',
      appName: 'Nexus IDE',
      appRoot: process.cwd(),
      uriScheme: 'nexus',
    },
  };
}

// Extension Marketplace (simplified)
export interface ExtensionInfo {
  id: string;
  name: string;
  description: string;
  publisher: string;
  version: string;
  rating?: number;
  installs?: number;
}

export class ExtensionMarketplace {
  private installedExtensions = new Map<string, VSCodeExtension>();

  async installFromURL(url: string): Promise<VSCodeExtension | null> {
    // In a real implementation, this would download and install from URL
    console.log('Installing extension from:', url);
    return null;
  }

  async installFromVSIX(filePath: string): Promise<VSCodeExtension | null> {
    // In a real implementation, this would install from VSIX file
    console.log('Installing extension from VSIX:', filePath);
    return null;
  }

  uninstall(extensionId: string): boolean {
    return this.installedExtensions.delete(extensionId);
  }

  getInstalled(): VSCodeExtension[] {
    return Array.from(this.installedExtensions.values());
  }
}

export default VSCodeExtensionHost;
