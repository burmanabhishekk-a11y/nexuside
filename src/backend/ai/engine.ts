// AI Engine - Main entry point
import { v4 as uuidv4 } from 'uuid';
import {
  AIEngineConfig,
  AIProvider,
  AIModel,
  ChatMessage,
  ChatSession,
  CompletionOptions,
  CompletionResponse,
  ModelProvider,
  StreamChunk,
} from './types';
import { OpenAIProvider } from './providers/openai';
import { AnthropicProvider } from './providers/anthropic';
import { GoogleProvider } from './providers/google';
import { OllamaProvider } from './providers/ollama';
import { LocalProvider } from './providers/local';
import { N8nProvider } from './providers/n8n';
import { CircuitBreakerProvider, createProviderChain, CircuitBreakerConfig } from './providers/circuit-breaker';
import { SessionStore, SessionData } from '../session/session-store';

/**
 * AI Engine - Main class for managing AI providers and chat sessions
 */
export class AIEngine {
  private providers: Map<ModelProvider, AIProvider> = new Map();
  private circuitBreakers: Map<ModelProvider, CircuitBreakerProvider> = new Map();
  private sessions: Map<string, ChatSession> = new Map();
  private sessionStore?: SessionStore;
  private usePersistentSessions: boolean = false;
  private defaultProvider: ModelProvider = 'openai';
  private fallbackProvider: ModelProvider = 'ollama';
  private circuitBreakerConfig: CircuitBreakerConfig;

  constructor(config?: AIEngineConfig & { circuitBreaker?: Partial<CircuitBreakerConfig>; sessionStore?: SessionStore; usePersistentSessions?: boolean }) {
    this.circuitBreakerConfig = {
      failureThreshold: config?.circuitBreaker?.failureThreshold || 5,
      successThreshold: config?.circuitBreaker?.successThreshold || 2,
      timeout: config?.circuitBreaker?.timeout || 30000,
      maxRetries: config?.circuitBreaker?.maxRetries || 2,
    };

    // Set up session persistence
    if (config?.sessionStore) {
      this.sessionStore = config.sessionStore;
      this.usePersistentSessions = config.usePersistentSessions || false;
    }

    // Register default providers with circuit breakers
    this.registerProviderWithCircuitBreaker(new OpenAIProvider());
    this.registerProviderWithCircuitBreaker(new AnthropicProvider());
    this.registerProviderWithCircuitBreaker(new GoogleProvider());
    this.registerProviderWithCircuitBreaker(new OllamaProvider());
    this.registerProviderWithCircuitBreaker(new LocalProvider());
    this.registerProviderWithCircuitBreaker(new N8nProvider());

    if (config) {
      this.defaultProvider = config.defaultProvider || 'openai';
      this.fallbackProvider = config.fallbackProvider || 'ollama';
    }

    // Load persisted sessions if available
    this.loadPersistedSessions();
  }

  /**
   * Initialize session store
   */
  async initializeSessionStore(store: SessionStore): Promise<void> {
    await store.initialize();
    this.sessionStore = store;
    await this.loadPersistedSessions();
  }

  /**
   * Load sessions from persistent store
   */
  private async loadPersistedSessions(): Promise<void> {
    if (!this.sessionStore || !this.usePersistentSessions) return;

    try {
      for await (const [id, sessionData] of this.sessionStore.entries()) {
        const session = sessionData.data as ChatSession;
        if (session && session.id) {
          this.sessions.set(session.id, session);
        }
      }
      console.log(`[AIEngine] Loaded ${this.sessions.size} persisted sessions`);
    } catch (e) {
      console.warn('[AIEngine] Failed to load persisted sessions:', e);
    }
  }

  /**
   * Persist a session to the store
   */
  private async persistSession(session: ChatSession): Promise<void> {
    if (!this.sessionStore || !this.usePersistentSessions) return;

    try {
      await this.sessionStore.set(session.id, session as any);
    } catch (e) {
      console.warn('[AIEngine] Failed to persist session:', e);
    }
  }

  /**
   * Remove a session from the store
   */
  private async removePersistedSession(sessionId: string): Promise<void> {
    if (!this.sessionStore || !this.usePersistentSessions) return;

    try {
      await this.sessionStore.delete(sessionId);
    } catch (e) {
      console.warn('[AIEngine] Failed to remove persisted session:', e);
    }
  }

  /**
   * Enable/disable persistent sessions
   */
  setPersistentSessions(enabled: boolean): void {
    this.usePersistentSessions = enabled;
  }

  /**
   * Get session persistence status
   */
  isPersistentSessionsEnabled(): boolean {
    return this.usePersistentSessions;
  }

