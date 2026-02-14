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
      };
      mysql: {
        connect: (id: string, config: any) => Promise<boolean>;
        query: (id: string, sql: string) => Promise<any[]>;
        tables: (id: string) => Promise<string[]>;
        disconnect: (id: string) => Promise<boolean>;
      };
    };
  };
}
