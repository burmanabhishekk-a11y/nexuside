// ===== Agent Types =====

import { ProviderType } from './ai.types';

export type { ProviderType } from './ai.types';

export interface AgentConfig {
  id: string;
  name: string;
  role: AgentRole;
  description: string;
  systemPrompt: string;
  model: { id: string; provider: ProviderType };
  tools: string[];
  capabilities: AgentCapability[];
  temperature: number;
  maxTokens: number;
}

export type AgentRole =
  | 'architect'
  | 'coder'
  | 'reviewer'
  | 'debugger'
  | 'tester'
  | 'refactor'
  | 'docs'
  | 'security'
  | 'devops'
  | 'database'
  | 'ui'
  | 'performance'
  | 'api'
  | 'terminal'
  | 'research';

export type AgentCapability =
  | 'analysis'
  | 'planning'
  | 'architecture'
  | 'coding'
  | 'implementation'
  | 'refactoring'
  | 'review'
  | 'testing'
  | 'debugging'
  | 'documentation'
  | 'security'
  | 'shell'
  | 'commands'
  | 'automation'
  | 'api'
  | 'rest'
  | 'graphql'
  | 'optimization'
  | 'cleanup'
  | 'coverage'
  | 'validation'
  | 'audit'
  | 'writing';

export type AgentStatus = 'idle' | 'working' | 'error' | 'paused';

export interface Agent extends AgentConfig {
  status: AgentStatus;
  capabilities: AgentCapability[];
  createdAt: Date;
  taskHistory: CompletedTask[];
  memory: AgentMemory[];
}

export interface AgentTask {
  id: string;
  description: string;
  input: string;
  context: Record<string, unknown>;
  files?: Array<{ path: string; content: string }>;
  priority: 'low' | 'normal' | 'high' | 'critical';
  
  // Execution status
  agentId?: string;
  agentName?: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  result?: string;
  error?: string;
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

export interface CompletedTask extends AgentTask {
  result: string;
  completedAt: Date;
}

export interface AgentMemory {
  task: string;
  result: string;
  timestamp: Date;
  content?: string;
}

export interface AgentMessage {
  content: string;
  context?: Record<string, unknown>;
  priority?: 'low' | 'normal' | 'high';
}

export type WorkflowType = 'sequential' | 'parallel' | 'hierarchical' | 'consensus' | 'debate' | 'swarm';

export interface WorkflowStep {
  id: string;
  agentId: string;
  instruction: string;
  context?: Record<string, unknown>;
  dependsOn?: string[];
  priority?: 'low' | 'normal' | 'high' | 'critical';
}

export interface AgentWorkflow {
  id: string;
  name: string;
  description: string;
  type: WorkflowType;
  steps: WorkflowStep[];
}

export interface WorkflowResult {
  workflowId: string;
  results: Record<string, string>;
  status: 'completed' | 'failed' | 'cancelled';
}
