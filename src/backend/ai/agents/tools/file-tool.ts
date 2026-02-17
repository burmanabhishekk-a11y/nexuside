// ===== Agent Tools =====
// Tools that AI agents can use to interact with the system

import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface ToolResult {
  success: boolean;
  data?: any;
  error?: string;
}

// ===== File Tool =====
export class FileTool {
  async readFile(filePath: string): Promise<ToolResult> {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      return { success: true, data: content };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async writeFile(filePath: string, content: string): Promise<ToolResult> {
    try {
      // Ensure directory exists
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, content, 'utf-8');
      return { success: true, data: { filePath, size: content.length } };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async deleteFile(filePath: string): Promise<ToolResult> {
    try {
      fs.unlinkSync(filePath);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async listDirectory(dirPath: string): Promise<ToolResult> {
    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      const files = entries.map(entry => ({
        name: entry.name,
        isDirectory: entry.isDirectory(),
        isFile: entry.isFile(),
        path: path.join(dirPath, entry.name),
      }));
      return { success: true, data: files };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async createDirectory(dirPath: string): Promise<ToolResult> {
    try {
      fs.mkdirSync(dirPath, { recursive: true });
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async fileExists(filePath: string): Promise<ToolResult> {
    try {
      const exists = fs.existsSync(filePath);
      return { success: true, data: exists };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async getFileStats(filePath: string): Promise<ToolResult> {
    try {
      const stats = fs.statSync(filePath);
      return { 
        success: true, 
        data: {
          size: stats.size,
          created: stats.birthtime,
          modified: stats.mtime,
          isDirectory: stats.isDirectory(),
          isFile: stats.isFile(),
        }
      };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async searchFiles(dirPath: string, pattern: string): Promise<ToolResult> {
    try {
      const results: string[] = [];
      
      const search = (dir: string) => {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
            search(fullPath);
          } else if (entry.isFile() && entry.name.includes(pattern)) {
            results.push(fullPath);
          }
        }
      };
      
      search(dirPath);
      return { success: true, data: results };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}

// ===== Terminal Tool =====
export class TerminalTool {
  async execute(command: string, cwd?: string): Promise<ToolResult> {
    try {
      const { stdout, stderr } = await execAsync(command, { 
        cwd: cwd || process.cwd(),
        maxBuffer: 10 * 1024 * 1024, // 10MB
      });
      
      return { 
        success: true, 
        data: { stdout, stderr, exitCode: 0 } 
      };
    } catch (error: any) {
      return { 
        success: false, 
        error: error.message,
        data: { stdout: error.stdout, stderr: error.stderr, exitCode: error.code }
      };
    }
  }

  async getWorkingDirectory(): Promise<ToolResult> {
    return { success: true, data: process.cwd() };
  }
}

// ===== Git Tool =====
export class GitTool {
  async status(dirPath: string): Promise<ToolResult> {
    try {
      const { stdout } = await execAsync('git status --porcelain', { cwd: dirPath });
      const files = stdout.split('\n').filter(line => line.trim()).map(line => ({
        status: line.substring(0, 2).trim(),
        file: line.substring(3).trim(),
      }));
      return { success: true, data: files };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async diff(dirPath: string, filePath?: string): Promise<ToolResult> {
    try {
      const command = filePath ? `git diff ${filePath}` : 'git diff';
      const { stdout } = await execAsync(command, { cwd: dirPath });
      return { success: true, data: stdout };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async log(dirPath: string, limit: number = 10): Promise<ToolResult> {
    try {
      const { stdout } = await execAsync(`git log --oneline -n ${limit}`, { cwd: dirPath });
      const commits = stdout.split('\n').filter(line => line.trim());
      return { success: true, data: commits };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async branch(dirPath: string): Promise<ToolResult> {
    try {
      const { stdout } = await execAsync('git branch -a', { cwd: dirPath });
      const branches = stdout.split('\n').map(b => b.trim()).filter(b => b);
      return { success: true, data: branches };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}

// ===== Search Tool =====
export class SearchTool {
  async grep(pattern: string, dirPath: string, options?: { extensions?: string[], exclude?: string[] }): Promise<ToolResult> {
    try {
      let command = `grep -r "${pattern}" "${dirPath}" --line-number`;
      
      if (options?.extensions?.length) {
        command += ` --include="*.${options.extensions.join(' --include="*.')}"`;
      }
      
      if (options?.exclude?.length) {
        for (const ex of options.exclude) {
          command += ` --exclude-dir=${ex}`;
        }
      }
      
      const { stdout } = await execAsync(command, { maxBuffer: 10 * 1024 * 1024 });
      const lines = stdout.split('\n').filter(line => line.trim());
      
      return { success: true, data: lines };
    } catch (error: any) {
      // grep returns error if no matches found
      if (error.code === 1) {
        return { success: true, data: [] };
      }
      return { success: false, error: error.message };
    }
  }

  async find(dirPath: string, pattern: string): Promise<ToolResult> {
    try {
      const { stdout } = await execAsync(`find "${dirPath}" -name "*${pattern}*" -type f`);
      const files = stdout.split('\n').filter(line => line.trim());
      return { success: true, data: files };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}

// ===== Linter Tool =====
export class LinterTool {
  async runLinter(tool: string, dirPath: string): Promise<ToolResult> {
    try {
      const { stdout, stderr } = await execAsync(`npx ${tool}`, { 
        cwd: dirPath,
        maxBuffer: 10 * 1024 * 1024 
      });
      return { success: true, data: { stdout, stderr } };
    } catch (error: any) {
      return { success: false, error: error.message, data: { stdout: error.stdout, stderr: error.stderr } };
    }
  }

  async runESLint(dirPath: string): Promise<ToolResult> {
    return this.runLinter('eslint .', dirPath);
  }

  async runPrettier(dirPath: string): Promise<ToolResult> {
    return this.runLinter('prettier --check .', dirPath);
  }
}

// ===== Test Runner Tool =====
export class TestRunnerTool {
  async runTests(tool: string, dirPath: string, options?: { coverage?: boolean }): Promise<ToolResult> {
    try {
      let command = `npx ${tool}`;
      
      if (options?.coverage) {
        command += ' --coverage';
      }
      
      const { stdout, stderr } = await execAsync(command, { 
        cwd: dirPath,
        maxBuffer: 20 * 1024 * 1024,
        env: { ...process.env, CI: 'true' }
      });
      
      return { success: true, data: { stdout, stderr } };
    } catch (error: any) {
      return { success: false, error: error.message, data: { stdout: error.stdout, stderr: error.stderr } };
    }
  }

  async runVitest(dirPath: string, options?: { coverage?: boolean }): Promise<ToolResult> {
    return this.runTests('vitest run', dirPath, options);
  }

  async runJest(dirPath: string, options?: { coverage?: boolean }): Promise<ToolResult> {
    return this.runTests('jest', dirPath, options);
  }
}

// ===== Docker Tool =====
export class DockerTool {
  async listContainers(): Promise<ToolResult> {
    try {
      const { stdout } = await execAsync('docker ps -a --format "{{.ID}}|{{.Names}}|{{.Status}}|{{.Image}}"');
      const containers = stdout.split('\n').filter(line => line.trim()).map(line => {
        const [id, name, status, image] = line.split('|');
        return { id, name, status, image };
      });
      return { success: true, data: containers };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async listImages(): Promise<ToolResult> {
    try {
      const { stdout } = await execAsync('docker images --format "{{.ID}}|{{.Repository}}|{{.Tag}}|{{.Size}}"');
      const images = stdout.split('\n').filter(line => line.trim()).map(line => {
        const [id, repository, tag, size] = line.split('|');
        return { id, repository, tag, size };
      });
      return { success: true, data: images };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async runContainer(image: string, options?: { name?: string; detach?: boolean; ports?: string[] }): Promise<ToolResult> {
    try {
      let command = `docker run`;
      
      if (options?.detach) command += ' -d';
      if (options?.name) command += ` --name ${options.name}`;
      if (options?.ports?.length) {
        for (const port of options.ports) {
          command += ` -p ${port}`;
        }
      }
      
      command += ` ${image}`;
      
      const { stdout } = await execAsync(command);
      return { success: true, data: { containerId: stdout.trim() } };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}

// Export all tools
export const fileTool = new FileTool();
export const tool = fileTool; // Alias for compatibility
export const terminalTool = new TerminalTool();
export const gitTool = new GitTool();
export const searchTool = new SearchTool();
export const linterTool = new LinterTool();
export const testRunnerTool = new TestRunnerTool();
export const dockerTool = new DockerTool();
