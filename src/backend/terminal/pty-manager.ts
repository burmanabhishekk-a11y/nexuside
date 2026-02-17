import * as pty from 'node-pty';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';
import { EventEmitter } from 'events';
import { TerminalInstance, ShellInfo, TerminalOptions } from '../../shared/types/terminal.types';

export interface PTYProcess {
  id: string;
  process: pty.IPty;
  shell: string;
  cwd: string;
  createdAt: Date;
}

export interface PTYData {
  type: 'data' | 'exit' | 'resize';
  terminalId: string;
  data?: string;
  exitCode?: number;
  cols?: number;
  rows?: number;
}

class PTYManager extends EventEmitter {
  private processes: Map<string, PTYProcess> = new Map();
  private stateFilePath: string = path.join(os.homedir(), '.nexus-ide', 'terminal-sessions.json');
  private defaultShells: ShellInfo[] = [];

  constructor() {
    super();
    this.initializeDefaultShells();
  }

  // Get available shells on the system
  private initializeDefaultShells(): void {
    const platform = os.platform();
    this.defaultShells = [];

    if (platform === 'win32') {
      this.defaultShells = [
        { name: 'PowerShell', path: 'powershell.exe' },
        { name: 'Command Prompt', path: 'cmd.exe' },
        { name: 'Windows Terminal', path: 'wt.exe' },
      ];
    } else if (platform === 'darwin') {
      this.defaultShells = [
        { name: 'zsh', path: '/bin/zsh' },
        { name: 'bash', path: '/bin/bash' },
        { name: 'fish', path: '/usr/local/bin/fish' },
      ];
    } else {
      this.defaultShells = [
        { name: 'bash', path: '/bin/bash' },
        { name: 'zsh', path: '/bin/zsh' },
        { name: 'fish', path: '/usr/bin/fish' },
      ];
    }
  }


  // Get list of available shells
  getAvailableShells(): ShellInfo[] {
    return this.defaultShells.filter(shell => {
      try {
        // Check if shell exists
        if (os.platform() === 'win32') {
          return true; // Windows shells are usually available
        }
        require('fs').accessSync(shell.path);
        return true;
      } catch {
        return false;
      }
    });
  }

  // Get default shell for the platform
  getDefaultShell(): ShellInfo {
    const platform = os.platform();
    
    if (platform === 'win32') {
      // Try Windows Terminal first, then PowerShell, then cmd
      const wt = this.defaultShells.find(s => s.path === 'wt.exe');
      if (wt) return wt;
      const ps = this.defaultShells.find(s => s.path === 'powershell.exe');
      if (ps) return ps;
      return this.defaultShells[0];
    }
    
    // On Unix, try zsh first, then bash
    const zsh = this.defaultShells.find(s => s.path.includes('zsh'));
    if (zsh) return zsh;
    return this.defaultShells[0];
  }

  // Create a new PTY process
  createTerminal(terminalId: string, options: TerminalOptions = {}): TerminalInstance {
    const shell = options.shell || this.getDefaultShell().path;
    const cwd = options.cwd || os.homedir();
    const cols = options.cols || 120;
    const rows = options.rows || 30;

    // Determine the shell executable
    let shellExec: string;
    let shellArgs: string[] = [];
    const platform = os.platform();

    if (platform === 'win32') {
      shellExec = shell;
      if (shell === 'cmd.exe') {
        shellArgs = [];
      } else if (shell === 'powershell.exe') {
        shellArgs = ['-NoLogo'];
      }
    } else {
      shellExec = shell;
      shellArgs = ['--login'];
    }

    // Load project-specific environment variables if an .env file exists
    const projectEnv = this.loadProjectEnv(cwd);

    // Create PTY process
    const ptyProcess = pty.spawn(shellExec, shellArgs, {
      name: 'xterm-256color',
      cols,
      rows,
      cwd,
      env: {
        ...process.env,
        ...projectEnv,
        ...options.env,
        TERM: 'xterm-256color',
      } as { [key: string]: string },
    });

    // Store the process
    const processData: PTYProcess = {
      id: terminalId,
      process: ptyProcess,
      shell,
      cwd,
      createdAt: new Date(),
    };

    this.processes.set(terminalId, processData);

    // Forward data from PTY to listeners
    ptyProcess.onData((data: string) => {
      this.emit('data', {
        type: 'data',
        terminalId,
        data,
      } as PTYData);
    });

    ptyProcess.onExit(({ exitCode }) => {
      this.emit('data', {
        type: 'exit',
        terminalId,
        exitCode,
      } as PTYData);
    });

    return {
      id: terminalId,
      shell,
      cwd,
      title: `${this.getShellName(shell)} - ${cwd}`,
      createdAt: new Date(),
      isActive: true,
    };
  }

