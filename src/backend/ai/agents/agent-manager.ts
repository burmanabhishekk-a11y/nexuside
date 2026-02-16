// ===== Agent Manager =====
// Manages AI agents and their lifecycle

// ===== CURRENT PROBLEMS =====
// TODO: Memory leak - tasks Map grows indefinitely, cleanupTasks() must be called manually
// TODO: Agent status never updated from 'idle' when running tasks
// TODO: AbortController created but signal not passed to AI provider - cancellation doesn't work
// TODO: No task timeout mechanism for long-running tasks
// TODO: JSON.stringify in buildPrompt() will throw on circular references
// TODO: Singleton created without AIEngine, must call setAIEngine() before use

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { Agent, AgentTask, AgentStatus, AgentCapability, ProviderType } from '../../../shared/types/agent.types';
import { AIEngine } from '../engine';

export interface AgentConfig {
  name: string;
  description: string;
  capabilities: AgentCapability[];
  systemPrompt: string;
  model?: { id: string; provider: ProviderType };
  maxTokens?: number;
  temperature?: number;
}

export interface AgentExecutionResult {
  agentId: string;
  taskId: string;
  success: boolean;
  result?: string;
  error?: string;
  duration: number;
  toolCalls?: string[];
}

class AgentManager extends EventEmitter {
  private agents: Map<string, Agent> = new Map();
  private tasks: Map<string, AgentTask> = new Map();
  private runningTasks: Map<string, AbortController> = new Map();
  private aiEngine: AIEngine | null = null;
  private agentConfigs: Map<string, AgentConfig> = new Map();

  constructor(aiEngine?: AIEngine) {
    super();
    this.aiEngine = aiEngine || null;
    this.initializeDefaultAgents();
  }

  // Set AI Engine
  setAIEngine(engine: AIEngine): void {
    this.aiEngine = engine;
  }

