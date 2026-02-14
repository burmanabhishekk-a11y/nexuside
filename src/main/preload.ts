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
    },
    mysql: {
      connect: (id: string, config: any) => ipcRenderer.invoke('db:mysql:connect', id, config),
      query: (id: string, sql: string) => ipcRenderer.invoke('db:mysql:query', id, sql),
      tables: (id: string) => ipcRenderer.invoke('db:mysql:tables', id),
      disconnect: (id: string) => ipcRenderer.invoke('db:mysql:disconnect', id),
    }
  }
});
