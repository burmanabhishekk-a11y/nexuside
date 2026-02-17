
// ===== Agent Tools Index & Registry =====

import { tool as fileToolInstance } from './file-tool';
import { terminalTool as terminalToolInstance } from './file-tool'; // Re-using file-tool.ts exports as they were in same file
import { searchTool as searchToolInstance } from './file-tool';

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

// Wrappers for existing tools to make them compatible with Agent Tool Interface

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

export const toolRegistry = new ToolRegistry();
toolRegistry.register(readFileTool);
toolRegistry.register(writeFileTool);
toolRegistry.register(listDirTool);
toolRegistry.register(executeCommandTool);
toolRegistry.register(searchFilesTool);
