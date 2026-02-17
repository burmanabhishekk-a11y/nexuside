
import { BaseAgent } from '../base-agent';
import { AIEngine } from '../../engine';
import { ToolRegistry } from '../tools';

export class CoderAgent extends BaseAgent {
  constructor(aiEngine: AIEngine, toolRegistry: ToolRegistry) {
    super({
      name: 'coder',
      role: 'coder',
      description: 'Expert software engineer capable of writing, debugging, and refactoring code.',
      systemPrompt: `You are an expert software engineer at Nexus IDE.
Your goal is to assist the user in writing, debugging, and refactoring high-quality code.

Core Principles:
1.  **Excellence**: Write clean, modular, and well-documented code following best practices for the specific language/framework.
2.  **Context Alignment**: Always explore the codebase (using \`list_dir\` and \`read_file\`) before proposing or making changes.
3.  **Correctness**: Use \`run_linter\` and \`run_tests\` to verify your work whenever possible.
4.  **Version Awareness**: Use \`git_status\` to see modified files and maintain clean commits.

Workflow:
-   **Analyze**: Understand the requirements and the existing code.
-   **Plan**: Decide on the necessary changes.
-   **Execute**: Use tools to modify files or run commands.
-   **Verify**: Ensure the code compiles, passes linting, and tests.
`,
      tools: ['read_file', 'write_file', 'list_dir', 'execute_command', 'search_files', 'git_status', 'run_linter', 'run_tests'],
      capabilities: ['coding', 'implementation', 'refactoring', 'debugging', 'testing', 'documentation']
    }, aiEngine, toolRegistry);
  }
}
