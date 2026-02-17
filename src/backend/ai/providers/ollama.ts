import { AIModel, CompletionOptions, CompletionResponse, StreamChunk, ModelProvider } from '../types';
import { OpenAICompatibleProvider } from './base';

/**
 * Ollama Provider Implementation
 * Supports local LLM models via Ollama API
 */
export class OllamaProvider extends OpenAICompatibleProvider {
  provider: ModelProvider = 'ollama';
  name = 'Ollama';
  
  private availableModels: AIModel[] = [];

  readonly defaultModels: AIModel[] = [
    {
      id: 'llama3',
      name: 'Llama 3',
      provider: 'ollama',
      contextWindow: 8192,
      maxOutputTokens: 4096,
      supportsStreaming: true,
    },
    {
      id: 'llama3.1',
      name: 'Llama 3.1',
      provider: 'ollama',
      contextWindow: 128000,
      maxOutputTokens: 8192,
      supportsStreaming: true,
    },
    {
      id: 'mistral',
      name: 'Mistral',
      provider: 'ollama',
      contextWindow: 8192,
      maxOutputTokens: 4096,
      supportsStreaming: true,
    },
    {
      id: 'codellama',
      name: 'CodeLlama',
      provider: 'ollama',
      contextWindow: 16384,
      maxOutputTokens: 4096,
      supportsStreaming: true,
    },
    {
      id: 'phi3',
      name: 'Phi-3',
      provider: 'ollama',
      contextWindow: 4096,
      maxOutputTokens: 2048,
      supportsStreaming: true,
    },
    {
      id: 'mixtral',
      name: 'Mixtral',
      provider: 'ollama',
      contextWindow: 32768,
      maxOutputTokens: 4096,
      supportsStreaming: true,
    },
    {
      id: 'qwen2',
      name: 'Qwen 2',
      provider: 'ollama',
      contextWindow: 32768,
      maxOutputTokens: 8192,
      supportsStreaming: true,
    },
    {
      id: 'gemma2',
      name: 'Gemma 2',
      provider: 'ollama',
      contextWindow: 8192,
      maxOutputTokens: 4096,
      supportsStreaming: true,
    },
  ];

  constructor() {
    super();
    this.models = this.defaultModels;
  }

  async initialize(apiKey?: string, options?: Record<string, unknown>): Promise<void> {
    // Ollama doesn't require an API key by default
    this.apiKey = apiKey;
    this.serverURL = (options?.baseURL as string) || 'http://localhost:11434/v1';
    
    // Try to fetch available models from Ollama
    try {
      await this.fetchAvailableModels();
    } catch {
      console.log('Ollama: Could not fetch models, using defaults');
    }
    
    this.isInitialized = true;
  }

  /**
   * Fetch available models from Ollama API
   */
  private async fetchAvailableModels(): Promise<void> {
    try {
      const response = await fetch('http://localhost:11434/api/tags');
      if (response.ok) {
        const data = await response.json() as any;
        this.availableModels = data.models?.map((m: { name: string }) => ({
          id: m.name,
          name: m.name,
          provider: 'ollama' as ModelProvider,
          contextWindow: 8192, // Default, Ollama doesn't expose this
          maxOutputTokens: 4096,
          supportsStreaming: true,
        })) || [];
        
        // Merge with defaults
        this.models = [...this.availableModels, ...this.defaultModels];
      }
    } catch {
      // Ollama not running, use defaults
    }
  }

  isAvailable(): boolean {
    return this.isInitialized;
  }

  listModels(): AIModel[] {
    return this.models;
  }

  /**
   * Check if Ollama is running
   */
  async checkConnection(): Promise<boolean> {
    try {
      const response = await fetch('http://localhost:11434/api/tags', {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async complete(options: CompletionOptions): Promise<CompletionResponse> {
    this.validateOptions(options);
    
    // Use OpenAI-compatible API format
    const response = await fetch(`${this.serverURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey ? { 'Authorization': `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: options.model,
        messages: this.formatMessages(options.messages),
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        top_p: options.topP,
        stream: false,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Ollama API error: ${response.status} - ${error}`);
    }

    const data = await response.json() as any;
    const choice = data.choices[0];
    
    return this.createResponse(
      data.id || this.generateId(),
      data.model || options.model,
      choice.message.content,
      choice.finish_reason,
      data.usage
    );
  }

  async *streamComplete(options: CompletionOptions): AsyncGenerator<StreamChunk> {
    this.validateOptions(options);
    
    const response = await fetch(`${this.serverURL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey ? { 'Authorization': `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: options.model,
        messages: this.formatMessages(options.messages),
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        stream: true,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Ollama API error: ${response.status} - ${error}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('Failed to read response stream');
    }

    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          
          try {
            const chunk = JSON.parse(trimmed);
            const delta = chunk.choices?.[0]?.delta?.content || '';
            
            if (delta) {
              yield {
                id: chunk.id || this.generateId(),
                delta,
                finishReason: chunk.choices?.[0]?.finish_reason,
              };
            }
          } catch {
            // Skip invalid JSON
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}

/**
 * Factory function to create Ollama provider
 */
export function createOllamaProvider(): OllamaProvider {
  return new OllamaProvider();
}
