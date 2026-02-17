
import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { 
  Agent, 
  AgentTask, 
  AgentStatus, 
  AgentCapability, 
  AgentExecutionResult,
  ProviderType,
  AgentRole
} from '../../../shared/types/agent.types';
import { AIEngine } from '../engine';
import { toolRegistry as defaultToolRegistry, ToolRegistry } from './tools';
import { taskQueue as defaultTaskQueue, TaskQueue } from './task-queue';
import { CoderAgent } from './specialized/coder-agent';
import { ArchitectAgent } from './specialized/architect-agent';

// Default configuration constants
const DEFAULT_MAX_TASK_HISTORY = 100;
const DEFAULT_TASK_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
const TASK_CLEANUP_THRESHOLD = 150;

class AgentManager extends EventEmitter {
  private agents: Map<string, Agent> = new Map();
  private tasks: Map<string, AgentTask> = new Map();
  private runningTasks: Map<string, AbortController> = new Map();
  private taskTimeouts: Map<string, NodeJS.Timeout> = new Map();
  private aiEngine: AIEngine | null = null;
  private maxTaskHistory: number = DEFAULT_MAX_TASK_HISTORY;
  private taskTimeoutMs: number = DEFAULT_TASK_TIMEOUT_MS;
  private taskQueue: TaskQueue;
  private toolRegistry: ToolRegistry;

  constructor(aiEngine?: AIEngine, taskQueue?: TaskQueue, toolRegistry?: ToolRegistry) {
    super();
    this.aiEngine = aiEngine || null;
    this.taskQueue = taskQueue || defaultTaskQueue;
    this.toolRegistry = toolRegistry || defaultToolRegistry;
    
    // Set task queue worker
    this.taskQueue.setWorker((task) => this.executeTask(task.id));

    if (this.aiEngine) {
      this.initializeDefaultAgents();
    }
  }

  // Set AI Engine
  setAIEngine(engine: AIEngine): void {
    this.aiEngine = engine;
    if (this.agents.size === 0) {
      this.initializeDefaultAgents();
    }
  }

  // Initialize default agents
  private initializeDefaultAgents(): void {
    if (!this.aiEngine || !this.toolRegistry) {
      console.warn('[AgentManager] Dependencies not ready for agent init');
      return;
    }

    // Register Default Agents
    this.registerAgentInstance(new CoderAgent(this.aiEngine, this.toolRegistry));
    this.registerAgentInstance(new ArchitectAgent(this.aiEngine, this.toolRegistry));
  }

  registerAgentInstance(agent: Agent) {
    this.agents.set(agent.name, agent);
    console.log(`[AgentManager] Registered agent: ${agent.name} (${agent.role})`);
  }

  // Get all registered agents
  getAgents(): Agent[] {
    return Array.from(this.agents.values());
  }

  // Get agent by name
  getAgent(name: string): Agent | undefined {
    return this.agents.get(name);
  }

  // Create and queue a new agent task
  async queueTask(agentName: string, input: string, context?: Record<string, unknown>, priority: AgentTask['priority'] = 'normal'): Promise<AgentTask> {
    const agent = this.agents.get(agentName);
    if (!agent) {
      throw new Error(`Agent not found: ${agentName}`);
    }

    const task: AgentTask = {
      id: uuidv4(),
      description: `Task for ${agentName}: ${input.substring(0, 50)}...`,
      input,
      context: context || {},
      priority,
      agentId: agent.id,
      agentName,
      status: 'pending',
      createdAt: new Date(),
    };

    this.tasks.set(task.id, task);
    this.emit('task:created', task);

    // Add to queue
    this.taskQueue.enqueue(task, priority);

    return task;
  }

  /**
   * Execute an agent task (called by TaskQueue or manually)
   */
  async executeTask(taskId: string): Promise<AgentExecutionResult> {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`Task not found: ${taskId}`);
    }

    const agent = this.agents.get(task.agentName || '');
    if (!agent) {
      throw new Error(`Agent not found: ${task.agentName}`);
    }

    const startTime = Date.now();
    task.status = 'running';
    task.startedAt = new Date();
    this.emit('task:started', task);

    const abortController = new AbortController();
    this.runningTasks.set(taskId, abortController);

    // Set up task timeout
    const timeoutId = setTimeout(() => {
      console.warn(`[AgentManager] Task ${taskId} timed out`);
      this.cancelTask(taskId);
    }, this.taskTimeoutMs);
    this.taskTimeouts.set(taskId, timeoutId);

    try {
      // Execute the agent run method (standard ReAct loop)
      if (typeof (agent as any).run !== 'function') {
          throw new Error(`Agent ${agent.name} is not an executable BaseAgent instance`);
      }

      console.log(`[AgentManager] Executing task ${taskId} with agent ${agent.name}`);
      const result = await (agent as any).run(task);
      
      // Update task status based on result
      task.status = result.success ? 'completed' : 'failed';
      task.result = result.result;
      task.error = result.error;
      task.completedAt = new Date();

      this.emit(result.success ? 'task:completed' : 'task:failed', task);
      this.cleanupOldTasks();
      
      return result;

    } catch (error: any) {
      const isCancelled = abortController.signal.aborted;
      task.status = isCancelled ? 'cancelled' : 'failed';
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

  // Automatic task cleanup
  private cleanupOldTasks(): void {
    if (this.tasks.size > this.maxTaskHistory) {
      const sortedTasks = Array.from(this.tasks.values())
        .sort((a, b) => (b.completedAt || b.createdAt).getTime() - (a.completedAt || a.createdAt).getTime());
      
      const toDelete = sortedTasks.slice(this.maxTaskHistory);
      for (const t of toDelete) {
        this.tasks.delete(t.id);
      }
    }
  }

  // Get task by ID
  getTask(taskId: string): AgentTask | undefined {
    return this.tasks.get(taskId);
  }

  // Get all tasks
  getTasks(): AgentTask[] {
    return Array.from(this.tasks.values());
  }

  // Get queue stats
  getQueueStats() {
      return this.taskQueue.getStats();
  }

  // Dispose
  dispose(): void {
    for (const [taskId] of this.runningTasks) {
      this.cancelTask(taskId);
    }
    for (const timeout of this.taskTimeouts.values()) {
      clearTimeout(timeout);
    }
    this.taskTimeouts.clear();
    this.tasks.clear();
    this.agents.clear();
  }
}

// Export singleton
export const agentManager = new AgentManager();
export { agentManager as AgentManager };
export default agentManager;