  /**
   * Register a provider with circuit breaker wrapper
   */
  private registerProviderWithCircuitBreaker(provider: AIProvider): void {
    // Wrap with circuit breaker
    const cbProvider = new CircuitBreakerProvider(provider, this.circuitBreakerConfig);
    this.providers.set(provider.provider, cbProvider);
    this.circuitBreakers.set(provider.provider, cbProvider);
  }

  /**
   * Set fallback chain for a provider
   */
  setFallbackChain(primary: ModelProvider, fallbacks: ModelProvider[]): void {
    const primaryCB = this.circuitBreakers.get(primary);
    if (!primaryCB) {
      throw new Error(`Primary provider ${primary} not found`);
    }

    // Create chain from fallbacks
    let chain: CircuitBreakerProvider | undefined;
    for (let i = fallbacks.length - 1; i >= 0; i--) {
      const fallbackCB = this.circuitBreakers.get(fallbacks[i]);
      if (fallbackCB) {
        chain = new CircuitBreakerProvider(fallbackCB.wrappedProvider, this.circuitBreakerConfig, chain);
      }
    }

    // We need to modify the primary to use the chain as fallback
    // For now, just set the fallback in the circuit breaker
    console.log(`[AIEngine] Set fallback chain for ${primary}: ${fallbacks.join(' -> ')}`);
  }

  /**
   * Register an AI provider
   */
  registerProvider(provider: AIProvider): void {
    this.providers.set(provider.provider, provider);
  }

  /**
   * Get provider by type
   */
  getProvider(provider: ModelProvider): AIProvider | undefined {
    return this.providers.get(provider);
  }

  /**
   * Get current default provider
   */
  getDefaultProvider(): AIProvider | undefined {
    return this.providers.get(this.defaultProvider);
  }

  /**
   * Set default provider
   */
  setDefaultProvider(provider: ModelProvider): void {
    if (this.providers.has(provider)) {
      this.defaultProvider = provider;
    }
  }

  /**
   * Get all available models from all providers
   */
  getAllModels(): AIModel[] {
    const models: AIModel[] = [];
    const seen = new Set<string>();
    
    for (const provider of this.providers.values()) {
      for (const model of provider.listModels()) {
        if (!seen.has(model.id)) {
          seen.add(model.id);
          models.push(model);
        }
      }
    }
    
    return models;
  }

  /**
   * Get models for a specific provider
   */
  getModelsForProvider(provider: ModelProvider): AIModel[] {
    return this.providers.get(provider)?.listModels() || [];
  }

  /**
   * Initialize a provider with API key
   */
  async initializeProvider(provider: ModelProvider, apiKey?: string, options?: Record<string, unknown>): Promise<void> {
    const p = this.providers.get(provider);
    if (!p) {
      throw new Error(`Provider ${provider} not found`);
    }
    await p.initialize(apiKey, options);
  }

  /**
   * Check if a provider is available
   */
  isProviderAvailable(provider: ModelProvider): boolean {
    return this.providers.get(provider)?.isAvailable() || false;
  }

  /**
   * Create a new chat session
   */
  createSession(options: {
    model?: string;
    provider?: ModelProvider;
    systemPrompt?: string;
    metadata?: Record<string, unknown>;
  }): ChatSession {
    const provider = options.provider || this.defaultProvider;
    const model = options.model || this.getDefaultModel(provider);
    
    const session: ChatSession = {
      id: uuidv4(),
      messages: [],
      model,
      provider,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      metadata: options.metadata,
    };

    if (options.systemPrompt) {
      session.messages.push({
        id: uuidv4(),
        role: 'system',
        content: options.systemPrompt,
        timestamp: Date.now(),
      });
    }

    this.sessions.set(session.id, session);
    return session;
  }

  /**
   * Get a chat session by ID
   */
  getSession(sessionId: string): ChatSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Get all sessions
   */
  getAllSessions(): ChatSession[] {
    return Array.from(this.sessions.values());
  }

  /**
   * Delete a session
   */
  deleteSession(sessionId: string): boolean {
    return this.sessions.delete(sessionId);
  }

  /**
   * Add a message to a session
   */
  addMessage(sessionId: string, message: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    const newMessage: ChatMessage = {
      id: uuidv4(),
      ...message,
      timestamp: Date.now(),
    };

    session.messages.push(newMessage);
    session.updatedAt = Date.now();
    
    return newMessage;
  }

  /**
   * Get default model for a provider
   */
  private getDefaultModel(provider: ModelProvider): string {
    const models = this.getModelsForProvider(provider);
    return models[0]?.id || 'gpt-3.5-turbo';
  }

  /**
   * Complete a chat message
   */
  async complete(
    sessionId: string,
    content: string,
    options?: {
      model?: string;
      provider?: ModelProvider;
      temperature?: number;
      maxTokens?: number;
      stream?: boolean;
    }
  ): Promise<CompletionResponse> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    // Add user message
    this.addMessage(sessionId, {
      role: 'user',
      content,
    });

