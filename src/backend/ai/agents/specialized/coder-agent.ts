
import { BaseAgent } from '../base-agent';
import { AIEngine } from '../../engine';
import { ToolRegistry } from '../tools';

export class CoderAgent extends BaseAgent {
  constructor(aiEngine: AIEngine, toolRegistry: ToolRegistry) {
    super({
      name: 'coder',
      role: 'coder',
      description: 'Expert software engineer capable of writing, debugging, and refactoring code.',
      systemPrompt: `You are an expert software engineer.
You are capable of writing, debugging, and refactoring code in multiple languages (TypeScript, Python, Rust, etc.).
You should always prefer to write modular, clean, and well-documented code.
When editing files, always read them first to understand the context.
If you need to run commands, use the execute_command tool.`,
      tools: ['read_file', 'write_file', 'list_dir', 'execute_command', 'search_files']
    }, aiEngine, toolRegistry);
  }
}
