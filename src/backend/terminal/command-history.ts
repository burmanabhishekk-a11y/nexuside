// ===== Command History Manager =====
// Stores and manages terminal command history

import fs from 'fs';
import path from 'path';
import os from 'os';

export interface CommandHistoryEntry {
  command: string;
  cwd: string;
  timestamp: number;
  duration?: number;
  exitCode?: number;
}

class CommandHistoryManager {
  private history: CommandHistoryEntry[] = [];
  private maxHistorySize: number = 1000;
  private historyFilePath: string;
  private isLoaded: boolean = false;

  constructor() {
    const userDataPath = os.homedir();
    this.historyFilePath = path.join(userDataPath, '.nexus-ide', 'command-history.json');
  }

  // Initialize and load history from disk
  async initialize(): Promise<void> {
    if (this.isLoaded) return;

    try {
      // Ensure directory exists
      const dir = path.dirname(this.historyFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Load existing history
      if (fs.existsSync(this.historyFilePath)) {
        const data = fs.readFileSync(this.historyFilePath, 'utf-8');
        const parsed = JSON.parse(data);
        this.history = parsed.slice(-this.maxHistorySize);
      }
      this.isLoaded = true;
    } catch (error) {
      console.error('Failed to load command history:', error);
      this.history = [];
      this.isLoaded = true;
    }
  }

  // Add a command to history
  addEntry(entry: CommandHistoryEntry): void {
    // Don't add empty commands
    if (!entry.command.trim()) return;

    // Don't add duplicate consecutive commands
    if (this.history.length > 0 && 
        this.history[this.history.length - 1].command === entry.command) {
      return;
    }

    this.history.push(entry);

    // Trim history if it exceeds max size
    if (this.history.length > this.maxHistorySize) {
      this.history = this.history.slice(-this.maxHistorySize);
    }

    // Save to disk
    this.saveToDisk();
  }

  // Get command history
  getHistory(cwd?: string, limit: number = 50): CommandHistoryEntry[] {
    let filtered = this.history;

    // Filter by cwd if provided
    if (cwd) {
      filtered = filtered.filter(entry => entry.cwd === cwd);
    }

    // Return most recent commands
    return filtered.slice(-limit);
  }

  // Search history by command
  search(query: string, limit: number = 20): CommandHistoryEntry[] {
    const lowerQuery = query.toLowerCase();
    return this.history
      .filter(entry => entry.command.toLowerCase().includes(lowerQuery))
      .slice(-limit);
  }

  // Get most used commands
  getMostUsed(limit: number = 10): { command: string; count: number }[] {
    const commandCounts = new Map<string, number>();

    for (const entry of this.history) {
      const count = commandCounts.get(entry.command) || 0;
      commandCounts.set(entry.command, count + 1);
    }

    return Array.from(commandCounts.entries())
      .map(([command, count]) => ({ command, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  // Clear history
  clear(): void {
    this.history = [];
    this.saveToDisk();
  }

  // Clear history for a specific directory
  clearForCwd(cwd: string): void {
    this.history = this.history.filter(entry => entry.cwd !== cwd);
    this.saveToDisk();
  }

  // Get unique working directories from history
  getUniqueCwd(): string[] {
    const cwdSet = new Set<string>();
    for (const entry of this.history) {
      cwdSet.add(entry.cwd);
    }
    return Array.from(cwdSet);
  }

  // Save history to disk
  private saveToDisk(): void {
    try {
      const dir = path.dirname(this.historyFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.historyFilePath, JSON.stringify(this.history, null, 2));
    } catch (error) {
      console.error('Failed to save command history:', error);
    }
  }

  // Get last N commands (for arrow key navigation)
  getRecentCommands(count: number = 50): string[] {
    const commands: string[] = [];
    for (let i = this.history.length - 1; i >= 0 && commands.length < count; i--) {
      const cmd = this.history[i].command;
      if (!commands.includes(cmd)) {
        commands.push(cmd);
      }
    }
    return commands;
  }
}

// Export singleton
export const commandHistory = new CommandHistoryManager();
export { commandHistory as CommandHistoryManager };
export default commandHistory;
