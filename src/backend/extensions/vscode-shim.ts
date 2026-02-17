
import { EventEmitter } from 'events';
import * as path from 'path';
import * as fs from 'fs';

// --- Types ---
export type Thenable<T> = PromiseLike<T>;

export interface Disposable {
  dispose(): any;
}

export interface Memento {
  get<T>(key: string): T | undefined;
  get<T>(key: string, defaultValue: T): T;
  update(key: string, value: any): Thenable<void>;
}

export interface ExtensionContext {
  subscriptions: Disposable[];
  workspaceState: Memento;
  globalState: Memento;
  extensionPath: string;
  storagePath?: string;
  globalStoragePath: string;
  logPath: string;
  asAbsolutePath(relativePath: string): string;
}

export interface PropertyDescriptor {
    configurable?: boolean;
    enumerable?: boolean;
    value?: any;
    writable?: boolean;
    get?: () => any;
    set?: (v: any) => void;
}

// --- Namespaces ---

class Commands {
  _commands = new Map<string, (...args: any[]) => any>();

  registerCommand(command: string, callback: (...args: any[]) => any, thisArg?: any): Disposable {
    console.log(`[VSCode Shim] Register command: ${command}`);
    this._commands.set(command, callback.bind(thisArg));
    return {
      dispose: () => {
        this._commands.delete(command);
      }
    };
  }

  executeCommand<T>(command: string, ...rest: any[]): Thenable<T | undefined> {
    console.log(`[VSCode Shim] Execute command: ${command}`, rest);
    const callback = this._commands.get(command);
    if (callback) {
      return Promise.resolve(callback(...rest));
    }
    return Promise.resolve(undefined);
  }
}

class Window {
  createOutputChannel(name: string) {
    return {
      name,
      append: (value: string) => console.log(`[Output:${name}] ${value}`),
      appendLine: (value: string) => console.log(`[Output:${name}] ${value}`),
      clear: () => {},
      show: () => {},
      hide: () => {},
      dispose: () => {}
    };
  }

  showInformationMessage(message: string, ...items: string[]): Thenable<string | undefined> {
    console.log(`[VSCode Shim] Info: ${message}`);
    // In a real implementation, this would send an IPC message to renderer
    return Promise.resolve(undefined);
  }

  showWarningMessage(message: string, ...items: string[]): Thenable<string | undefined> {
    console.log(`[VSCode Shim] Warning: ${message}`);
    return Promise.resolve(undefined);
  }

  showErrorMessage(message: string, ...items: string[]): Thenable<string | undefined> {
    console.log(`[VSCode Shim] Error: ${message}`);
    return Promise.resolve(undefined);
  }
  
  createStatusBarItem(alignment?: number, priority?: number) {
      return {
          text: '',
          tooltip: '',
          command: '',
          show: () => {},
          hide: () => {},
          dispose: () => {}
      }
  }
}

class Workspace {
  workspaceFolders = undefined;

  getConfiguration(section?: string) {
    return {
      get: (key: string, defaultValue?: any) => defaultValue,
      has: (key: string) => false,
      update: (key: string, value: any) => Promise.resolve(),
      inspect: (key: string) => undefined
    };
  }
  
  fs = {
      stat: async () => ({ type: 1, ctime: 0, mtime: 0, size: 0 }),
      readDirectory: async () => [],
      readFile: async () => new Uint8Array(),
      writeFile: async () => {},
      delete: async () => {},
      rename: async () => {},
      copy: async () => {},
      createDirectory: async () => {}
  }
  
  onDidChangeConfiguration(callback: (e: any) => any) {
      return { dispose: () => {} }
  }
}

// --- Classes ---

export class Uri {
    scheme: string;
    authority: string;
    path: string;
    query: string = '';
    fragment: string = '';
    
  static file(path: string): Uri { return new Uri('file', '', path); }
  static parse(value: string): Uri { return new Uri(value, '', ''); } // Simplified
  
  constructor(scheme: string, authority: string, path: string) {
      this.scheme = scheme;
      this.authority = authority;
      this.path = path;
  }
  toString() { return `${this.scheme}://${this.authority}${this.path}`; }
  get fsPath() { return this.path; }
}

export class Range {
  constructor(public startLine: number, public startChar: number, public endLine: number, public endChar: number) {}
}

export class Position {
  constructor(public line: number, public character: number) {}
}

export class Disposable {
    static from(...disposables: { dispose(): any }[]) {
        return { dispose: () => disposables.forEach(d => d.dispose()) };
    }
    dispose() { }
}

export const commands = new Commands();
export const window = new Window();
export const workspace = new Workspace();
export const languages = {
    registerCompletionItemProvider: () => ({ dispose: () => {} }),
    registerHoverProvider: () => ({ dispose: () => {} }),
    registerDefinitionProvider: () => ({ dispose: () => {} }),
    registerReferenceProvider: () => ({ dispose: () => {} }),
    registerDocumentSymbolProvider: () => ({ dispose: () => {} }),
    createDiagnosticCollection: () => ({ clear: () => {}, set: () => {}, delete: () => {}, dispose: () => {} })
};

export const version = '1.85.0'; // Pretend to be a recent VS Code
