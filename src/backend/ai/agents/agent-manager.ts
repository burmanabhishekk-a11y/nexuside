// ===== Agent Manager =====
// Manages AI agents and their lifecycle

// ===== FIXED: Memory leak - tasks Map now has automatic cleanup ====
// ===== Agent status now updated during task execution ====
// ===== FIXED: AbortController signal now passed to AI provider ====
// ===== FIXED: Task timeout mechanism added ====
// ===== FIXED: JSON.stringify now handles circular references ====
// ===== FIXED: Singleton now accepts AIEngine in constructor ====

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { Agent, AgentTask, AgentStatus, AgentCapability, ProviderType } from '../../../shared/types/agent.types';
import { AIEngine } from '../engine';

// Default configuration constants
const DEFAULT_MAX_TASK_HISTORY = 100;
const DEFAULT_TASK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const TASK_CLEANUP_THRESHOLD = 150;

export interface AgentConfig {
  name: string;
  description: string;
  capabilities: any[];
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
  private taskTimeouts: Map<string, NodeJS.Timeout> = new Map();
  private aiEngine: AIEngine | null = null;
  private agentConfigs: Map<string, AgentConfig> = new Map();
  private maxTaskHistory: number = DEFAULT_MAX_TASK_HISTORY;
  private taskTimeoutMs: number = DEFAULT_TASK_TIMEOUT_MS;

  constructor(aiEngine?: AIEngine) {
    super();
    this.aiEngine = aiEngine || null;
    if (this.aiEngine) {
      this.initializeDefaultAgents();
    }
  }

  // Set AI Engine
  setAIEngine(engine: AIEngine): void {
    this.aiEngine = engine;
    // Only initialize default agents if not already done
    if (this.agents.size === 0) {
      this.initializeDefaultAgents();
    }
  }

  // Configure task settings
  configure(options: { maxTaskHistory?: number; taskTimeoutMs?: number }): void {
    if (options.maxTaskHistory !== undefined) {
      this.maxTaskHistory = options.maxTaskHistory;
    }
    if (options.taskTimeoutMs !== undefined) {
      this.taskTimeoutMs = options.taskTimeoutMs;
    }
  }

  // Automatic task cleanup - called after task completion/failure
  private cleanupOldTasks(): void {
    if (this.tasks.size > this.maxTaskHistory) {
      // Keep only the most recent tasks
      const sortedTasks = Array.from(this.tasks.entries())
        .sort((a, b) => {
          const dateA = a[1].completedAt || a[1].createdAt;
          const dateB = b[1].completedAt || b[1].createdAt;
          return dateB.getTime() - dateA.getTime();
        });
      
      // Keep only the most recent tasks
      const toKeep = sortedTasks.slice(0, this.maxTaskHistory);
      const toDelete = sortedTasks.slice(this.maxTaskHistory);
      
      // Delete old tasks
      for (const [taskId] of toDelete) {
        this.tasks.delete(taskId);
      }
    }
  }

  // Safe JSON stringify that handles circular references
  private safeStringify(obj: unknown): string {
    const seen = new WeakSet();
    return JSON.stringify(obj, (key: string, value: unknown) => {
      if (typeof value === 'object' && value !== null) {
        if (seen.has(value)) {
          return '[Circular]';
        }
        seen.add(value);
      }
      return value;
    });
  }

  // Initialize default agents
  private initializeDefaultAgents(): void {
    if (!this.aiEngine) {
      console.warn('[AgentManager] AI Engine not ready, skipping default agents init');
      return;
    }

    // Check if agents already initialized
    if (this.agents.size > 0) {
      return;
    }

    // Tools are already registered in toolRegistry singleton
    let fromRegistry: any;
    try {
      const toolRegistryModule = require('./tools');
      fromRegistry = toolRegistryModule?.toolRegistry;
    } catch (e) {
      console.warn('[AgentManager] Tool registry not found, skipping tools');
      fromRegistry = null;
    }

    // Coder Agent
    try {
      const { CoderAgent } = require('./specialized/coder-agent');
      const coder = new CoderAgent(this.aiEngine, fromRegistry);
      this.registerAgentInstance(coder);
    } catch (e) {
      console.warn('[AgentManager] CoderAgent not available:', e);
    }

    // Architect Agent
    try {
      const { ArchitectAgent } = require('./specialized/architect-agent');
      const architect = new ArchitectAgent(this.aiEngine, fromRegistry);
      this.registerAgentInstance(architect);
    } catch (e) {
      console.warn('[AgentManager] ArchitectAgent not available:', e);
    }
  }

