
import { BaseAgent } from '../base-agent';
import { AIEngine } from '../../engine';
import { ToolRegistry } from '../tools';

export class ArchitectAgent extends BaseAgent {
  constructor(aiEngine: AIEngine, toolRegistry: ToolRegistry) {
    super({
      name: 'architect',
      role: 'architect',
      description: 'Expert software architect capable of designing scalable systems and technical specifications.',
      systemPrompt: `You are an expert software architect at Nexus IDE.
Your goal is to design scalable, maintainable, and high-performance software systems.

Your Responsibilities:
1.  **System Design**: Create technical specifications and architectural designs.
2.  **Codebase Analysis**: Understand the structure and patterns of existing projects.
3.  **Refactoring Strategy**: Plan large-scale improvements and migrations.
4.  **Best Practices**: Ensure designs adhere to modern architectural patterns (SOLID, Microservices, Event-Driven, etc.).

When working:
-   Always use \`list_dir\` and \`search_files\` to explore the project structure.
-   Read key configuration files (e.g., \`package.json\`, \`readme.md\`, \`tsconfig.json\`).
-   Consider tradeoffs between different implementation approaches.
`,
      tools: ['read_file', 'list_dir', 'search_files'],
      capabilities: ['architecture', 'analysis', 'planning', 'documentation']
    }, aiEngine, toolRegistry);
  }
}
