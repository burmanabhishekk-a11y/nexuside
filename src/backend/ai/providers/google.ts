import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
import { AIModel, CompletionOptions, CompletionResponse, StreamChunk, ModelProvider } from '../types';
import { BaseAIProvider } from './base';

/**
 * Google Gemini Provider Implementation
 * Supports Gemini 1.5 Pro, Gemini 1.5 Flash, Gemini 1.0 Pro
 */
export class GoogleProvider extends BaseAIProvider {
  provider: ModelProvider = 'google';
  name = 'Google';
  
  private client?: GoogleGenerativeAI;
  private safetySettings?: Array<{
    category: HarmCategory;
    threshold: HarmBlockThreshold;
  }>;

  readonly models: AIModel[] = [
    {
      id: 'gemini-2.0-flash-exp',
      name: 'Gemini 2.0 Flash Experimental',
      provider: 'google',
      contextWindow: 1000000,
      maxOutputTokens: 8192,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 0.0, output: 0.0 },
    },
    {
      id: 'gemini-1.5-pro',
      name: 'Gemini 1.5 Pro',
      provider: 'google',
      contextWindow: 2000000,
      maxOutputTokens: 8192,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 1.25, output: 5.0 },
    },
    {
      id: 'gemini-1.5-flash',
      name: 'Gemini 1.5 Flash',
      provider: 'google',
      contextWindow: 1000000,
      maxOutputTokens: 8192,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 0.075, output: 0.3 },
    },
    {
      id: 'gemini-1.5-flash-8b',
      name: 'Gemini 1.5 Flash 8B',
      provider: 'google',
      contextWindow: 1000000,
      maxOutputTokens: 8192,
      supportsStreaming: true,
      supportsVision: true,
      pricing: { input: 0.0375, output: 0.15 },
    },
    {
      id: 'gemini-1.0-pro',
      name: 'Gemini 1.0 Pro',
      provider: 'google',
      contextWindow: 32768,
      maxOutputTokens: 2048,
      supportsStreaming: true,
      supportsVision: false,
      pricing: { input: 0.5, output: 1.5 },
    },
  ];

  async initialize(apiKey?: string, options?: Record<string, unknown>): Promise<void> {
    this.apiKey = apiKey || process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    
    if (!this.apiKey) {
      throw new Error('Google API key is required');
    }

    this.client = new GoogleGenerativeAI(this.apiKey);
    
    // Default safety settings
    this.safetySettings = [
      { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
      { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
      { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
      { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
    ];
    
    this.isInitialized = true;
  }

  isAvailable(): boolean {
    return !!this.apiKey && this.isInitialized;
  }

  /**
   * Convert messages to Google format
   */
  private convertMessages(messages: CompletionOptions['messages']): import('@google/generative-ai').Content[] {
    return messages.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));
  }

  async complete(options: CompletionOptions): Promise<CompletionResponse> {
    this.validateOptions(options);
    
    if (!this.client) {
      throw new Error('Google client not initialized');
    }

    const model = this.client.getGenerativeModel({
      model: options.model,
      safetySettings: this.safetySettings,
    });

    const generationConfig = {
      temperature: options.temperature,
      maxOutputTokens: options.maxTokens,
      topP: options.topP,
    };

    // Combine messages into a single prompt for Gemini
    const prompt = options.messages.map(m => 
      `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`
    ).join('\n\n');

    const result = await model.generateContent(
      prompt
    );

    const response = result.response;
    const text = response.text();

    return this.createResponse(
      this.generateId(),
      options.model,
      text,
      'stop'
    );
  }

  async *streamComplete(options: CompletionOptions): AsyncGenerator<StreamChunk> {
    this.validateOptions(options);
    
    if (!this.client) {
      throw new Error('Google client not initialized');
    }

    const model = this.client.getGenerativeModel({
      model: options.model,
      safetySettings: this.safetySettings,
    });

    const generationConfig = {
      temperature: options.temperature,
      maxOutputTokens: options.maxTokens,
      topP: options.topP,
    };

    // Combine messages into a single prompt for Gemini
    const prompt = options.messages.map(m => 
      `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`
    ).join('\n\n');

    const result = await model.generateContentStream(
      prompt
    );

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        yield {
          id: this.generateId(),
          delta: text,
        };
      }
    }
  }
}

/**
 * Factory function to create Google provider
 */
export function createGoogleProvider(): GoogleProvider {
  return new GoogleProvider();
}
