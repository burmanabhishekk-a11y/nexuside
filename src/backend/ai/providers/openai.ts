import OpenAI from 'openai';
import { AIModel, CompletionOptions, CompletionResponse, StreamChunk, ModelProvider } from '../types';
import { OpenAICompatibleProvider } from './base';

/**
 * OpenAI Provider Implementation
 * Supports GPT-4, GPT-4 Turbo, GPT-3.5 Turbo, and compatible APIs
 */
export class OpenAIProvider extends OpenAICompatibleProvider {
  provider: ModelProvider = 'openai';
  name = 'OpenAI';
  
  private client?: OpenAI;

  readonly models: AIModel[] = [
    {
      id: 'gpt-4o',
      name: 'GPT-4o',
      provider: 'openai',
      contextWindow: 128000,
      maxOutputTokens: 16384,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 5.0, output: 15.0 },
    },
    {
      id: 'gpt-4-turbo',
      name: 'GPT-4 Turbo',
      provider: 'openai',
      contextWindow: 128000,
      maxOutputTokens: 4096,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 10.0, output: 30.0 },
    },
    {
      id: 'gpt-4',
      name: 'GPT-4',
      provider: 'openai',
      contextWindow: 8192,
      maxOutputTokens: 4096,
      supportsStreaming: true,
      pricing: { input: 30.0, output: 60.0 },
    },
    {
      id: 'gpt-3.5-turbo',
      name: 'GPT-3.5 Turbo',
      provider: 'openai',
      contextWindow: 16385,
      maxOutputTokens: 4096,
      supportsStreaming: true,
      pricing: { input: 0.5, output: 1.5 },
    },
  ];

  async initialize(apiKey?: string, options?: Record<string, unknown>): Promise<void> {
    this.apiKey = apiKey || process.env.OPENAI_API_KEY;
    this.serverURL = (options?.baseURL as string) || 'https://api.openai.com/v1';
    
    if (!this.apiKey) {
      throw new Error('OpenAI API key is required');
    }

    this.client = new OpenAI({
      apiKey: this.apiKey,
      baseURL: this.serverURL,
    });
    
    this.isInitialized = true;
  }

  isAvailable(): boolean {
    return !!this.apiKey && this.isInitialized;
  }

  async complete(options: CompletionOptions): Promise<CompletionResponse> {
    this.validateOptions(options);
    
    if (!this.client) {
      throw new Error('OpenAI client not initialized');
    }

    const response = await this.client.chat.completions.create({
      model: options.model,
      messages: options.messages as unknown as OpenAI.Chat.ChatCompletionMessageParam[],
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      top_p: options.topP,
      frequency_penalty: options.frequencyPenalty,
      presence_penalty: options.presencePenalty,
      stop: options.stop,
    });

    const choice = response.choices[0];
    
    return this.createResponse(
      response.id,
      response.model,
      choice.message.content || '',
      choice.finish_reason as CompletionResponse['finishReason'],
      response.usage ? {
        inputTokens: response.usage.prompt_tokens,
        outputTokens: response.usage.completion_tokens,
        totalTokens: response.usage.total_tokens,
      } : undefined
    );
  }

  async *streamComplete(options: CompletionOptions): AsyncGenerator<StreamChunk> {
    this.validateOptions(options);
    
    if (!this.client) {
      throw new Error('OpenAI client not initialized');
    }

    const stream = await this.client.chat.completions.create({
      model: options.model,
      messages: options.messages as unknown as OpenAI.Chat.ChatCompletionMessageParam[],
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      top_p: options.topP,
      stop: options.stop,
      stream: true,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || '';
      
      if (delta) {
        yield {
          id: chunk.id || this.generateId(),
          delta,
          finishReason: chunk.choices[0]?.finish_reason || undefined,
        };
      }
    }
  }
}

/**
 * Factory function to create OpenAI provider
 */
export function createOpenAIProvider(): OpenAIProvider {
  return new OpenAIProvider();
}