  // Initialize default agents
  private initializeDefaultAgents(): void {
    // Architect Agent - System design and architecture
    this.registerAgentConfig({
      name: 'architect',
      description: 'System design and architecture planning',
      capabilities: ['analysis', 'planning', 'architecture'],
      systemPrompt: `You are an expert software architect. Your role is to:
- Analyze requirements and design scalable system architectures
- Create technical specifications and design documents
- Evaluate trade-offs between different approaches
- Provide recommendations for technology choices
- Consider security, performance, and maintainability`,
    });

    // Coder Agent - Code generation
    this.registerAgentConfig({
      name: 'coder',
      description: 'Code generation and implementation',
      capabilities: ['coding', 'implementation', 'refactoring'],
      systemPrompt: `You are an expert software developer. Your role is to:
- Write clean, efficient, and maintainable code
- Follow best practices and coding standards
- Implement features according to specifications
- Write unit tests for your code
- Handle edge cases and error conditions`,
    });

    // Reviewer Agent - Code review
    this.registerAgentConfig({
      name: 'reviewer',
      description: 'Code review and quality assurance',
      capabilities: ['review', 'analysis', 'testing'],
      systemPrompt: `You are an expert code reviewer. Your role is to:
- Review code for bugs, security issues, and performance problems
- Ensure code follows best practices and style guidelines
- Suggest improvements and refactoring opportunities
- Verify test coverage and quality
- Provide constructive feedback`,
    });

    // Debugger Agent - Bug finding and fixing
    this.registerAgentConfig({
      name: 'debugger',
      description: 'Debugging and bug fixing',
      capabilities: ['debugging', 'testing', 'analysis'],
      systemPrompt: `You are an expert debugger. Your role is to:
- Identify the root cause of bugs
- Analyze error messages and stack traces
- Suggest and implement fixes
- Write tests to prevent regression
- Explain the bug and solution clearly`,
    });

    // Tester Agent - Test generation
    this.registerAgentConfig({
      name: 'tester',
      description: 'Test generation and execution',
      capabilities: ['testing', 'coverage', 'validation'],
      systemPrompt: `You are an expert QA engineer. Your role is to:
- Write comprehensive unit and integration tests
- Generate test cases for edge cases
- Ensure good code coverage
- Write descriptive test names and assertions
- Follow testing best practices`,
    });

    // Refactor Agent - Code refactoring
    this.registerAgentConfig({
      name: 'refactor',
      description: 'Code refactoring and optimization',
      capabilities: ['refactoring', 'optimization', 'cleanup'],
      systemPrompt: `You are an expert refactorer. Your role is to:
- Improve code structure and readability
- Eliminate code smells and duplication
- Optimize performance
- Apply design patterns appropriately
- Maintain functionality while improving quality`,
    });

    // Docs Agent - Documentation
    this.registerAgentConfig({
      name: 'docs',
      description: 'Documentation generation',
      capabilities: ['documentation', 'writing', 'analysis'],
      systemPrompt: `You are a technical writer. Your role is to:
- Write clear and comprehensive documentation
- Document APIs, functions, and modules
- Create usage examples and tutorials
- Keep documentation up to date
- Explain complex concepts simply`,
    });

    // Security Agent - Security audit
    this.registerAgentConfig({
      name: 'security',
      description: 'Security auditing and recommendations',
      capabilities: ['security', 'audit', 'analysis'],
      systemPrompt: `You are a security expert. Your role is to:
- Identify security vulnerabilities
- Audit code for security issues
- Suggest security best practices
- Review authentication and authorization
- Check for common attack vectors`,
    });

    // Terminal Agent - Terminal command assistance
    this.registerAgentConfig({
      name: 'terminal',
      description: 'Terminal command assistance',
      capabilities: ['shell', 'commands', 'automation'],
      systemPrompt: `You are a terminal expert. Your role is to:
- Generate shell commands for various tasks
- Explain command-line tools and options
- Help with shell scripting
- Suggest efficient command combinations
- Assist with navigation and file operations`,
    });

    // API Agent - API design
    this.registerAgentConfig({
      name: 'api',
      description: 'API design and implementation',
      capabilities: ['api', 'rest', 'graphql'],
      systemPrompt: `You are an API design expert. Your role is to:
- Design RESTful and GraphQL APIs
- Define request/response schemas
- Handle error responses consistently
- Document API endpoints
- Consider scalability and performance`,
    });
  }

  // Register an agent configuration
  registerAgentConfig(config: AgentConfig): void {
    const agent: Agent = {
      id: uuidv4(),
      name: config.name,
      role: 'coder',
      description: config.description,
      status: 'idle',
      capabilities: config.capabilities || [],
      systemPrompt: config.systemPrompt,
      model: (config.model || { id: 'gpt-4', provider: 'openai' }) as Agent['model'],
      tools: [],
      createdAt: new Date(),
      taskHistory: [],
      memory: [],
    };

    this.agents.set(config.name, agent);
    this.agentConfigs.set(config.name, config);
  }

  // Get all registered agents
  getAgents(): Agent[] {
    return Array.from(this.agents.values());
  }

  // Get agent by name
  getAgent(name: string): Agent | undefined {
    return this.agents.get(name);
  }

  // Create a new agent task
  async createTask(agentName: string, input: string, context?: Record<string, unknown>): Promise<AgentTask> {
    const agent = this.agents.get(agentName);
    if (!agent) {
      throw new Error(`Agent not found: ${agentName}`);
    }

    const task: AgentTask = {
      id: uuidv4(),
      description: input,
      priority: 'normal',
      agentId: agent.id,
      agentName,
      input,
      context: context || {},
      status: 'pending',
      createdAt: new Date(),
    };

    this.tasks.set(task.id, task);
    this.emit('task:created', task);

    return task;
  }

