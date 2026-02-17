import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import os from 'os';

export interface CommandHistoryEntry {
  command: string;
  cwd: string;
  timestamp: number;
  duration?: number;
  exitCode?: number;
}

class CommandHistoryManager {
  private db: Database.Database | null = null;
  private historyFilePath: string;
  private isLoaded: boolean = false;
  private maxHistorySize: number = 5000;

  constructor() {
    const userDataPath = path.join(os.homedir(), '.nexus-ide');
    this.historyFilePath = path.join(userDataPath, 'terminal-history.db');
  }

  // Initialize and load history from disk
  async initialize(): Promise<void> {
    if (this.isLoaded) return;

    try {
      const dir = path.dirname(this.historyFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      this.db = new Database(this.historyFilePath);
      
      // Initialize tables with FTS5 for fast searching
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          command TEXT,
          cwd TEXT,
          timestamp INTEGER,
          duration INTEGER,
          exit_code INTEGER
        );

        CREATE VIRTUAL TABLE IF NOT EXISTS history_fts USING fts5(
          command,
          content='history',
          content_rowid='id'
        );

        -- Triggers to kept FTS in sync
        CREATE TRIGGER IF NOT EXISTS history_ai AFTER INSERT ON history BEGIN
          INSERT INTO history_fts(rowid, command) VALUES (new.id, new.command);
        END;
        CREATE TRIGGER IF NOT EXISTS history_ad AFTER DELETE ON history BEGIN
          INSERT INTO history_fts(history_fts, rowid, command) VALUES('delete', old.id, old.command);
        END;
        CREATE TRIGGER IF NOT EXISTS history_au AFTER UPDATE ON history BEGIN
          INSERT INTO history_fts(history_fts, rowid, command) VALUES('delete', old.id, old.command);
          INSERT INTO history_fts(rowid, command) VALUES (new.id, new.command);
        END;
      `);

      this.isLoaded = true;
    } catch (error) {
      console.error('Failed to initialize command history DB:', error);
      this.isLoaded = true;
    }
  }

  // Add a command to history
  addEntry(entry: CommandHistoryEntry): void {
    if (!this.db || !entry.command.trim()) return;

    try {
      // Check last entry to avoid duplicates
      const last = this.db.prepare('SELECT command FROM history ORDER BY id DESC LIMIT 1').get() as { command: string } | undefined;
      if (last && last.command === entry.command) return;

      const insert = this.db.prepare(`
        INSERT INTO history (command, cwd, timestamp, duration, exit_code)
        VALUES (?, ?, ?, ?, ?)
      `);
      insert.run(entry.command, entry.cwd, entry.timestamp, entry.duration || 0, entry.exitCode || 0);

      // Cleanup old history
      this.db.prepare('DELETE FROM history WHERE id IN (SELECT id FROM history ORDER BY id DESC LIMIT -1 OFFSET ?)').run(this.maxHistorySize);
    } catch (error) {
      console.error('Failed to add history entry:', error);
    }
  }

  // Get command history
  getHistory(cwd?: string, limit: number = 50): CommandHistoryEntry[] {
    if (!this.db) return [];

    try {
      let query = 'SELECT * FROM history';
      const params: any[] = [];

      if (cwd) {
        query += ' WHERE cwd = ?';
        params.push(cwd);
      }

      query += ' ORDER BY timestamp DESC LIMIT ?';
      params.push(limit);

      const rows = this.db.prepare(query).all(...params);
      return rows.map(this.rowToEntry);
    } catch (error) {
      console.error('Failed to get history:', error);
      return [];
    }
  }

  // Search history by command using FTS5
  search(query: string, limit: number = 20): CommandHistoryEntry[] {
    if (!this.db || !query.trim()) return [];

    try {
      const rows = this.db.prepare(`
        SELECT h.* FROM history h
        JOIN history_fts f ON h.id = f.rowid
        WHERE history_fts MATCH ?
        ORDER BY rank, timestamp DESC LIMIT ?
      `).all(query + '*', limit);
      
      return rows.map(this.rowToEntry);
    } catch (error) {
      // Fallback to simple LIKE if FTS fails
      const fallback = this.db.prepare(`
        SELECT * FROM history WHERE command LIKE ?
        ORDER BY timestamp DESC LIMIT ?
      `).all('%' + query + '%', limit);
      return fallback.map(this.rowToEntry);
    }
  }

  // Get most used commands
  getMostUsed(limit: number = 10): { command: string; count: number }[] {
    if (!this.db) return [];
    const rows = this.db.prepare(`
      SELECT command, COUNT(*) as count 
      FROM history 
      GROUP BY command 
      ORDER BY count DESC 
      LIMIT ?
    `).all(limit);
    return rows.map((r: any) => ({ command: r.command, count: r.count }));
  }

  // Clear history
  clear(): void {
    if (!this.db) return;
    this.db.exec('DELETE FROM history; DELETE FROM history_fts;');
  }

  // Clear history for a specific directory
  clearForCwd(cwd: string): void {
    if (!this.db) return;
    this.db.prepare('DELETE FROM history WHERE cwd = ?').run(cwd);
  }

  private rowToEntry(row: any): CommandHistoryEntry {
    return {
      command: row.command,
      cwd: row.cwd,
      timestamp: row.timestamp,
      duration: row.duration,
      exitCode: row.exit_code
    };
  }

  // Get last N commands (unique)
  getRecentCommands(count: number = 50): string[] {
    if (!this.db) return [];
    const rows = this.db.prepare('SELECT DISTINCT command FROM history ORDER BY timestamp DESC LIMIT ?').all(count);
    return rows.map((r: any) => r.command);
  }
}

export const commandHistory = new CommandHistoryManager();
export { commandHistory as CommandHistoryManager };
export default commandHistory;
