// ===== Local AI Provider =====
// Wrapper for local AI models (Ollama, LM Studio, etc.)

import {
  AIProvider,
  AIModel,
  CompletionOptions,
  CompletionResponse,
  ModelProvider,
  StreamChunk,
} from '../../types';

export interface LocalProviderConfig {
  baseURL?: string;
  defaultModel?: string;
}

export class LocalProvider implements AIProvider {
  provider: ModelProvider = 'local';
  name = 'Local AI';
  models: AIModel[] = [];
  private baseURL: string;
  private initialized = false;

  constructor(config?: LocalProviderConfig) {
    this.baseURL = config?.baseURL || 'http://localhost:11434';
    this.loadModels();
  }

  private loadModels() {
    // Default local models
    this.models = [
      {
        id: 'llama2',
        name: 'Llama 2',
        provider: 'local',
        contextWindow: 4096,
        supportsStreaming: true,
      },
      {
        id: 'codellama',
        name: 'CodeLlama',
        provider: 'local',
        contextWindow: 4096,
        supportsStreaming: true,
      },
      {
        id: 'mistral',
        name: 'Mistral',
        provider: 'local',
        contextWindow: 8192,
        supportsStreaming: true,
      },
      {
        id: 'neural-chat',
        name: 'Neural Chat',
        provider: 'local',
        contextWindow: 4096,
        supportsStreaming: true,
      },
    ];
  }

  async initialize(_apiKey?: string, options?: Record<string, unknown>): Promise<void> {
    if (options?.baseURL) {
      this.baseURL = options.baseURL as string;
    }
    this.initialized = true;
    
    // Try to fetch available models from Ollama
    try {
      const response = await fetch(`${this.baseURL}/api/tags`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (response.ok) {
        const data = await response.json() as any;
        if (data.models) {
          this.models = data.models.map((m: any) => ({
            id: m.name,
            name: m.name,
            provider: 'local' as ModelProvider,
            contextWindow: m.details?.context_window || 4096,
            supportsStreaming: true,
          }));
        }
      }
    } catch (e) {
      console.warn('Could not fetch models from local provider:', e);
    }
  }

  async complete(options: CompletionOptions): Promise<CompletionResponse> {
    const response = await fetch(`${this.baseURL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: options.model,
        prompt: this.messagesToPrompt(options.messages),
        stream: false,
        options: {
          temperature: options.temperature,
          num_predict: options.maxTokens,
          top_p: options.topP,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Local provider error: ${response.statusText}`);
    }

    const data = await response.json() as any;
    
    return {
      id: data.id || `local-${Date.now()}`,
      model: options.model,
      content: data.response || '',
      finishReason: data.done ? 'stop' : null,
    };
  }

  async *streamComplete(options: CompletionOptions): AsyncGenerator<StreamChunk> {
    const response = await fetch(`${this.baseURL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: options.model,
        prompt: this.messagesToPrompt(options.messages),
        stream: true,
        options: {
          temperature: options.temperature,
          num_predict: options.maxTokens,
          top_p: options.topP,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Local provider error: ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body');
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      
      if (done) break;
      
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;
        
        try {
          const chunk = JSON.parse(line) as any;
          const delta = chunk.response;
          
          if (delta) {
            yield {
              id: chunk.model || `local-${Date.now()}`,
              delta,
              finishReason: chunk.done ? 'stop' : undefined,
            };
          }
          if (chunk.done) return;
        } catch (e) {
          // Skip invalid JSON
        }
      }
    }
  }

  listModels(): AIModel[] {
    return this.models;
  }

  isAvailable(): boolean {
    return this.initialized;
  }

  private messagesToPrompt(messages: { role: string; content: string }[]): string {
    return messages
      .map(m => {
        if (m.role === 'system') {
          return `System: ${m.content}`;
        } else if (m.role === 'user') {
          return `User: ${m.content}`;
        } else if (m.role === 'assistant') {
          return `Assistant: ${m.content}`;
        }
        return m.content;
      })
      .join('\n\n');
  }
}

export function createLocalProvider(config?: LocalProviderConfig): LocalProvider {
  return new LocalProvider(config);
}
