// ===== PTY Manager - Terminal Backend =====
// Manages pseudo-terminal processes for the integrated terminal

import * as pty from 'node-pty';
import * as os from 'os';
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
  private eventEmitter: pty.IPty | null = null;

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

  private defaultShells: ShellInfo[] = [];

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

    // Create PTY process
    const ptyProcess = pty.spawn(shellExec, shellArgs, {
      name: 'xterm-256color',
      cols,
      rows,
      cwd,
      env: {
        ...process.env,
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

  // Clean up all terminals
  dispose(): void {
    for (const [id] of this.processes) {
      this.close(id);
    }
    this.processes.clear();
  }
}

// Export singleton instance
export const ptyManager = new PTYManager();
export { ptyManager as PTYManager };
export default ptyManager;
