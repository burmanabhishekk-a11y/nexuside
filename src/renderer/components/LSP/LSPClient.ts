import { EventEmitter } from 'events';

// LSP Message Types
export interface LSPMessage {
  jsonrpc: '2.0';
  id?: number | string;
  method?: string;
  params?: any;
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

export interface LSPNotification {
  jsonrpc: '2.0';
  method: string;
  params?: any;
}

export interface LSPRequest {
  jsonrpc: '2.0';
  id: number | string;
  method: string;
  params?: any;
}

export interface LanguageServerConfig {
  command: string;
  args?: string[];
  cwd?: string;
  env?: Record<string, string>;
  port?: number;
}

// Document sync kind
export const TextDocumentSyncKind = {
  None: 0,
  Full: 1,
  Incremental: 2,
} as const;

// Initialize result
export interface InitializeResult {
  capabilities: ServerCapabilities;
  serverInfo?: {
    name: string;
    version?: string;
  };
}

export interface ServerCapabilities {
  textDocumentSync?: number;
  hoverProvider?: boolean;
  completionProvider?: {
    resolveProvider?: boolean;
    triggerCharacters?: string[];
  };
  definitionProvider?: boolean;
  referencesProvider?: boolean;
  documentSymbolProvider?: boolean;
  workspaceSymbolProvider?: boolean;
  codeActionProvider?: boolean;
  codeLensProvider?: {
    resolveProvider?: boolean;
  };
  documentFormattingProvider?: boolean;
  documentRangeFormattingProvider?: boolean;
  renameProvider?: boolean;
  executeCommandProvider?: {
    commands: string[];
  };
  typeDefinitionProvider?: boolean;
  implementationProvider?: boolean;
  selectionRangeProvider?: boolean;
  linkedEditingRangeProvider?: boolean;
  diagnosticProvider?: boolean;
}

export class LSPClient extends EventEmitter {
  private process: any = null;
  private messageId = 0;
  private pendingRequests = new Map<number | string, { resolve: Function; reject: Function }>();
  private capabilities: ServerCapabilities = {};
  private initialized = false;
  private rootUri: string = '';
  private workspaceFolders: string[] = [];

  constructor() {
    super();
  }

  async start(config: LanguageServerConfig): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const { spawn } = require('child_process');

        const options: any = {
          cwd: config.cwd || process.cwd(),
          env: { ...process.env, ...config.env },
          stdio: ['pipe', 'pipe', 'pipe'],
        };

        this.process = spawn(config.command, config.args || [], options);

        this.process.stdout.on('data', (data: Buffer) => {
          this.handleMessage(data.toString());
        });

        this.process.stderr.on('data', (data: Buffer) => {
          console.error('[LSP stderr]:', data.toString());
        });

        this.process.on('error', (err: Error) => {
          console.error('[LSP error]:', err);
          this.emit('error', err);
        });

        this.process.on('close', (code: number) => {
          console.log('[LSP process closed]:', code);
          this.emit('close', code);
        });

