// ===== Circuit Breaker for AI Providers =====
// Provides fault tolerance with automatic failover

import { AIProvider, CompletionOptions, CompletionResponse, StreamChunk, ModelProvider, AIModel } from '../types';

export interface CircuitBreakerConfig {
  failureThreshold: number;  // Failures before opening circuit
  successThreshold: number;   // Successes before closing circuit
  timeout: number;           // Time in ms before trying half-open
  maxRetries: number;        // Max retries per request
}

export interface ProviderState {
  provider: AIProvider;
  state: 'closed' | 'open' | 'half-open';
  failures: number;
  successes: number;
  lastFailure?: Error;
  lastAttempt: number;
  totalRequests: number;
  totalFailures: number;
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 5,
  successThreshold: 2,
  timeout: 30000, // 30 seconds
  maxRetries: 2,
};

export class CircuitBreakerProvider implements AIProvider {
  readonly provider: ModelProvider;
  readonly name: string;
  readonly models: AIModel[] = [];

  private config: CircuitBreakerConfig;
  private state: 'closed' | 'open' | 'half-open' = 'closed';
  private failures = 0;
  private successes = 0;
  private lastFailure?: Error;
  private lastAttempt = 0;
  private totalRequests = 0;
  private totalFailures = 0;

  public wrappedProvider: AIProvider;

  // For chain mode: next provider to fall back to
  private fallbackProvider?: CircuitBreakerProvider;

  constructor(
    wrappedProvider: AIProvider,
    config: Partial<CircuitBreakerConfig> = {},
    fallbackProvider?: CircuitBreakerProvider
  ) {
    this.wrappedProvider = wrappedProvider;
    this.provider = wrappedProvider.provider;
    this.name = `CircuitBreaker(${wrappedProvider.name})`;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.fallbackProvider = fallbackProvider;
  }

  async initialize(apiKey?: string, options?: Record<string, unknown>): Promise<void> {
    await this.wrappedProvider.initialize(apiKey, options);
  }

  async complete(options: CompletionOptions): Promise<CompletionResponse> {
    this.totalRequests++;

    // Check if circuit is open
    if (this.state === 'open') {
      // Try fallback if available
      if (this.fallbackProvider) {
        try {
          return await this.fallbackProvider.complete(options);
        } catch (fallbackError) {
          throw new Error(`All providers failed. Last error: ${this.lastFailure?.message}`);
        }
      }

      // Check if we should try half-open
      if (Date.now() - this.lastAttempt >= this.config.timeout) {
        this.state = 'half-open';
        this.successes = 0;
      } else {
        throw new Error(`Circuit breaker is open for ${this.provider}. Last error: ${this.lastFailure?.message}`);
      }
    }

    try {
      const result = await this.executeWithRetry(options, 'complete');
      this.onSuccess();
      return result;
    } catch (error: any) {
      this.onFailure(error);

      // Try fallback on failure
      if (this.fallbackProvider) {
        try {
          return await this.fallbackProvider.complete(options);
        } catch (fallbackError) {
          throw new Error(`All providers failed. Last error: ${error.message}`);
        }
      }

      throw error;
    }
  }

  async *streamComplete(options: CompletionOptions): AsyncGenerator<StreamChunk> {
    this.totalRequests++;

    // Check if circuit is open
    if (this.state === 'open') {
      if (this.fallbackProvider) {
        try {
          yield* this.fallbackProvider.streamComplete(options);
          return;
        } catch (fallbackError) {
          throw new Error(`All providers failed. Last error: ${this.lastFailure?.message}`);
        }
      }

      if (Date.now() - this.lastAttempt >= this.config.timeout) {
        this.state = 'half-open';
        this.successes = 0;
      } else {
        throw new Error(`Circuit breaker is open for ${this.provider}. Last error: ${this.lastFailure?.message}`);
      }
    }

    try {
      let fullContent = '';
      for await (const chunk of this.wrappedProvider.streamComplete(options)) {
        fullContent += chunk.delta;
        yield chunk;
      }
      this.onSuccess();
    } catch (error: any) {
      this.onFailure(error);

      if (this.fallbackProvider) {
        try {
          yield* this.fallbackProvider.streamComplete(options);
          return;
        } catch (fallbackError) {
          throw new Error(`All providers failed. Last error: ${error.message}`);
        }
      }

      throw error;
    }
  }

