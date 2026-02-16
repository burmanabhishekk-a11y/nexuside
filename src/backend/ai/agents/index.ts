// ===== AI Agents Index =====
// Exports all agent-related modules

// Re-export singletons (instances)
export { agentManager } from './agent-manager';
export { taskQueue } from './task-queue';

// Re-export classes for extension
export { AgentManager } from './agent-manager';
export { TaskQueue } from './task-queue';

// Re-export tools
export { FileTool } from './tools/file-tool';

// Re-export types
export type { AgentConfig, AgentExecutionResult } from './agent-manager';
export type { QueuedTask, QueueOptions, QueueStats } from './task-queue';
export type { ToolResult } from './tools/file-tool';