        // Wait a bit for the server to start
        setTimeout(resolve, 500);
      } catch (err) {
        reject(err);
      }
    });
  }

  async stop(): Promise<void> {
    if (this.process) {
      this.process.kill();
      this.process = null;
    }
    this.initialized = false;
    this.pendingRequests.clear();
  }

  async initialize(rootUri: string, workspaceFolders: string[] = []): Promise<InitializeResult> {
    this.rootUri = rootUri;
    this.workspaceFolders = workspaceFolders;

    const result = await this.sendRequest<InitializeResult>('initialize', {
      processId: process.pid,
      rootUri,
      workspaceFolders: workspaceFolders.map((uri) => ({ uri })),
      capabilities: {
        workspace: {
          applyEdit: true,
          workspaceFolders: true,
        },
        textDocument: {
          synchronization: {
            willSave: true,
            didSave: true,
            willSaveWaitUntil: true,
          },
        },
      },
      clientInfo: {
        name: 'Nexus IDE',
        version: '1.0.0',
      },
    });

    this.capabilities = result.capabilities || {};
    this.initialized = true;
    this.sendNotification('initialized', {});

    return result;
  }

  async shutdown(): Promise<void> {
    await this.sendRequest('shutdown');
    this.sendNotification('exit', {});
    await this.stop();
  }

  // Workspace methods
  async workspaceApplyEdit(changes: any): Promise<void> {
    await this.sendRequest('workspace/applyEdit', { changes });
  }

  // Document methods
  async textDocumentOpen(uri: string, languageId: string, content: string, version: number): Promise<void> {
    this.sendNotification('textDocument/didOpen', {
      textDocument: {
        uri,
        languageId,
        version,
        text: content,
      },
    });
  }

  async textDocumentChange(uri: string, content: string, version: number): Promise<void> {
    this.sendNotification('textDocument/didChange', {
      textDocument: { uri, version },
      contentChanges: [{ text: content }],
    });
  }

  async textDocumentClose(uri: string): Promise<void> {
    this.sendNotification('textDocument/didClose', {
      textDocument: { uri },
    });
  }

  // Language features
  async textDocumentHover(uri: string, position: { line: number; character: number }): Promise<any> {
    return this.sendRequest('textDocument/hover', {
      textDocument: { uri },
      position,
    });
  }

  async textDocumentCompletion(uri: string, position: { line: number; character: number }): Promise<any> {
    return this.sendRequest('textDocument/completion', {
      textDocument: { uri },
      position,
    });
  }

  async textDocumentDefinition(uri: string, position: { line: number; character: number }): Promise<any> {
    return this.sendRequest('textDocument/definition', {
      textDocument: { uri },
      position,
    });
  }

  async textDocumentReferences(uri: string, position: { line: number; character: number }): Promise<any> {
    return this.sendRequest('textDocument/references', {
      textDocument: { uri },
      position,
    });
  }

  async textDocumentSymbols(uri: string): Promise<any> {
    return this.sendRequest('textDocument/documentSymbol', {
      textDocument: { uri },
    });
  }

  async textDocumentCodeAction(uri: string, range: any, context: any): Promise<any> {
    return this.sendRequest('textDocument/codeAction', {
      textDocument: { uri },
      range,
      context,
    });
  }

  async textDocumentRename(uri: string, position: { line: number; character: number }, newName: string): Promise<any> {
    return this.sendRequest('textDocument/rename', {
      textDocument: { uri },
      position,
      newName,
    });
  }

  async textDocumentFormatting(uri: string, options: any): Promise<any> {
    return this.sendRequest('textDocument/formatting', {
      textDocument: { uri },
      options,
    });
  }

  // Send request and wait for response
  private sendRequest<T>(method: string, params?: any): Promise<T> {
    return new Promise((resolve, reject) => {
      const id = ++this.messageId;

      this.pendingRequests.set(id, { resolve, reject });

      const message: LSPRequest = {
        jsonrpc: '2.0',
        id,
        method,
        params,
      };

      this.sendMessage(message);

      // Timeout after 30 seconds
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error(`Request ${method} timed out`));
        }
      }, 30000);
    });
  }

  // Send notification (no response expected)
  private sendNotification(method: string, params?: any): void {
    const message: LSPNotification = {
      jsonrpc: '2.0',
      method,
      params,
    };

    this.sendMessage(message);
  }

  // Send message to LSP server
  private sendMessage(message: LSPRequest | LSPNotification): void {
    if (!this.process || !this.process.stdin) {
      console.error('LSP process not running');
      return;
    }

    const json = JSON.stringify(message);
    this.process.stdin.write(`Content-Length: ${json.length}\r\n\r\n${json}`);
  }

  // Handle incoming messages
  private handleMessage(data: string): void {
    // Simple message parsing
    const lines = data.split('\r\n');
    let contentLength = 0;
    let contentStart = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('Content-Length:')) {
        contentLength = parseInt(line.split(':')[1], 10);
      }
      if (line === '') {
        contentStart = i + 1;
        if (contentStart < lines.length) {
          const content = lines.slice(contentStart).join('\r\n').slice(0, contentLength);
          try {
            const message: LSPMessage = JSON.parse(content);
            this.handleLSPMessage(message);
          } catch (e) {
            console.error('Failed to parse LSP message:', e);
          }
        }
      }
    }
  }

  private handleLSPMessage(message: LSPMessage): void {
    // Handle response
    if (message.id !== undefined && this.pendingRequests.has(message.id)) {
      const { resolve, reject } = this.pendingRequests.get(message.id)!;
      this.pendingRequests.delete(message.id);

      if (message.error) {
        reject(new Error(message.error.message));
      } else {
        resolve(message.result);
      }
      return;
    }

    // Handle notifications
    if (message.method) {
      this.emit('notification', message.method, message.params);

      // Handle specific notifications
      switch (message.method) {
        case 'textDocument/publishDiagnostics':
          this.emit('diagnostics', message.params);
          break;
        case 'window/logMessage':
          this.emit('log', message.params);
          break;
        case 'window/showMessage':
          this.emit('showMessage', message.params);
          break;
        case 'textDocument/cl':
          this.emit('contentChange', message.params);
          break;
      }
    }
  }

  getCapabilities(): ServerCapabilities {
    return this.capabilities;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  isRunning(): boolean {
    return this.process !== null;
  }
}

// Language Server Registry
export class LSPRegistry extends EventEmitter {
  private servers = new Map<string, LSPClient>();
  private config = new Map<string, LanguageServerConfig>();

  constructor() {
    super();
  }

  registerServer(languageId: string, config: LanguageServerConfig): void {
    this.config.set(languageId, config);
  }

  unregisterServer(languageId: string): void {
    const server = this.servers.get(languageId);
    if (server) {
      server.stop();
      this.servers.delete(languageId);
    }
    this.config.delete(languageId);
  }

  async startServer(languageId: string): Promise<LSPClient> {
    let server = this.servers.get(languageId);

    if (!server) {
      const config = this.config.get(languageId);
      if (!config) {
        throw new Error(`No server registered for ${languageId}`);
      }

      server = new LSPClient();
      await server.start(config);
      this.servers.set(languageId, server);
    }

    return server;
  }

  getServer(languageId: string): LSPClient | undefined {
    return this.servers.get(languageId);
  }

  getRegisteredLanguages(): string[] {
    return Array.from(this.config.keys());
  }

  async stopAll(): Promise<void> {
    const stops = Array.from(this.servers.values()).map((server) => server.stop());
    await Promise.all(stops);
    this.servers.clear();
  }
}

// Default language server configurations
export const DEFAULT_LANGUAGE_SERVERS: Record<string, LanguageServerConfig> = {
  typescript: {
    command: 'typescript-language-server',
    args: ['--stdio'],
  },
  javascript: {
    command: 'typescript-language-server',
    args: ['--stdio'],
  },
  python: {
    command: 'pylsp',
  },
  rust: {
    command: 'rust-analyzer',
    args: ['--stdio'],
  },
  go: {
    command: 'gopls',
  },
  java: {
    command: 'jdtls',
  },
  cpp: {
    command: 'clangd',
    args: ['--background-index'],
  },
  c: {
    command: 'clangd',
    args: ['--background-index'],
  },
  css: {
    command: 'css-lsp',
  },
  html: {
    command: 'html-lsp',
  },
  json: {
    command: 'json-lsp',
  },
  yaml: {
    command: 'yaml-language-server',
    args: ['--stdio'],
  },
};

export default LSPClient;
