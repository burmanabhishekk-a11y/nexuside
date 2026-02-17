
// ===== AI Agents Index =====
// Exports all agent-related modules

// Re-export singletons (instances)
export { agentManager } from './agent-manager';
export { taskQueue } from './task-queue';
export { toolRegistry } from './tools';

// Re-export classes for extension
export { AgentManager } from './agent-manager';
export { TaskQueue } from './task-queue';
export { BaseAgent } from './base-agent';

// Re-export types
export * from '../../../shared/types/agent.types';
export type { Tool, ToolRegistry } from './tools';
export type { QueuedTask, QueueOptions, QueueStats } from './task-queue';
export type { ToolResult } from './tools/file-tool';