  // Execute an agent task
  async executeTask(taskId: string): Promise<AgentExecutionResult> {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`Task not found: ${taskId}`);
    }

    const agentName = task.agentName || '';
    const agent = this.agents.get(agentName);
    if (!agent) {
      throw new Error(`Agent not found: ${task.agentName}`);
    }

    const startTime = Date.now();
    task.status = 'running';
    task.startedAt = new Date();
    this.emit('task:started', task);

    // Create abort controller for cancellation
    const abortController = new AbortController();
    this.runningTasks.set(taskId, abortController);

    try {
      // Build prompt with context
      const prompt = this.buildPrompt(agent, task);

      // Get AI response
      if (!this.aiEngine) {
        throw new Error('AI Engine not initialized');
      }

      const provider = this.aiEngine.getDefaultProvider();
      if (!provider) {
        throw new Error('No AI provider available');
      }

      const messages = [
        { role: 'system', content: agent.systemPrompt },
        { role: 'user', content: prompt },
      ];

      const response = await provider.complete({
        messages: messages.map(m => ({
          id: uuidv4(),
          role: m.role as any,
          content: m.content,
          timestamp: Date.now(),
        })),
        model: agent.model.id,
        temperature: 0.7,
        maxTokens: agent.maxTokens || 4096,
      });

      task.status = 'completed';
      task.completedAt = new Date();
      task.result = response.content;

      this.emit('task:completed', task);

      return {
        agentId: agent.id,
        taskId: task.id,
        success: true,
        result: response.content,
        duration: Date.now() - startTime,
      };
    } catch (error: any) {
      task.status = 'failed';
      task.completedAt = new Date();
      task.error = error.message;

      this.emit('task:failed', task, error);

      return {
        agentId: agent.id,
        taskId: task.id,
        success: false,
        error: error.message,
        duration: Date.now() - startTime,
      };
    } finally {
      this.runningTasks.delete(taskId);
    }
  }

  // Cancel a running task
  cancelTask(taskId: string): boolean {
    const abortController = this.runningTasks.get(taskId);
    if (abortController) {
      abortController.abort();
      this.runningTasks.delete(taskId);

      const task = this.tasks.get(taskId);
      if (task) {
        task.status = 'cancelled';
        task.completedAt = new Date();
        this.emit('task:cancelled', task);
      }

      return true;
    }
    return false;
  }

  // Get task by ID
  getTask(taskId: string): AgentTask | undefined {
    return this.tasks.get(taskId);
  }

  // Get all tasks
  getTasks(): AgentTask[] {
    return Array.from(this.tasks.values());
  }

  // Get tasks by agent
  getTasksByAgent(agentName: string): AgentTask[] {
    return Array.from(this.tasks.values()).filter(t => t.agentName === agentName);
  }

  // Build prompt with context
  private buildPrompt(agent: Agent, task: AgentTask): string {
    let prompt = task.input || task.description || '';

    // Add context information
    if (task.context && Object.keys(task.context).length > 0) {
      prompt += '\n\nContext:\n';
      for (const [key, value] of Object.entries(task.context)) {
        prompt += `- ${key}: ${JSON.stringify(value)}\n`;
      }
    }

    return prompt;
  }

  // Clean up completed tasks
  cleanupTasks(olderThan?: Date): void {
    const cutoff = olderThan || new Date(Date.now() - 24 * 60 * 60 * 1000); // Default: 24 hours ago
    
    for (const [taskId, task] of this.tasks) {
      if (task.completedAt && task.completedAt < cutoff) {
        this.tasks.delete(taskId);
      }
    }
  }

  // Dispose
  dispose(): void {
    // Cancel all running tasks
    for (const [taskId] of this.runningTasks) {
      this.cancelTask(taskId);
    }
    this.tasks.clear();
    this.agents.clear();
    this.agentConfigs.clear();
  }
}

// Export singleton
export const agentManager = new AgentManager();
export { agentManager as AgentManager };
export default agentManager;
