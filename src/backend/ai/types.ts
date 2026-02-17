// AI Engine Type Definitions

export type ModelProvider = 'openai' | 'anthropic' | 'google' | 'ollama' | 'local' | 'n8n';

export interface AIModel {
  id: string;
  name: string;
  provider: ModelProvider;
  contextWindow: number;
  maxOutputTokens?: number;
  supportsStreaming: boolean;
  supportsVision?: boolean;
  pricing?: {
    input: number;  // per 1M tokens
    output: number; // per 1M tokens
  };
}

export interface MessageRole {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  name?: string;
  toolCallId?: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole['role'];
  content: string;
  name?: string;
  toolCalls?: ToolCall[];
  toolCallId?: string;
  timestamp: number;
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface CompletionOptions {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stop?: string[];
  tools?: Tool[];
  stream?: boolean;
}

export interface CompletionResponse {
  id: string;
  model: string;
  content: string;
  finishReason: 'stop' | 'length' | 'tool_calls' | 'content_filter' | null;
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  toolCalls?: ToolCall[];
}

export interface StreamChunk {
  id: string;
  delta: string;
  finishReason?: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface AIProvider {
  provider: ModelProvider;
  name: string;
  models: AIModel[];
  
  initialize(apiKey?: string, options?: Record<string, unknown>): Promise<void>;
  complete(options: CompletionOptions): Promise<CompletionResponse>;
  streamComplete(options: CompletionOptions): AsyncGenerator<StreamChunk>;
  listModels(): AIModel[];
  isAvailable(): boolean;
}

export interface AIProviderConfig {
  provider: ModelProvider;
  apiKey?: string;
  baseURL?: string;
  defaultModel?: string;
  options?: {
    temperature?: number;
    maxTokens?: number;
    topP?: number;
  };
}

export interface AIEngineConfig {
  providers: AIProviderConfig[];
  defaultProvider?: ModelProvider;
  fallbackProvider?: ModelProvider;
}

export interface ChatSession {
  id: string;
  messages: ChatMessage[];
  model: string;
  provider: ModelProvider;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, unknown>;
}

export interface CodeAnalysisResult {
  file: string;
  issues: CodeIssue[];
  suggestions: CodeSuggestion[];
  complexity?: number;
}

export interface CodeIssue {
  line: number;
  column: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  code?: string;
  fix?: string;
}

export interface CodeSuggestion {
  message: string;
  code: string;
  confidence: number;
}
