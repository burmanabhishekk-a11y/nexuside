import { app, BrowserWindow, ipcMain, Menu, dialog, shell, clipboard } from 'electron';
import path from 'path';
import fs from 'fs';
import git from 'isomorphic-git';

// Backend imports - bundled with electron-vite
import { ptyManager, commandHistory } from '../backend/terminal';
import { dbPoolManager } from '../backend/database';
import { aiEngine, AIEngine } from '../backend/ai';
import { initializeVectorStore } from '../backend/ai/embeddings/vector-store';
import { codeIndexer } from '../backend/ai/embeddings/code-indexer';
import { workflowService } from '../backend/n8n/workflow-service';
import { extensionManager } from '../backend/extensions/extension-manager';

class NexusIDE {
  private mainWindow: BrowserWindow | null = null;

  constructor() {
    this.initialize();
  }

  private async initialize() {
    await app.whenReady();

    // Initialize extensions
    await extensionManager.initialize();

    // Initialize Vector Store for AI indexing
    const embeddingsPath = path.join(app.getPath('userData'), 'embeddings.db');
    const vStore = initializeVectorStore(embeddingsPath);
    codeIndexer.setVectorStore(vStore);

    // Initialize command history
    await commandHistory.initialize();

    // Restore terminal sessions
    await ptyManager.restoreSessions();

    // Create main window
    this.createMainWindow();

    // Handle app lifecycle
    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') app.quit();
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.createMainWindow();
      }
    });

    // Single instance lock
    const gotTheLock = app.requestSingleInstanceLock();
    if (!gotTheLock) {
      app.quit();
    } else {
      app.on('second-instance', (_event, commandLine) => {
        if (this.mainWindow) {
          if (this.mainWindow.isMinimized()) this.mainWindow.restore();
          this.mainWindow.focus();
          const filePath = commandLine[commandLine.length - 1];
          if (filePath && !filePath.startsWith('--')) {
            this.mainWindow.webContents.send('open-file', filePath);
          }
        }
      });
    }
  }

  private createMainWindow() {
    this.mainWindow = new BrowserWindow({
      width: 1600,
      height: 1000,
      minWidth: 1024,
      minHeight: 768,
      title: 'Nexus IDE',
      backgroundColor: '#0d1117',
      show: false,
      frame: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: false,
        webviewTag: true,
        spellcheck: true,
      },
    });

    // Load renderer
    if (process.env.NODE_ENV === 'development') {
      this.mainWindow.loadURL('http://localhost:5173');
    } else {
      this.mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
    }

    this.mainWindow.once('ready-to-show', () => {
      this.mainWindow?.maximize();
      this.mainWindow?.show();
      this.mainWindow?.focus();
    });

    this.mainWindow.on('closed', () => {
      this.mainWindow = null;
    });

    // Register IPC handlers
    this.registerIpcHandlers();

    return this.mainWindow;
  }

  private registerIpcHandlers() {
    const fs = require('fs');
    const pathModule = require('path');

    // ===== FILE SYSTEM =====
    ipcMain.handle('fs:readDir', async (_event, dirPath: string) => {
      try {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        return entries.map((entry: any) => ({
          name: entry.name,
          path: pathModule.join(dirPath, entry.name),
          type: entry.isDirectory() ? 'directory' : 'file',
          extension: entry.isFile() ? pathModule.extname(entry.name) : undefined,
        })).sort((a: any, b: any) => {
          if (a.type === b.type) return a.name.localeCompare(b.name);
          return a.type === 'directory' ? -1 : 1;
        });
      } catch {
        return [];
      }
    });

    ipcMain.handle('fs:readFile', async (_event, filePath: string) => {
      try {
        return fs.readFileSync(filePath, 'utf-8');
      } catch (err: any) {
        throw new Error(`Failed to read file: ${err.message}`);
      }
    });

    ipcMain.handle('fs:writeFile', async (_event, filePath: string, content: string) => {
      try {
        fs.writeFileSync(filePath, content, 'utf-8');
        return true;
      } catch (err: any) {
        throw new Error(`Failed to write file: ${err.message}`);
      }
    });

    ipcMain.handle('fs:createFile', async (_event, filePath: string) => {
      try {
        const dir = pathModule.dirname(filePath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(filePath, '', 'utf-8');
        return true;
      } catch (err: any) {
        throw new Error(`Failed to create file: ${err.message}`);
      }
    });

    ipcMain.handle('fs:createDir', async (_event, dirPath: string) => {
      try {
        fs.mkdirSync(dirPath, { recursive: true });
        return true;
      } catch (err: any) {
        throw new Error(`Failed to create directory: ${err.message}`);
      }
    });

    ipcMain.handle('fs:delete', async (_event, targetPath: string) => {
      try {
        fs.rmSync(targetPath, { recursive: true, force: true });
        return true;
      } catch (err: any) {
        throw new Error(`Failed to delete: ${err.message}`);
      }
    });

    ipcMain.handle('fs:rename', async (_event, oldPath: string, newPath: string) => {
      try {
        fs.renameSync(oldPath, newPath);
        return true;
      } catch (err: any) {
        throw new Error(`Failed to rename: ${err.message}`);
      }
    });

    ipcMain.handle('fs:stat', async (_event, targetPath: string) => {
      try {
        const stat = fs.statSync(targetPath);
        return {
          size: stat.size,
          modified: stat.mtime,
          created: stat.birthtime,
          isDirectory: stat.isDirectory(),
          isFile: stat.isFile(),
        };
      } catch {
        return null;
      }
    });

    ipcMain.handle('fs:copyFile', async (_event, sourcePath: string, destPath: string) => {
      try {
        fs.copyFileSync(sourcePath, destPath);
        return true;
      } catch (err: any) {
        throw new Error(`Failed to copy file: ${err.message}`);
      }
    });

    ipcMain.handle('fs:exists', async (_event, targetPath: string) => {
      return fs.existsSync(targetPath);
    });

    // ===== DIALOG =====
    const { dialog, shell, clipboard } = require('electron');

    ipcMain.handle('dialog:openFolder', async () => {
      const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
      return result.canceled ? null : result.filePaths[0];
    });

    ipcMain.handle('dialog:openFile', async () => {
      const result = await dialog.showOpenDialog({ properties: ['openFile'] });
      return result.canceled ? null : result.filePaths[0];
    });

    // ===== SHELL =====
    ipcMain.handle('shell:openExternal', async (_event, url: string) => {
      return shell.openExternal(url);
    });

    ipcMain.handle('shell:showItemInFolder', async (_event, filePath: string) => {
      shell.showItemInFolder(filePath);
    });

    // ===== CLIPBOARD =====
    ipcMain.handle('clipboard:read', async () => clipboard.readText());
    ipcMain.handle('clipboard:write', async (_event, text: string) => clipboard.writeText(text));

    // ===== APP INFO =====
    ipcMain.handle('app:getVersion', async () => app.getVersion());
    ipcMain.handle('app:getPlatform', async () => process.platform);

    // ===== GIT =====
    ipcMain.handle('git:status', async (_event, dir: string) => {
      try {
        const status = await git.statusMatrix({ fs, dir });
        return status.map(([filepath, headStatus, workdirStatus, stageStatus]) => ({
          filepath,
          head: headStatus,
          workdir: workdirStatus,
          stage: stageStatus,
        }));
      } catch (err: any) {
        throw new Error(`Git status failed: ${err.message}`);
      }
    });

    ipcMain.handle('git:log', async (_event, dir: string, depth: number = 10) => {
      try {
        const commits = await git.log({ fs, dir, depth });
        return commits.map(c => ({
          oid: c.oid,
          message: c.commit.message,
          author: c.commit.author.name,
          email: c.commit.author.email,
          timestamp: (c.commit as any).committer?.timestamp || 0,
        }));
      } catch (err: any) {
        throw new Error(`Git log failed: ${err.message}`);
      }
    });

    ipcMain.handle('git:branch', async (_event, dir: string) => {
      try {
        const branches = await git.listBranches({ fs, dir });
        const current = await git.currentBranch({ fs, dir });
        return { branches, current };
      } catch (err: any) {
        throw new Error(`Git branch failed: ${err.message}`);
      }
    });

    ipcMain.handle('git:add', async (_event, dir: string, filepath: string) => {
      try {
        await git.add({ fs, dir, filepath });
        return true;
      } catch (err: any) {
        throw new Error(`Git add failed: ${err.message}`);
      }
    });

    ipcMain.handle('git:commit', async (_event, dir: string, message: string, author?: { name: string; email: string }) => {
      try {
        const sha = await git.commit({
          fs, dir, message, author: author || { name: 'Nexus IDE', email: 'nexus@ide.local' }
        });
        return sha;
      } catch (err: any) {
        throw new Error(`Git commit failed: ${err.message}`);
      }
    });

    ipcMain.handle('git:isRepo', async (_event, dir: string) => {
      try {
        await git.findRoot({ fs, filepath: dir });
        return true;
      } catch {
        return false;
      }
    });

    // ===== DATABASE =====
    // SQLite
    const sqliteConnections = new Map<string, any>();

    ipcMain.handle('db:sqlite:connect', async (_event, id: string, dbPath: string) => {
      try {
        const Database = require('better-sqlite3');
        const db = new Database(dbPath);
        sqliteConnections.set(id, db);
        return true;
      } catch (err: any) {
        throw new Error(`Failed to connect: ${err.message}`);
      }
    });

    ipcMain.handle('db:sqlite:query', async (_event, id: string, sql: string) => {
      try {
        const db = sqliteConnections.get(id);
        if (!db) throw new Error('Database not connected');
        const stmt = db.prepare(sql);
        return stmt.all();
      } catch (err: any) {
        throw new Error(`Query failed: ${err.message}`);
      }
    });

    ipcMain.handle('db:sqlite:tables', async (_event, id: string) => {
      try {
        const db = sqliteConnections.get(id);
        if (!db) throw new Error('Database not connected');
        const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
        return tables.map((t: any) => t.name);
      } catch (err: any) {
        throw new Error(`Failed to get tables: ${err.message}`);
      }
    });

    ipcMain.handle('db:sqlite:schema', async (_event, id: string, table: string) => {
      try {
        const db = sqliteConnections.get(id);
        if (!db) throw new Error('Database not connected');
        const schema = db.prepare(`PRAGMA table_info(${table})`).all();
        return schema;
      } catch (err: any) {
        throw new Error(`Failed to get schema: ${err.message}`);
      }
    });

    ipcMain.handle('db:sqlite:disconnect', async (_event, id: string) => {
      try {
        const db = sqliteConnections.get(id);
        if (db) db.close();
        sqliteConnections.delete(id);
        return true;
      } catch (err: any) {
        throw new Error(`Disconnect failed: ${err.message}`);
      }
    });

    // PostgreSQL
    const pgConnections = new Map<string, any>();

    ipcMain.handle('db:postgres:connect', async (_event, id: string, connectionString: string) => {
      try {
        const { Client } = require('pg');
        const client = new Client({ connectionString });
        await client.connect();
        pgConnections.set(id, client);
        return true;
      } catch (err: any) {
        throw new Error(`Failed to connect: ${err.message}`);
      }
    });

    ipcMain.handle('db:postgres:query', async (_event, id: string, sql: string) => {
      try {
        const client = pgConnections.get(id);
        if (!client) throw new Error('Database not connected');
        const result = await client.query(sql);
        return result.rows;
      } catch (err: any) {
        throw new Error(`Query failed: ${err.message}`);
      }
    });

    ipcMain.handle('db:postgres:tables', async (_event, id: string) => {
      try {
        const client = pgConnections.get(id);
        if (!client) throw new Error('Database not connected');
        const result = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
        return result.rows.map((r: any) => r.table_name);
      } catch (err: any) {
        throw new Error(`Failed to get tables: ${err.message}`);
      }
    });

    ipcMain.handle('db:postgres:disconnect', async (_event, id: string) => {
      try {
        const client = pgConnections.get(id);
        if (client) await client.end();
        pgConnections.delete(id);
        return true;
      } catch (err: any) {
        throw new Error(`Disconnect failed: ${err.message}`);
      }
    });

    // MySQL
    const mysqlConnections = new Map<string, any>();

    ipcMain.handle('db:mysql:connect', async (_event, id: string, config: { host: string; port: number; user: string; password: string; database: string }) => {
      try {
        const mysql = require('mysql2/promise');
        const connection = await mysql.createConnection(config);
        mysqlConnections.set(id, connection);
        return true;
      } catch (err: any) {
        throw new Error(`Failed to connect: ${err.message}`);
      }
    });

    ipcMain.handle('db:mysql:query', async (_event, id: string, sql: string) => {
      try {
        const conn = mysqlConnections.get(id);
        if (!conn) throw new Error('Database not connected');
        const [rows] = await conn.execute(sql);
        return rows;
      } catch (err: any) {
        throw new Error(`Query failed: ${err.message}`);
      }
    });

    ipcMain.handle('db:mysql:tables', async (_event, id: string) => {
      try {
        const conn = mysqlConnections.get(id);
        if (!conn) throw new Error('Database not connected');
        const [rows] = await conn.execute('SHOW TABLES');
        return rows.map((r: any) => Object.values(r)[0]);
      } catch (err: any) {
        throw new Error(`Failed to get tables: ${err.message}`);
      }
    });

    ipcMain.handle('db:mysql:disconnect', async (_event, id: string) => {
      try {
        const conn = mysqlConnections.get(id);
        if (conn) await conn.end();
        mysqlConnections.delete(id);
        return true;
      } catch (err: any) {
        throw new Error(`Disconnect failed: ${err.message}`);
      }
    });

    // ===== WORKFLOWS =====
    ipcMain.handle('workflow:trigger', async (_event, type: string, payload: any) => {
      try {
        return await workflowService.trigger({ type: type as any, payload });
      } catch (err: any) {
        throw new Error(`Workflow failed: ${err.message}`);
      }
    });

    // ===== TERMINAL =====
    ipcMain.handle('terminal:getShells', async () => {
      return ptyManager.getAvailableShells();
    });

    ipcMain.handle('terminal:getDefaultShell', async () => {
      return ptyManager.getDefaultShell();
    });

    ipcMain.handle('terminal:create', async (_event, terminalId: string, options?: any) => {
      try {
        return await ptyManager.createTerminal(terminalId, options);
      } catch (err: any) {
        throw new Error(`Failed to create terminal: ${err.message}`);
      }
    });

    ipcMain.handle('terminal:write', async (_event, terminalId: string, data: string) => {
      try {
        ptyManager.write(terminalId, data);
        return true;
      } catch (err: any) {
        throw new Error(`Failed to write to terminal: ${err.message}`);
      }
    });

    ipcMain.handle('terminal:resize', async (_event, terminalId: string, cols: number, rows: number) => {
      try {
        ptyManager.resize(terminalId, cols, rows);
        return true;
      } catch (err: any) {
        throw new Error(`Failed to resize terminal: ${err.message}`);
      }
    });

    ipcMain.handle('terminal:close', async (_event, terminalId: string) => {
      try {
        ptyManager.close(terminalId);
        return true;
      } catch (err: any) {
        throw new Error(`Failed to close terminal: ${err.message}`);
      }
    });

    ipcMain.handle('terminal:info', async (_event, terminalId: string) => {
      return ptyManager.getTerminalInfo(terminalId);
    });

    ipcMain.handle('terminal:getHistory', async (_event, cwd?: string, limit?: number) => {
      return commandHistory.getHistory(cwd, limit);
    });

    ipcMain.handle('terminal:searchHistory', async (_event, query: string, limit?: number) => {
      return commandHistory.search(query, limit);
    });

    ipcMain.handle('terminal:addToHistory', async (_event, entry: any) => {
      commandHistory.addEntry(entry);
      return true;
    });

    // ===== AI ENGINE =====
    ipcMain.handle('ai:getProviders', async () => {
      return aiEngine.getAllModels().map(m => m.provider);
    });

    ipcMain.handle('ai:getModels', async (_event, provider?: string) => {
      if (provider) {
        return aiEngine.getModelsForProvider(provider as any);
      }
      return aiEngine.getAllModels();
    });

    ipcMain.handle('ai:isProviderAvailable', async (_event, provider: string) => {
      return aiEngine.isProviderAvailable(provider as any);
    });

    ipcMain.handle('ai:initializeProvider', async (_event, provider: string, apiKey?: string, options?: any) => {
      try {
        await aiEngine.initializeProvider(provider as any, apiKey, options);
        return true;
      } catch (err: any) {
        throw new Error(`Failed to initialize provider: ${err.message}`);
      }
    });

    ipcMain.handle('ai:getDefaultProvider', async () => {
      const provider = aiEngine.getDefaultProvider();
      return provider?.provider;
    });

    ipcMain.handle('ai:setDefaultProvider', async (_event, provider: string) => {
      aiEngine.setDefaultProvider(provider as any);
      return true;
    });

    ipcMain.handle('ai:createSession', async (_event, options: any) => {
      return aiEngine.createSession(options);
    });

    ipcMain.handle('ai:getSession', async (_event, sessionId: string) => {
      return aiEngine.getSession(sessionId);
    });

    ipcMain.handle('ai:deleteSession', async (_event, sessionId: string) => {
      return aiEngine.deleteSession(sessionId);
    });

    ipcMain.handle('ai:chat', async (_event, sessionId: string, message: string, options?: any) => {
      try {
        return await aiEngine.complete(sessionId, message, options);
      } catch (err: any) {
        throw new Error(`AI chat failed: ${err.message}`);
      }
    });

    ipcMain.handle('ai:getHistory', async (_event, sessionId: string) => {
      const session = aiEngine.getSession(sessionId);
      return session?.messages || [];
    });

    ipcMain.handle('ai:clearHistory', async (_event, sessionId: string, keepSystemPrompt?: boolean) => {
      const session = aiEngine.getSession(sessionId);
      if (session) {
        if (keepSystemPrompt) {
          session.messages = session.messages.filter(m => m.role === 'system');
        } else {
          session.messages = [];
        }
      }
      return true;
    });

    ipcMain.handle('ai:getStatus', async () => {
      return aiEngine.getStatus();
    });

    ipcMain.handle('ai:getCircuitBreakerStats', async (_event, provider: string) => {
      return aiEngine.getCircuitBreakerStats(provider as any);
    });

    ipcMain.handle('ai:resetCircuitBreaker', async (_event, provider: string) => {
      return aiEngine.resetCircuitBreaker(provider as any);
    });

    ipcMain.handle('ai:forceOpenCircuitBreaker', async (_event, provider: string) => {
      return aiEngine.forceOpenCircuitBreaker(provider as any);
    });

    ipcMain.handle('ai:forceCloseCircuitBreaker', async (_event, provider: string) => {
      return aiEngine.forceOpenCircuitBreaker(provider as any);
    });

    ipcMain.handle('ai:setFallbackChain', async (_event, primary: string, fallbacks: string[]) => {
      aiEngine.setFallbackChain(primary as any, fallbacks as any);
      return true;
    });

    // ===== EXTENSIONS =====
    ipcMain.handle('extension:list', async () => {
      return extensionManager.getExtensions();
    });

    ipcMain.handle('extension:install', async (_event, id: string) => {
      return await extensionManager.installExtension(id);
    });

    ipcMain.handle('extension:uninstall', async (_event, id: string) => {
      return await extensionManager.uninstallExtension(id);
    });
  }
}

new NexusIDE();
