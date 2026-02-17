
import { tool as fileToolInstance, terminalTool as terminalToolInstance, gitTool as gitToolInstance, searchTool as searchToolInstance, linterTool as linterToolInstance, testRunnerTool as testRunnerToolInstance } from './file-tool';

export interface Tool {
  name: string;
  description: string;
  schema: Record<string, any>; // JSON Schema for arguments
  execute(args: any): Promise<any>;
}

export class ToolRegistry {
  private tools: Map<string, Tool> = new Map();

  register(tool: Tool) {
    this.tools.set(tool.name, tool);
  }

  get(name: string): Tool | undefined {
    return this.tools.get(name);
  }

  getAll(): Tool[] {
    return Array.from(this.tools.values());
  }
  
  getToolsAsJsonSchema(): any[] {
      return this.getAll().map(tool => ({
          type: 'function',
          function: {
              name: tool.name,
              description: tool.description,
              parameters: tool.schema
          }
      }));
  }
}

// ===== File Tools =====

export const readFileTool: Tool = {
    name: 'read_file',
    description: 'Read the contents of a file',
    schema: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Absolute path to the file' }
        },
        required: ['path']
    },
    execute: async ({ path }) => fileToolInstance.readFile(path)
};

export const writeFileTool: Tool = {
    name: 'write_file',
    description: 'Write content to a file',
    schema: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Absolute path to the file' },
            content: { type: 'string', description: 'Content to write' }
        },
        required: ['path', 'content']
    },
    execute: async ({ path, content }) => fileToolInstance.writeFile(path, content)
};

export const listDirTool: Tool = {
    name: 'list_dir',
    description: 'List contents of a directory',
    schema: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Absolute path to the directory' }
        },
        required: ['path']
    },
    execute: async ({ path }) => fileToolInstance.listDirectory(path)
};

// ===== Terminal Tools =====

export const executeCommandTool: Tool = {
    name: 'execute_command',
    description: 'Execute a shell command',
    schema: {
        type: 'object',
        properties: {
            command: { type: 'string', description: 'Command to execute' },
            cwd: { type: 'string', description: 'Current working directory' }
        },
        required: ['command']
    },
    execute: async ({ command, cwd }) => terminalToolInstance.execute(command, cwd)
};

// ===== Search Tools =====

export const searchFilesTool: Tool = {
    name: 'search_files',
    description: 'Search for files matching a pattern',
    schema: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Root directory to search in' },
            pattern: { type: 'string', description: 'Pattern to search for' }
        },
        required: ['path', 'pattern']
    },
    execute: async ({ path, pattern }) => searchToolInstance.find(path, pattern)
};

// ===== Git Tools =====

export const gitStatusTool: Tool = {
    name: 'git_status',
    description: 'Get git status of a repository',
    schema: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Path to git repository' }
        },
        required: ['path']
    },
    execute: async ({ path }) => gitToolInstance.status(path)
};

// ===== Linter Tools =====

export const runLinterTool: Tool = {
    name: 'run_linter',
    description: 'Run linter on a directory',
    schema: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Directory path' },
            tool: { type: 'string', description: 'Linter tool name (eslint, prettier)' }
        },
        required: ['path', 'tool']
    },
    execute: async ({ path: dirPath, tool }) => {
        if (tool === 'eslint') return linterToolInstance.runESLint(dirPath);
        if (tool === 'prettier') return linterToolInstance.runPrettier(dirPath);
        return linterToolInstance.runLinter(tool, dirPath);
    }
};

// ===== Test Tools =====

export const runTestsTool: Tool = {
    name: 'run_tests',
    description: 'Run tests in a directory',
    schema: {
        type: 'object',
        properties: {
            path: { type: 'string', description: 'Directory path' },
            tool: { type: 'string', description: 'Test tool (vitest, jest)' }
        },
        required: ['path', 'tool']
    },
    execute: async ({ path: dirPath, tool }) => {
        if (tool === 'vitest') return testRunnerToolInstance.runVitest(dirPath);
        if (tool === 'jest') return testRunnerToolInstance.runJest(dirPath);
        return testRunnerToolInstance.runTests(tool, dirPath);
    }
};

export const toolRegistry = new ToolRegistry();
toolRegistry.register(readFileTool);
toolRegistry.register(writeFileTool);
toolRegistry.register(listDirTool);
toolRegistry.register(executeCommandTool);
toolRegistry.register(searchFilesTool);
toolRegistry.register(gitStatusTool);
toolRegistry.register(runLinterTool);
toolRegistry.register(runTestsTool);
