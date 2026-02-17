import { 
  AIProvider, 
  AIModel, 
  CompletionOptions, 
  CompletionResponse, 
  StreamChunk,
  ModelProvider 
} from '../types';

/**
 * Base class for all AI providers
 * Provides common functionality and enforces provider interface
 */
export abstract class BaseAIProvider implements AIProvider {
  abstract provider: ModelProvider;
  abstract name: string;
  models: AIModel[] = [];
  
  protected apiKey?: string;
  protected serverURL?: string;
  protected isInitialized = false;

  abstract initialize(apiKey?: string, options?: Record<string, unknown>): Promise<void>;
  abstract complete(options: CompletionOptions): Promise<CompletionResponse>;
  abstract streamComplete(options: CompletionOptions): AsyncGenerator<StreamChunk>;
  abstract isAvailable(): boolean;

  /**
   * Get list of available models
   */
  listModels(): AIModel[] {
    return this.models;
  }

  /**
   * Get model by ID
   */
  getModel(modelId: string): AIModel | undefined {
    return this.models.find(m => m.id === modelId);
  }

  /**
   * Check if model is supported
   */
  hasModel(modelId: string): boolean {
    return this.models.some(m => m.id === modelId);
  }

  /**
   * Format messages for provider-specific API
   */
  protected formatMessages(messages: CompletionOptions['messages']): unknown {
    return messages.map(msg => ({
      role: msg.role,
      content: msg.content,
      name: msg.name,
    }));
  }

  /**
   * Create completion response from provider data
   */
  protected createResponse(
    id: string, 
    model: string, 
    content: string,
    finishReason: CompletionResponse['finishReason'] = 'stop',
    usage?: CompletionResponse['usage']
  ): CompletionResponse {
    return {
      id,
      model,
      content,
      finishReason,
      usage,
    };
  }

  /**
   * Validate completion options
   */
  protected validateOptions(options: CompletionOptions): void {
    if (!options.model) {
      throw new Error('Model is required');
    }
    if (!options.messages || options.messages.length === 0) {
      throw new Error('Messages are required');
    }
    if (options.temperature !== undefined && (options.temperature < 0 || options.temperature > 2)) {
      throw new Error('Temperature must be between 0 and 2');
    }
  }

  /**
   * Generate unique ID for responses
   */
  protected generateId(): string {
    return `chatcmpl-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Abstract provider with common OpenAI-compatible API patterns
 */
export abstract class OpenAICompatibleProvider extends BaseAIProvider {
  protected defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  async complete(options: CompletionOptions): Promise<CompletionResponse> {
    this.validateOptions(options);
    
    const response = await fetch(`${this.serverURL}/chat/completions`, {
      method: 'POST',
      headers: {
        ...this.defaultHeaders,
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages: this.formatMessages(options.messages),
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        top_p: options.topP,
        frequency_penalty: options.frequencyPenalty,
        presence_penalty: options.presencePenalty,
        stop: options.stop,
        tools: options.tools,
        stream: false,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`AI API error: ${response.status} - ${error}`);
    }

    const data = await response.json() as any;
    const choice = data.choices[0];
    
    return this.createResponse(
      data.id,
      data.model,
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
        ...this.defaultHeaders,
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages: this.formatMessages(options.messages),
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        top_p: options.topP,
        stop: options.stop,
        stream: true,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`AI API error: ${response.status} - ${error}`);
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
          if (!trimmed || !trimmed.startsWith('data: ')) continue;
          
          const data = trimmed.slice(6);
          if (data === '[DONE]') return;

          try {
            const chunk = JSON.parse(data);
            const delta = chunk.choices[0]?.delta?.content || '';
            
            if (delta) {
              yield {
                id: chunk.id || this.generateId(),
                delta,
                finishReason: chunk.choices[0]?.finish_reason,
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