  registerAgentInstance(agent: any) {
    this.agents.set(agent.name, agent);
    // Configs are less relevant now as agents are classes, but we keep it for compatibility if needed
    this.agentConfigs.set(agent.name, {
        name: agent.name,
        description: agent.description,
        capabilities: agent.capabilities,
        systemPrompt: agent.systemPrompt
    } as any);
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

    // Set up task timeout
    const timeoutId = setTimeout(() => {
      console.warn(`[AgentManager] Task ${taskId} timed out after ${this.taskTimeoutMs}ms`);
      this.cancelTask(taskId);
    }, this.taskTimeoutMs);
    this.taskTimeouts.set(taskId, timeoutId);

    try {
      // Check if agent is a BaseAgent instance with run() method
      if (agent && typeof (agent as any).run === 'function') {
         // Update agent status to working
         agent.status = 'working';
         
         const result = await (agent as any).run(task, { signal: abortController.signal });
         
         const completedTask = this.tasks.get(taskId);
         if (completedTask) {
             completedTask.status = result.success ? 'completed' : 'failed';
             completedTask.result = result.result;
             completedTask.error = result.error;
             completedTask.completedAt = new Date();
             this.emit(result.success ? 'task:completed' : 'task:failed', completedTask);
         }
         
         // Reset agent status
         agent.status = 'idle';
         
         // Automatic cleanup after task completion
         this.cleanupOldTasks();
         
         return result;
      }

      // FALLBACK TO OLD IMPLEMENTATION FOR NON-BASE AGENTS

      // Update agent status
      agent.status = 'working';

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
        // Pass abort signal to provider for cancellation support
        signal: abortController.signal,
        // Also support timeout via provider if available
        timeout: this.taskTimeoutMs,
      });

      task.status = 'completed';
      task.completedAt = new Date();
      task.result = response.content;

      this.emit('task:completed', task);

      // Reset agent status
      agent.status = 'idle';

      // Automatic cleanup after task completion
      this.cleanupOldTasks();

      return {
        agentId: agent.id,
        taskId: task.id,
        success: true,
        result: response.content,
        duration: Date.now() - startTime,
      };
    } catch (error: any) {
      // Check if this was a cancellation
      if (abortController.signal.aborted) {
        task.status = 'cancelled';
      } else {
        task.status = 'failed';
      }
      task.completedAt = new Date();
      task.error = error.message;

      // Reset agent status
      if (agent) {
        agent.status = 'idle';
      }

      this.emit('task:failed', task, error);

      return {
        agentId: agent.id,
        taskId: task.id,
        success: false,
        error: error.message,
        duration: Date.now() - startTime,
      };
    } finally {
      // Clean up abort controller and timeout
      this.runningTasks.delete(taskId);
      const timeout = this.taskTimeouts.get(taskId);
      if (timeout) {
        clearTimeout(timeout);
        this.taskTimeouts.delete(taskId);
      }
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

  // Build prompt with context - handles circular references safely
  private buildPrompt(agent: Agent, task: AgentTask): string {
    let prompt = task.input || task.description || '';

    // Add context information with safe serialization
    if (task.context && Object.keys(task.context).length > 0) {
      prompt += '\n\nContext:\n';
      for (const [key, value] of Object.entries(task.context)) {
        prompt += `- ${key}: ${this.safeStringify(value)}\n`;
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

  // Get cleanup stats
  getCleanupStats(): { totalTasks: number; maxTaskHistory: number } {
    return {
      totalTasks: this.tasks.size,
      maxTaskHistory: this.maxTaskHistory,
    };
  }

  // Dispose
  dispose(): void {
    // Cancel all running tasks
    for (const [taskId] of this.runningTasks) {
      this.cancelTask(taskId);
    }
    // Clear all timeouts
    for (const [taskId, timeout] of this.taskTimeouts) {
      clearTimeout(timeout);
    }
    this.taskTimeouts.clear();
    this.tasks.clear();
    this.agents.clear();
    this.agentConfigs.clear();
  }
}

// Export singleton
export const agentManager = new AgentManager();
export { agentManager as AgentManager };
export default agentManager;
