import { 
  AIModel, 
  CompletionOptions, 
  CompletionResponse, 
  StreamChunk, 
  ModelProvider,
  AIProvider
} from '../types';
import { BaseAIProvider } from './base';

/**
 * n8n Provider Implementation
 * Sends chat completion requests to an n8n webhook
 */
export class N8nProvider extends BaseAIProvider {
  provider: ModelProvider = 'n8n';
  name = 'n8n';
  
  readonly models: AIModel[] = [
    {
      id: 'n8n-workflow',
      name: 'n8n Workflow',
      provider: 'n8n',
      contextWindow: 128000, // Theoretical limit, depends on workflow
      supportsStreaming: false, // Webhooks typically don't stream
      pricing: { input: 0, output: 0 },
    },
  ];

  async initialize(apiKey?: string, options?: Record<string, unknown>): Promise<void> {
    // For n8n, the "apiKey" can be treated as the webhook URL or part of it, 
    // but typically we'll want the full URL.
    // We will use the 'apiKey' parameter to store the Webhook URL for simplicity in this integration,
    // or look for N8N_WEBHOOK_URL env var.
    this.serverURL = apiKey || process.env.N8N_WEBHOOK_URL;
    
    if (!this.serverURL) {
      console.warn('n8n Webhook URL not provided. Provider will not be available until configured.');
    } else {
      this.isInitialized = true;
    }
  }

  isAvailable(): boolean {
    return !!this.serverURL && this.isInitialized;
  }

  async complete(options: CompletionOptions): Promise<CompletionResponse> {
    this.validateOptions(options);
    
    if (!this.serverURL) {
      throw new Error('n8n Webhook URL not configured');
    }

    try {
      const response = await fetch(this.serverURL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: options.model,
          messages: this.formatMessages(options.messages),
          temperature: options.temperature,
          max_tokens: options.maxTokens,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`n8n Webhook error: ${response.status} - ${error}`);
      }

      // Expecting a JSON response from n8n workflow
      // The workflow should return a JSON object with at least a 'content' field
      const data = await response.json() as any;
      
      return this.createResponse(
        data.id || this.generateId(),
        options.model,
        data.content || JSON.stringify(data), // Fallback if specific format isn't met
        'stop'
      );
    } catch (error) {
      console.error('Error calling n8n webhook:', error);
      throw error;
    }
  }

  async *streamComplete(options: CompletionOptions): AsyncGenerator<StreamChunk> {
    // n8n webhooks use standard HTTP response, streaming is not standard.
    // We will simulate a stream by just returning the full response as one chunk.
    const response = await this.complete(options);
    
    yield {
      id: response.id,
      delta: response.content,
      finishReason: response.finishReason || 'stop',
    };
  }
}

/**
 * Factory function to create n8n provider
 */
export function createN8nProvider(): N8nProvider {
  return new N8nProvider();
}