  isAvailable(): boolean {
    // Check underlying provider
    if (!this.wrappedProvider.isAvailable()) {
      return false;
    }

    // If circuit is open, not available unless fallback exists
    if (this.state === 'open' && !this.fallbackProvider) {
      return false;
    }

    // If circuit is half-open, check if enough time has passed
    if (this.state === 'half-open' && Date.now() - this.lastAttempt < this.config.timeout) {
      return false;
    }

    return true;
  }

  listModels() {
    return this.wrappedProvider.listModels();
  }

  private async executeWithRetry(
    options: CompletionOptions,
    method: 'complete' | 'streamComplete'
  ): Promise<CompletionResponse> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        if (method === 'complete') {
          return await this.wrappedProvider.complete(options);
        } else {
          // For streaming, we handle retries differently
          // Just return the first successful stream
          const chunks: StreamChunk[] = [];
          for await (const chunk of this.wrappedProvider.streamComplete(options)) {
            chunks.push(chunk);
          }
          return {
            id: chunks[0]?.id || 'unknown',
            model: options.model,
            content: chunks.map(c => c.delta).join(''),
            finishReason: (chunks[chunks.length - 1]?.finishReason || 'stop') as 'stop' | 'length' | 'tool_calls' | 'content_filter' | null,
          };
        }
      } catch (error: any) {
        lastError = error;

        // Don't retry on auth errors
        if (error.message?.includes('401') || error.message?.includes('authentication')) {
          throw error;
        }

        // Wait before retry (exponential backoff)
        if (attempt < this.config.maxRetries) {
          await this.sleep(Math.pow(2, attempt) * 100);
        }
      }
    }

    throw lastError;
  }

  private onSuccess(): void {
    this.failures = 0;
    this.lastFailure = undefined;

    if (this.state === 'half-open') {
      this.successes++;
      if (this.successes >= this.config.successThreshold) {
        this.state = 'closed';
        console.log(`[CircuitBreaker] Circuit closed for ${this.provider}`);
      }
    } else {
      this.state = 'closed';
    }
  }

  private onFailure(error: Error): void {
    this.failures++;
    this.lastFailure = error;
    this.totalFailures++;
    this.lastAttempt = Date.now();

    if (this.state === 'half-open') {
      this.state = 'open';
      console.log(`[CircuitBreaker] Circuit re-opened for ${this.provider} after half-open failure`);
    } else if (this.failures >= this.config.failureThreshold) {
      this.state = 'open';
      console.log(`[CircuitBreaker] Circuit opened for ${this.provider} after ${this.failures} failures`);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Get circuit breaker statistics
  getStats(): ProviderState {
    return {
      provider: this.wrappedProvider,
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      lastFailure: this.lastFailure,
      lastAttempt: this.lastAttempt,
      totalRequests: this.totalRequests,
      totalFailures: this.totalFailures,
    };
  }

  // Manually reset the circuit breaker
  reset(): void {
    this.state = 'closed';
    this.failures = 0;
    this.successes = 0;
    this.lastFailure = undefined;
    console.log(`[CircuitBreaker] Circuit manually reset for ${this.provider}`);
  }

  // Force open the circuit
  forceOpen(): void {
    this.state = 'open';
    console.log(`[CircuitBreaker] Circuit force-opened for ${this.provider}`);
  }

  // Force close the circuit
  forceClosed(): void {
    this.state = 'closed';
    this.failures = 0;
    this.successes = 0;
    console.log(`[CircuitBreaker] Circuit force-closed for ${this.provider}`);
  }
}

/**
 * Create a chain of circuit breakers with fallback
 * Returns the first provider in the chain
 */
export function createProviderChain(
  providers: AIProvider[],
  config?: Partial<CircuitBreakerConfig>
): CircuitBreakerProvider | undefined {
  if (providers.length === 0) return undefined;

  // Create chain in reverse order (last provider has no fallback)
  let chain: CircuitBreakerProvider | undefined;

  for (let i = providers.length - 1; i >= 0; i--) {
    chain = new CircuitBreakerProvider(providers[i], config, chain);
  }

  return chain;
}
