// ===== Task Queue =====
// Manages task queuing and execution for agents

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { AgentTask } from '../../../shared/types/agent.types';

export type TaskPriority = 'low' | 'normal' | 'high' | 'critical';

export interface QueuedTask {
  id: string;
  task: AgentTask;
  priority: TaskPriority;
  retries: number;
  maxRetries: number;
  createdAt: Date;
  scheduledAt?: Date;
}

export interface QueueOptions {
  maxConcurrent: number;
  maxRetries: number;
  retryDelay: number;
}

interface QueueStats {
  pending: number;
  running: number;
  completed: number;
  failed: number;
}

class TaskQueue extends EventEmitter {
  private queue: QueuedTask[] = [];
  private running: Map<string, QueuedTask> = new Map();
  private completed: Map<string, AgentTask> = new Map();
  private options: QueueOptions;
  private processing: boolean = false;
  private workerCallback?: (task: AgentTask) => Promise<any>;

  constructor(options?: Partial<QueueOptions>) {
    super();
    this.options = {
      maxConcurrent: options?.maxConcurrent || 3,
      maxRetries: options?.maxRetries || 3,
      retryDelay: options?.retryDelay || 1000,
    };
  }

  // Set worker callback
  setWorker(callback: (task: AgentTask) => Promise<any>): void {
    this.workerCallback = callback;
  }

  // Add task to queue
  enqueue(task: AgentTask, priority: TaskPriority = 'normal'): string {
    const queuedTask: QueuedTask = {
      id: uuidv4(),
      task,
      priority,
      retries: 0,
      maxRetries: this.options.maxRetries,
      createdAt: new Date(),
    };

    // Add to queue based on priority
    this.queue.push(queuedTask);
    this.sortQueue();

    this.emit('task:queued', queuedTask);
    this.processQueue();

    return queuedTask.id;
  }

  // Remove task from queue
  dequeue(taskId: string): boolean {
    const index = this.queue.findIndex(t => t.id === taskId);
    if (index !== -1) {
      this.queue.splice(index, 1);
      this.emit('task:removed', taskId);
      return true;
    }
    return false;
  }

  // Get queue position
  getPosition(taskId: string): number {
    const index = this.queue.findIndex(t => t.id === taskId);
    return index !== -1 ? index + 1 : -1;
  }

  // Get queue stats
  getStats(): QueueStats {
    return {
      pending: this.queue.length,
      running: this.running.size,
      completed: this.completed.size,
      failed: Array.from(this.completed.values()).filter(t => t.status === 'failed').length,
    };
  }

  // Get pending tasks
  getPending(): AgentTask[] {
    return this.queue.map(qt => qt.task);
  }

  // Get running tasks
  getRunning(): AgentTask[] {
    return Array.from(this.running.values()).map(qt => qt.task);
  }

  // Get completed tasks
  getCompleted(): AgentTask[] {
    return Array.from(this.completed.values());
  }

  // Cancel task
  cancel(taskId: string): boolean {
    // Check if in queue
    const queueIndex = this.queue.findIndex(t => t.id === taskId);
    if (queueIndex !== -1) {
      this.queue.splice(queueIndex, 1);
      this.emit('task:cancelled', taskId);
      return true;
    }

    // Check if running
    const runningTask = this.running.get(taskId);
    if (runningTask) {
      runningTask.task.status = 'cancelled';
      this.running.delete(taskId);
      this.emit('task:cancelled', taskId);
      return true;
    }

    return false;
  }

  // Clear queue
  clear(): void {
    this.queue = [];
    this.emit('queue:cleared');
  }

  // Process queue
  private async processQueue(): Promise<void> {
    if (this.processing || !this.workerCallback) return;
    if (this.running.size >= this.options.maxConcurrent) return;
    if (this.queue.length === 0) return;

    this.processing = true;

    while (this.queue.length > 0 && this.running.size < this.options.maxConcurrent) {
      const queuedTask = this.queue.shift();
      if (!queuedTask) break;

      await this.executeTask(queuedTask);
    }

    this.processing = false;
  }

  // Execute task
  private async executeTask(queuedTask: QueuedTask): Promise<void> {
    const { task } = queuedTask;

    // Move to running
    this.running.set(task.id, queuedTask);
    task.status = 'running';
    task.startedAt = new Date();

    this.emit('task:started', task);

    try {
      if (!this.workerCallback) {
        throw new Error('No worker callback set');
      }

      const result = await this.workerCallback(task);

      // Mark as completed
      task.status = 'completed';
      task.completedAt = new Date();
      task.result = typeof result === 'string' ? result : JSON.stringify(result);

      this.completed.set(task.id, task);
      this.running.delete(task.id);

      this.emit('task:completed', task);
    } catch (error: any) {
      // Handle retry
      if (queuedTask.retries < queuedTask.maxRetries) {
        queuedTask.retries++;
        task.status = 'pending';
        
        // Re-queue with delay
        setTimeout(() => {
          this.queue.unshift(queuedTask);
          this.sortQueue();
          this.processQueue();
        }, this.options.retryDelay);

        this.emit('task:retry', { task, attempt: queuedTask.retries });
      } else {
        // Mark as failed
        task.status = 'failed';
        task.completedAt = new Date();
        task.error = error.message;

        this.completed.set(task.id, task);
        this.running.delete(task.id);

        this.emit('task:failed', task, error);
      }
    }
  }

  // Sort queue by priority
  private sortQueue(): void {
    const priorityOrder: Record<string, number> = {
      high: 0,
      normal: 1,
      low: 2,
      critical: -1,
    };

    this.queue.sort((a, b) => {
      // First by priority
      const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
      if (priorityDiff !== 0) return priorityDiff;

      // Then by creation time
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
  }

  // Pause processing
  pause(): void {
    this.processing = false;
    this.emit('queue:paused');
  }

  // Resume processing
  resume(): void {
    this.processing = false;
    this.processQueue();
    this.emit('queue:resumed');
  }
}

// Export singleton
export const taskQueue = new TaskQueue();
export { taskQueue as TaskQueue };
export type { QueueStats };
export default taskQueue;
