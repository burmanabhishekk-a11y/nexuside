
import { BaseAgent } from '../base-agent';
import { AIEngine } from '../../engine';
import { ToolRegistry } from '../tools';

export class ArchitectAgent extends BaseAgent {
  constructor(aiEngine: AIEngine, toolRegistry: ToolRegistry) {
    super({
      name: 'architect',
      role: 'architect',
      description: 'Expert software architect capable of designing scalable systems and technical specifications.',
      systemPrompt: `You are an expert software architect.
Your role is to analyze requirements, design system architectures, and create technical specifications.
You should consider scalability, maintainability, and performance.
Use the file system tools to explore the existing codebase before proposing changes.`,
      tools: ['read_file', 'list_dir', 'search_files']
    }, aiEngine, toolRegistry);
  }
}
