/// <reference types="vite/client" />

interface Window {
  electronAPI: {
    invoke: (channel: string, ...args: unknown[]) => Promise<any>;
    on: (channel: string, callback: (...args: unknown[]) => void) => () => void;
    send: (channel: string, ...args: unknown[]) => void;
    removeAllListeners: (channel: string) => void;
    fs: {
      readDir: (path: string) => Promise<any[]>;
      readFile: (path: string) => Promise<string>;
      writeFile: (path: string, content: string) => Promise<boolean>;
      createFile: (path: string) => Promise<boolean>;
      createDir: (path: string) => Promise<boolean>;
      delete: (path: string) => Promise<boolean>;
      rename: (oldPath: string, newPath: string) => Promise<boolean>;
      stat: (path: string) => Promise<any>;
    };
    dialog: {
      openFolder: () => Promise<string | null>;
      openFile: () => Promise<string | null>;
    };
    shell: {
      openExternal: (url: string) => Promise<void>;
      showItemInFolder: (filePath: string) => Promise<void>;
      execute: (command: string, cwd: string) => Promise<{ stdout: string; stderr: string; code: number; error?: string }>;
      cancel: (commandId: string) => Promise<boolean>;
      onOutput: (callback: (data: { type: string; data?: string; code?: number; error?: string }) => void) => () => void;
    };
    terminal: {
      getShells: () => Promise<{ name: string; path: string }[]>;
      getDefaultShell: () => Promise<{ name: string; path: string }>;
      create: (terminalId: string, options?: { shell?: string; cwd?: string; cols?: number; rows?: number }) => Promise<any>;
      write: (terminalId: string, data: string) => Promise<boolean>;
      resize: (terminalId: string, cols: number, rows: number) => Promise<boolean>;
      close: (terminalId: string) => Promise<boolean>;
      info: (terminalId: string) => Promise<any>;
      getHistory: (cwd?: string, limit?: number) => Promise<any[]>;
      searchHistory: (query: string, limit?: number) => Promise<any[]>;
      addToHistory: (entry: any) => Promise<boolean>;
      onData: (callback: (data: { terminalId: string; type: string; data?: string; exitCode?: number }) => void) => () => void;
    };
    clipboard: {
      read: () => Promise<string>;
      write: (text: string) => Promise<void>;
    };
    app: {
      getVersion: () => Promise<string>;
      getPlatform: () => Promise<string>;
    };
    db: {
      sqlite: {
        connect: (id: string, path: string) => Promise<boolean>;
        query: (id: string, sql: string) => Promise<any[]>;
        tables: (id: string) => Promise<string[]>;
        schema: (id: string, table: string) => Promise<any[]>;
        disconnect: (id: string) => Promise<boolean>;
      };
      postgres: {
        connect: (id: string, connectionString: string) => Promise<boolean>;
        query: (id: string, sql: string) => Promise<any[]>;
        tables: (id: string) => Promise<string[]>;
        disconnect: (id: string) => Promise<boolean>;
        execute: (id: string, sql: string) => Promise<any>;
      };
      mysql: {
        connect: (id: string, config: any) => Promise<boolean>;
        query: (id: string, sql: string) => Promise<any[]>;
        tables: (id: string) => Promise<string[]>;
        disconnect: (id: string) => Promise<boolean>;
      };
    };
    ai: {
      getProviders: () => Promise<string[]>;
      getModels: (provider?: string) => Promise<any[]>;
      isProviderAvailable: (provider: string) => Promise<boolean>;
      initializeProvider: (provider: string, apiKey?: string, options?: any) => Promise<boolean>;
      getDefaultProvider: () => Promise<string>;
      setDefaultProvider: (provider: string) => Promise<boolean>;
      createSession: (options: { model?: string; provider?: string; systemPrompt?: string; metadata?: any }) => Promise<any>;
      getSession: (sessionId: string) => Promise<any>;
      deleteSession: (sessionId: string) => Promise<boolean>;
      chat: (sessionId: string, message: string, options?: { temperature?: number; maxTokens?: number; tools?: any[] }) => Promise<any>;
      streamChat: (sessionId: string, message: string, options?: { temperature?: number; maxTokens?: number; tools?: any[] }) => Promise<any>;
      getHistory: (sessionId: string) => Promise<any[]>;
      clearHistory: (sessionId: string, keepSystemPrompt?: boolean) => Promise<boolean>;

      // Circuit Breaker Controls
      getStatus: () => Promise<{
        providers: { provider: string; name: string; available: boolean; models: number; circuitState?: string; totalRequests?: number; totalFailures?: number }[];
        defaultProvider: string;
        sessions: number;
        circuitBreakerConfig: { failureThreshold: number; successThreshold: number; timeout: number; maxRetries: number };
      }>;
      getCircuitBreakerStats: (provider: string) => Promise<{ state: string; failures: number; successes: number; totalRequests: number; totalFailures: number; lastAttempt: number }>;
      resetCircuitBreaker: (provider: string) => Promise<boolean>;
      forceOpenCircuitBreaker: (provider: string) => Promise<boolean>;
      forceCloseCircuitBreaker: (provider: string) => Promise<boolean>;
      setFallbackChain: (primary: string, fallbacks: string[]) => Promise<boolean>;

      // Stream events
      onStreamChunk: (callback: (data: any) => void) => () => void;
    };
    extensions: {
      list: () => Promise<any[]>;
      install: (id: string) => Promise<boolean>;
      uninstall: (id: string) => Promise<boolean>;
    };
  };
}
