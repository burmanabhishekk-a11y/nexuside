const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  invoke: (channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args),
  on: (channel: string, callback: (...args: unknown[]) => void) => {
    const subscription = (_event: unknown, ...args: unknown[]) => callback(...args);
    ipcRenderer.on(channel, subscription);
    return () => ipcRenderer.removeListener(channel, subscription);
  },
  send: (channel: string, ...args: unknown[]) => ipcRenderer.send(channel, ...args),
  removeAllListeners: (channel: string) => ipcRenderer.removeAllListeners(channel),

  // File System
  fs: {
    readDir: (dirPath: string) => ipcRenderer.invoke('fs:readDir', dirPath),
    readFile: (filePath: string) => ipcRenderer.invoke('fs:readFile', filePath),
    writeFile: (filePath: string, content: string) => ipcRenderer.invoke('fs:writeFile', filePath, content),
    createFile: (filePath: string) => ipcRenderer.invoke('fs:createFile', filePath),
    createDir: (dirPath: string) => ipcRenderer.invoke('fs:createDir', dirPath),
    delete: (targetPath: string) => ipcRenderer.invoke('fs:delete', targetPath),
    rename: (oldPath: string, newPath: string) => ipcRenderer.invoke('fs:rename', oldPath, newPath),
    stat: (targetPath: string) => ipcRenderer.invoke('fs:stat', targetPath),
  },

  // Dialogs
  dialog: {
    openFolder: () => ipcRenderer.invoke('dialog:openFolder'),
    openFile: () => ipcRenderer.invoke('dialog:openFile'),
  },

  // Shell
  shell: {
    openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
    showItemInFolder: (filePath: string) => ipcRenderer.invoke('shell:showItemInFolder', filePath),
    execute: (command: string, cwd: string) => ipcRenderer.invoke('shell:execute', command, cwd),
    cancel: (commandId: string) => ipcRenderer.invoke('shell:cancel', commandId),
    onOutput: (callback: (data: any) => void) => {
      const subscription = (_event: unknown, data: any) => callback(data);
      ipcRenderer.on('shell:output', subscription);
      return () => ipcRenderer.removeListener('shell:output', subscription);
    },
  },

  // Terminal (PTY-based)
  terminal: {
    getShells: () => ipcRenderer.invoke('terminal:getShells'),
    getDefaultShell: () => ipcRenderer.invoke('terminal:getDefaultShell'),
    create: (terminalId: string, options?: any) => ipcRenderer.invoke('terminal:create', terminalId, options),
    write: (terminalId: string, data: string) => ipcRenderer.invoke('terminal:write', terminalId, data),
    resize: (terminalId: string, cols: number, rows: number) => ipcRenderer.invoke('terminal:resize', terminalId, cols, rows),
    close: (terminalId: string) => ipcRenderer.invoke('terminal:close', terminalId),
    info: (terminalId: string) => ipcRenderer.invoke('terminal:info', terminalId),
    getHistory: (cwd?: string, limit?: number) => ipcRenderer.invoke('terminal:getHistory', cwd, limit),
    searchHistory: (query: string, limit?: number) => ipcRenderer.invoke('terminal:searchHistory', query, limit),
    addToHistory: (entry: any) => ipcRenderer.invoke('terminal:addToHistory', entry),
    onData: (callback: (data: any) => void) => {
      const subscription = (_event: unknown, data: any) => callback(data);
      ipcRenderer.on('terminal:data', subscription);
      return () => ipcRenderer.removeListener('terminal:data', subscription);
    },
  },

  // Clipboard
  clipboard: {
    read: () => ipcRenderer.invoke('clipboard:read'),
    write: (text: string) => ipcRenderer.invoke('clipboard:write', text),
  },

  // App
  app: {
    getVersion: () => ipcRenderer.invoke('app:getVersion'),
    getPlatform: () => ipcRenderer.invoke('app:getPlatform'),
  },

  // Database
  db: {
    sqlite: {
      connect: (id: string, path: string) => ipcRenderer.invoke('db:sqlite:connect', id, path),
      query: (id: string, sql: string) => ipcRenderer.invoke('db:sqlite:query', id, sql),
      tables: (id: string) => ipcRenderer.invoke('db:sqlite:tables', id),
      schema: (id: string, table: string) => ipcRenderer.invoke('db:sqlite:schema', id, table),
      disconnect: (id: string) => ipcRenderer.invoke('db:sqlite:disconnect', id),
    },
    postgres: {
      connect: (id: string, connectionString: string) => ipcRenderer.invoke('db:postgres:connect', id, connectionString),
      query: (id: string, sql: string) => ipcRenderer.invoke('db:postgres:query', id, sql),
      tables: (id: string) => ipcRenderer.invoke('db:postgres:tables', id),
      disconnect: (id: string) => ipcRenderer.invoke('db:postgres:disconnect', id),
      execute: (id: string, sql: string) => ipcRenderer.invoke('db:postgres:execute', id, sql),
    },
    mysql: {
      connect: (id: string, config: any) => ipcRenderer.invoke('db:mysql:connect', id, config),
      query: (id: string, sql: string) => ipcRenderer.invoke('db:mysql:query', id, sql),
      tables: (id: string) => ipcRenderer.invoke('db:mysql:tables', id),
      disconnect: (id: string) => ipcRenderer.invoke('db:mysql:disconnect', id),
    },
    neon: {
      connect: (id: string, connectionString: string) => ipcRenderer.invoke('db:neon:connect', id, connectionString),
      query: (id: string, sql: string) => ipcRenderer.invoke('db:neon:query', id, sql),
      tables: (id: string) => ipcRenderer.invoke('db:neon:tables', id),
      disconnect: (id: string) => ipcRenderer.invoke('db:neon:disconnect', id),
    },
    getPoolStats: () => ipcRenderer.invoke('db:pool:stats'),
  },

  // AI Engine
  ai: {
    getProviders: () => ipcRenderer.invoke('ai:getProviders'),
    getModels: (provider?: string) => ipcRenderer.invoke('ai:getModels', provider),
    isProviderAvailable: (provider: string) => ipcRenderer.invoke('ai:isProviderAvailable', provider),
    initializeProvider: (provider: string, apiKey?: string, options?: any) => ipcRenderer.invoke('ai:initializeProvider', provider, apiKey, options),
    getDefaultProvider: () => ipcRenderer.invoke('ai:getDefaultProvider'),
    setDefaultProvider: (provider: string) => ipcRenderer.invoke('ai:setDefaultProvider', provider),
    createSession: (options: any) => ipcRenderer.invoke('ai:createSession', options),
    getSession: (sessionId: string) => ipcRenderer.invoke('ai:getSession', sessionId),
    deleteSession: (sessionId: string) => ipcRenderer.invoke('ai:deleteSession', sessionId),
    chat: (sessionId: string, message: string, options?: any) => ipcRenderer.invoke('ai:chat', sessionId, message, options),
    streamChat: (sessionId: string, message: string, options?: any) => ipcRenderer.invoke('ai:streamChat', sessionId, message, options),
    getHistory: (sessionId: string) => ipcRenderer.invoke('ai:getHistory', sessionId),
    clearHistory: (sessionId: string, keepSystemPrompt?: boolean) => ipcRenderer.invoke('ai:clearHistory', sessionId, keepSystemPrompt),

    // Circuit Breaker Controls
    getStatus: () => ipcRenderer.invoke('ai:getStatus'),
    getCircuitBreakerStats: (provider: string) => ipcRenderer.invoke('ai:getCircuitBreakerStats', provider),
    resetCircuitBreaker: (provider: string) => ipcRenderer.invoke('ai:resetCircuitBreaker', provider),
    forceOpenCircuitBreaker: (provider: string) => ipcRenderer.invoke('ai:forceOpenCircuitBreaker', provider),
    forceCloseCircuitBreaker: (provider: string) => ipcRenderer.invoke('ai:forceCloseCircuitBreaker', provider),
    setFallbackChain: (primary: string, fallbacks: string[]) => ipcRenderer.invoke('ai:setFallbackChain', primary, fallbacks),

    // Stream events
    onStreamChunk: (callback: (data: any) => void) => {
      const subscription = (_event: unknown, data: any) => callback(data);
      ipcRenderer.on('ai:streamChunk', subscription);
      return () => ipcRenderer.removeListener('ai:streamChunk', subscription);
    },
  },

  // Extensions
  extensions: {
    list: () => ipcRenderer.invoke('extension:list'),
    install: (id: string) => ipcRenderer.invoke('extension:install', id),
    uninstall: (id: string) => ipcRenderer.invoke('extension:uninstall', id),
  }
});