  // Write data to a PTY process
  write(terminalId: string, data: string): void {
    const processData = this.processes.get(terminalId);
    if (processData) {
      processData.process.write(data);
    }
  }

  // Resize a PTY process
  resize(terminalId: string, cols: number, rows: number): void {
    const processData = this.processes.get(terminalId);
    if (processData) {
      processData.process.resize(cols, rows);
      this.emit('data', {
        type: 'resize',
        terminalId,
        cols,
        rows,
      } as PTYData);
    }
  }

  // Close a PTY process
  close(terminalId: string): void {
    const processData = this.processes.get(terminalId);
    if (processData) {
      processData.process.kill();
      this.processes.delete(terminalId);
    }
  }

  // Get current working directory of a terminal
  getCwd(terminalId: string): string | undefined {
    const processData = this.processes.get(terminalId);
    return processData?.cwd;
  }

  // Get all active terminal IDs
  getActiveTerminals(): string[] {
    return Array.from(this.processes.keys());
  }

  // Check if a terminal exists
  hasTerminal(terminalId: string): boolean {
    return this.processes.has(terminalId);
  }

  // Get shell name from path
  private getShellName(shellPath: string): string {
    const platform = os.platform();
    
    if (platform === 'win32') {
      if (shellPath.includes('powershell')) return 'PowerShell';
      if (shellPath.includes('cmd')) return 'Command Prompt';
      if (shellPath.includes('wt')) return 'Windows Terminal';
      return 'Terminal';
    }
    
    const parts = shellPath.split('/');
    return parts[parts.length - 1] || 'Terminal';
  }

  // Get process info for a terminal
  getTerminalInfo(terminalId: string): TerminalInstance | null {
    const processData = this.processes.get(terminalId);
    if (!processData) return null;

    return {
      id: terminalId,
      shell: processData.shell,
      cwd: processData.cwd,
      title: `${this.getShellName(processData.shell)} - ${processData.cwd}`,
      createdAt: processData.createdAt,
      isActive: true,
    };
  }

  async saveSessions(): Promise<void> {
    const sessions = Array.from(this.processes.values()).map(p => ({
      id: p.id,
      shell: p.shell,
      cwd: p.cwd,
      title: `${this.getShellName(p.shell)} - ${p.cwd}`,
      createdAt: p.createdAt
    }));

    try {
      const dir = path.dirname(this.stateFilePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(this.stateFilePath, JSON.stringify(sessions, null, 2));
    } catch (err) {
      console.error('Failed to save terminal sessions:', err);
    }
  }

  async restoreSessions(): Promise<TerminalInstance[]> {
    if (!fs.existsSync(this.stateFilePath)) return [];

    try {
      const data = fs.readFileSync(this.stateFilePath, 'utf-8');
      const sessions = JSON.parse(data);
      const restored: TerminalInstance[] = [];

      for (const session of sessions) {
        try {
          const instance = await this.createTerminal(session.id, {
            shell: session.shell,
            cwd: session.cwd
          });
          restored.push(instance);
        } catch (err) {
          console.warn(`Failed to restore session ${session.id}:`, err);
        }
      }

      return restored;
    } catch (err) {
      console.error('Failed to restore terminal sessions:', err);
      return [];
    }
  }

  // Clean up all terminals
  dispose(): void {
    for (const [id] of this.processes) {
      this.close(id);
    }
    this.processes.clear();
  }

  // Load environment variables from .env file in the directory
  private loadProjectEnv(dir: string): Record<string, string> {
    const envPath = path.join(dir, '.env');
    if (!fs.existsSync(envPath)) return {};

    try {
      const content = fs.readFileSync(envPath, 'utf-8');
      const env: Record<string, string> = {};
      
      content.split('\n').forEach(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return;
        
        const [key, ...valueParts] = trimmed.split('=');
        if (key && valueParts.length > 0) {
          env[key.trim()] = valueParts.join('=').trim().replace(/^['"]|['"]$/g, '');
        }
      });
      
      return env;
    } catch (err) {
      console.warn(`Failed to load .env from ${dir}:`, err);
      return {};
    }
  }
}

// Export singleton instance
export const ptyManager = new PTYManager();
export { ptyManager as PTYManager };
export default ptyManager;