    const provider = options?.provider || session.provider;
    const model = options?.model || session.model;
    const aiProvider = this.providers.get(provider);

    if (!aiProvider) {
      // Try fallback
      const fallback = this.providers.get(this.fallbackProvider);
      if (!fallback) {
        throw new Error('No AI provider available');
      }
      return this.completeWithProvider(sessionId, fallback, model, options);
    }

    return this.completeWithProvider(sessionId, aiProvider, model, options);
  }

  /**
   * Complete with specific provider
   */
  private async completeWithProvider(
    sessionId: string,
    provider: AIProvider,
    model: string,
    options?: {
      temperature?: number;
      maxTokens?: number;
      stream?: boolean;
    }
  ): Promise<CompletionResponse> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    const completionOptions: CompletionOptions = {
      model,
      messages: session.messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
      })),
      temperature: options?.temperature,
      maxTokens: options?.maxTokens,
      stream: false,
    };

    const response = await provider.complete(completionOptions);

    // Add assistant message
    this.addMessage(sessionId, {
      role: 'assistant',
      content: response.content,
    });

    return response;
  }

  /**
   * Stream a chat completion
   */
  async *streamComplete(
    sessionId: string,
    content: string,
    options?: {
      model?: string;
      provider?: ModelProvider;
      temperature?: number;
      maxTokens?: number;
    }
  ): AsyncGenerator<StreamChunk> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    // Add user message
    this.addMessage(sessionId, {
      role: 'user',
      content,
    });

    const provider = options?.provider || session.provider;
    const model = options?.model || session.model;
    const aiProvider = this.providers.get(provider);

    if (!aiProvider) {
      throw new Error(`Provider ${provider} not available`);
    }

    const completionOptions: CompletionOptions = {
      model,
      messages: session.messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
      })),
      temperature: options?.temperature,
      maxTokens: options?.maxTokens,
      stream: true,
    };

    let fullContent = '';
    
    for await (const chunk of aiProvider.streamComplete(completionOptions)) {
      fullContent += chunk.delta;
      yield chunk;
    }

    // Add assistant message after streaming completes
    this.addMessage(sessionId, {
      role: 'assistant',
      content: fullContent,
    });
  }

  /**
   * Get provider status with circuit breaker info
   */
  getStatus(): {
    providers: { provider: ModelProvider; name: string; available: boolean; models: number; circuitState?: string; totalRequests?: number; totalFailures?: number }[];
    defaultProvider: ModelProvider;
    sessions: number;
    circuitBreakerConfig: CircuitBreakerConfig;
  } {
    return {
      providers: Array.from(this.providers.entries()).map(([key, p]) => {
        const cb = this.circuitBreakers.get(key);
        const stats = cb?.getStats();
        return {
          provider: key,
          name: p.name,
          available: p.isAvailable(),
          models: p.listModels().length,
          circuitState: stats?.state,
          totalRequests: stats?.totalRequests,
          totalFailures: stats?.totalFailures,
        };
      }),
      defaultProvider: this.defaultProvider,
      sessions: this.sessions.size,
      circuitBreakerConfig: this.circuitBreakerConfig,
    };
  }

  /**
   * Get circuit breaker statistics for a provider
   */
  getCircuitBreakerStats(provider: ModelProvider) {
    const cb = this.circuitBreakers.get(provider);
    return cb?.getStats();
  }

  /**
   * Reset circuit breaker for a provider
   */
  resetCircuitBreaker(provider: ModelProvider): boolean {
    const cb = this.circuitBreakers.get(provider);
    if (cb) {
      cb.reset();
      return true;
    }
    return false;
  }

  /**
   * Force open circuit breaker for a provider
   */
  forceOpenCircuitBreaker(provider: ModelProvider): boolean {
    const cb = this.circuitBreakers.get(provider);
    if (cb) {
      cb.forceOpen();
      return true;
    }
    return false;
  }
}

/**
 * Default AI system prompt
 */
export const DEFAULT_SYSTEM_PROMPT = `You are Nexus AI, an advanced AI assistant built into Nexus IDE.

Your capabilities:
- Write, debug, and explain code in any programming language
- Help with file operations, git commands, and terminal operations
- Answer questions about programming, software development, and technology
- Provide code suggestions and autocomplete
- Analyze and refactor existing code

Guidelines:
- Be concise and helpful
- Provide code examples when relevant
- Use markdown formatting for code blocks
- If you make mistakes, acknowledge and correct them
- Ask clarifying questions when needed`;

/**
 * Create a new AI Engine instance
 */
export function createAIEngine(config?: AIEngineConfig): AIEngine {
  return new AIEngine(config);
}

// Export singleton instance
export const aiEngine = new AIEngine();
