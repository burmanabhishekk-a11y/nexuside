import Anthropic from '@anthropic-ai/sdk';
import { AIModel, CompletionOptions, CompletionResponse, StreamChunk, ModelProvider } from '../types';
import { BaseAIProvider } from './base';

/**
 * Anthropic Provider Implementation
 * Supports Claude 3.5 Sonnet, Claude 3 Opus, Claude 3 Haiku
 */
export class AnthropicProvider extends BaseAIProvider {
  provider: ModelProvider = 'anthropic';
  name = 'Anthropic';
  
  private client?: Anthropic;

  readonly models: AIModel[] = [
    {
      id: 'claude-sonnet-4-20250514',
      name: 'Claude 4 Sonnet',
      provider: 'anthropic',
      contextWindow: 200000,
      maxOutputTokens: 8192,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 3.0, output: 15.0 },
    },
    {
      id: 'claude-3-5-sonnet-20241022',
      name: 'Claude 3.5 Sonnet',
      provider: 'anthropic',
      contextWindow: 200000,
      maxOutputTokens: 8192,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 3.0, output: 15.0 },
    },
    {
      id: 'claude-3-opus-20240229',
      name: 'Claude 3 Opus',
      provider: 'anthropic',
      contextWindow: 200000,
      maxOutputTokens: 4096,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 15.0, output: 75.0 },
    },
    {
      id: 'claude-3-5-haiku-20241022',
      name: 'Claude 3.5 Haiku',
      provider: 'anthropic',
      contextWindow: 200000,
      maxOutputTokens: 8192,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 0.8, output: 4.0 },
    },
    {
      id: 'claude-3-haiku-20240307',
      name: 'Claude 3 Haiku',
      provider: 'anthropic',
      contextWindow: 200000,
      maxOutputTokens: 4096,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 0.25, output: 1.25 },
    },
  ];

  async initialize(apiKey?: string, options?: Record<string, unknown>): Promise<void> {
    this.apiKey = apiKey || process.env.ANTHROPIC_API_KEY;
    
    if (!this.apiKey) {
      throw new Error('Anthropic API key is required');
    }

    this.client = new Anthropic({
      apiKey: this.apiKey,
    });
    
    this.isInitialized = true;
  }

  isAvailable(): boolean {
    return !!this.apiKey && this.isInitialized;
  }

  /**
   * Convert messages to Anthropic format
   */
  private convertMessages(messages: CompletionOptions['messages']): Anthropic.MessageParam[] {
    return messages.map(msg => ({
      role: msg.role === 'assistant' ? 'assistant' as const : msg.role === 'system' ? 'user' as const : msg.role as 'user' | 'assistant',
      content: msg.content,
    }));
  }

  async complete(options: CompletionOptions): Promise<CompletionResponse> {
    this.validateOptions(options);
    
    if (!this.client) {
      throw new Error('Anthropic client not initialized');
    }

    const response = await this.client.messages.create({
      model: options.model,
      messages: this.convertMessages(options.messages),
      temperature: options.temperature,
      max_tokens: options.maxTokens || 1024,
      top_p: options.topP,
      stop_sequences: options.stop,
    });

    const content = response.content[0];
    const textContent = content.type === 'text' ? content.text : '';

    return this.createResponse(
      response.id,
      response.model,
      textContent,
      response.stop_reason === 'end_turn' ? 'stop' : 
      response.stop_reason === 'max_tokens' ? 'length' : 
      response.stop_reason === 'tool_use' ? 'tool_calls' : undefined,
      {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      }
    );
  }

  async *streamComplete(options: CompletionOptions): AsyncGenerator<StreamChunk> {
    this.validateOptions(options);
    
    if (!this.client) {
      throw new Error('Anthropic client not initialized');
    }

    const stream = await this.client.messages.stream({
      model: options.model,
      messages: this.convertMessages(options.messages),
      temperature: options.temperature,
      max_tokens: options.maxTokens || 1024,
      top_p: options.topP,
      stop_sequences: options.stop,
    });

    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta') {
        const delta = chunk.delta.type === 'text_delta' ? chunk.delta.text : '';
        
        if (delta) {
          yield {
            id: chunk.delta.type === 'text_delta' ? (chunk as any).id || this.generateId() : this.generateId(),
            delta,
          };
        }
      } else if (chunk.type === 'message_delta') {
        yield {
          id: this.generateId(),
          delta: '',
          finishReason: chunk.delta.stop_reason || undefined,
        };
      }
    }
  }
}

/**
 * Factory function to create Anthropic provider
 */
export function createAnthropicProvider(): AnthropicProvider {
  return new AnthropicProvider();
}
