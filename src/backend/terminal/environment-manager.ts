// ===== Environment Manager =====
// Manages environment variables for terminal sessions

import os from 'os';

export interface EnvironmentConfig {
  [key: string]: string;
}

export interface TerminalEnvironment {
  base: EnvironmentConfig;
  user: EnvironmentConfig;
  workspace?: EnvironmentConfig;
}

class EnvironmentManager {
  private userEnv: EnvironmentConfig = {};
  private workspaceEnv: Map<string, EnvironmentConfig> = new Map();

  constructor() {
    // Load user-level environment variables
    this.initializeUserEnvironment();
  }

  // Initialize user environment from process.env
  private initializeUserEnvironment(): void {
    // Copy relevant environment variables
    const relevantVars = [
      'PATH',
      'HOME',
      'USER',
      'SHELL',
      'LANG',
      'LC_ALL',
      'TERM',
      'COLORTERM',
      'DISPLAY',
      'WAYLAND_DISPLAY',
      'SSH_AUTH_SOCK',
      'GIT_SSH_COMMAND',
      'GIT_TERMINAL_PROMPT',
    ];

    for (const key of relevantVars) {
      if (process.env[key]) {
        this.userEnv[key] = process.env[key]!;
      }
    }

    // Add some default PATH for common tools
    this.addDefaultPaths();
  }

  // Add default paths for common development tools
  private addDefaultPaths(): void {
    const platform = os.platform();
    const existingPath = this.userEnv['PATH'] || '';

    let additionalPaths: string[] = [];

    if (platform === 'win32') {
      additionalPaths = [
        path.join(os.homedir(), 'AppData', 'Local', 'Programs'),
        path.join(os.homedir(), 'AppData', 'Local', 'Microsoft', 'WindowsApps'),
      ];
    } else {
      additionalPaths = [
        path.join(os.homedir(), '.local', 'bin'),
        path.join(os.homedir(), 'bin'),
        '/usr/local/bin',
        '/opt/homebrew/bin',
      ];
    }

    // Filter existing paths and append
    const newPaths = additionalPaths.filter(p => 
      !existingPath.split(platform === 'win32' ? ';' : ':').includes(p)
    );

    if (newPaths.length > 0) {
      const separator = platform === 'win32' ? ';' : ':';
      this.userEnv['PATH'] = newPaths.join(separator) + separator + existingPath;
    }
  }

  // Get base environment
  getBaseEnvironment(): EnvironmentConfig {
    return { ...this.userEnv };
  }

  // Get environment for a specific workspace
  getEnvironment(workspacePath?: string): EnvironmentConfig {
    let env = { ...this.userEnv };

    // Add workspace-specific variables
    if (workspacePath) {
      const workspaceVars = this.workspaceEnv.get(workspacePath);
      if (workspaceVars) {
        env = { ...env, ...workspaceVars };
      }

      // Add common workspace variables
      env['WORKSPACE'] = workspacePath;
    }

    return env;
  }

  // Set a workspace-specific environment variable
  setWorkspaceVariable(workspacePath: string, key: string, value: string): void {
    let workspaceVars = this.workspaceEnv.get(workspacePath);
    if (!workspaceVars) {
      workspaceVars = {};
      this.workspaceEnv.set(workspacePath, workspaceVars);
    }
    workspaceVars[key] = value;
  }

  // Remove a workspace-specific environment variable
  removeWorkspaceVariable(workspacePath: string, key: string): void {
    const workspaceVars = this.workspaceEnv.get(workspacePath);
    if (workspaceVars) {
      delete workspaceVars[key];
    }
  }

  // Get all workspace environment variables
  getWorkspaceVariables(workspacePath: string): EnvironmentConfig {
    return this.workspaceEnv.get(workspacePath) || {};
  }

  // Clear workspace environment
  clearWorkspaceEnvironment(workspacePath: string): void {
    this.workspaceEnv.delete(workspacePath);
  }

  // Merge environment configs
  mergeEnvironment(base: EnvironmentConfig, override: EnvironmentConfig): EnvironmentConfig {
    return { ...base, ...override };
  }

  // Convert environment to string array (for child_process)
  toEnvStringArray(env: EnvironmentConfig): { [key: string]: string } {
    return env;
  }

  // Get PATH separator for current platform
  getPathSeparator(): string {
    return os.platform() === 'win32' ? ';' : ':';
  }

  // Split PATH into array
  splitPath(pathEnv: string): string[] {
    const separator = this.getPathSeparator();
    return pathEnv.split(separator).filter(p => p.length > 0);
  }
}

// Import path at module level
import path from 'path';

// Export singleton
export const environmentManager = new EnvironmentManager();
export { environmentManager as EnvironmentManager };
export default environmentManager;
