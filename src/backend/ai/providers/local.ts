import { AIModel, CompletionOptions, CompletionResponse, StreamChunk, ModelProvider } from '../types';
import { BaseAIProvider } from './base';

/**
 * Local AI Provider using Ollama
 * Supports running LLMs locally on the machine
 */
export class LocalProvider extends BaseAIProvider {
  provider: ModelProvider = 'local';
  name = 'Local AI';
  
  private availableModels: AIModel[] = [];

  readonly defaultModels: AIModel[] = [
    // Llama family
    { id: 'llama3.3', name: 'Llama 3.3 (70B)', provider: 'local', contextWindow: 128000, maxOutputTokens: 8192, supportsStreaming: true },
    { id: 'llama3.2', name: 'Llama 3.2', provider: 'local', contextWindow: 128000, maxOutputTokens: 8192, supportsStreaming: true },
    { id: 'llama3.1:70b', name: 'Llama 3.1 (70B)', provider: 'local', contextWindow: 128000, maxOutputTokens: 8192, supportsStreaming: true },
    { id: 'llama3.1', name: 'Llama 3.1', provider: 'local', contextWindow: 128000, maxOutputTokens: 8192, supportsStreaming: true },
    { id: 'llama3:70b', name: 'Llama 3 (70B)', provider: 'local', contextWindow: 8192, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'llama3:8b', name: 'Llama 3 (8B)', provider: 'local', contextWindow: 8192, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'llama3', name: 'Llama 3', provider: 'local', contextWindow: 8192, maxOutputTokens: 4096, supportsStreaming: true },
    // Mistral family
    { id: 'mistral:7b', name: 'Mistral (7B)', provider: 'local', contextWindow: 8192, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'mistral-nemo', name: 'Mistral Nemo', provider: 'local', contextWindow: 128000, maxOutputTokens: 4096, supportsStreaming: true },
    // Code models
    { id: 'codellama:70b', name: 'CodeLlama (70B)', provider: 'local', contextWindow: 16384, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'codellama:34b', name: 'CodeLlama (34B)', provider: 'local', contextWindow: 16384, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'codellama:13b', name: 'CodeLlama (13B)', provider: 'local', contextWindow: 16384, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'codellama:7b', name: 'CodeLlama (7B)', provider: 'local', contextWindow: 16384, maxOutputTokens: 4096, supportsStreaming: true },
    // Phi family
    { id: 'phi4', name: 'Phi-4', provider: 'local', contextWindow: 16000, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'phi3.5:14b', name: 'Phi-3.5 (14B)', provider: 'local', contextWindow: 16000, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'phi3.5', name: 'Phi-3.5', provider: 'local', contextWindow: 4096, maxOutputTokens: 2048, supportsStreaming: true },
    { id: 'phi3:14b', name: 'Phi-3 (14B)', provider: 'local', contextWindow: 4096, maxOutputTokens: 2048, supportsStreaming: true },
    { id: 'phi3', name: 'Phi-3', provider: 'local', contextWindow: 4096, maxOutputTokens: 2048, supportsStreaming: true },
    // Mixtral family
    { id: 'mixtral:8x22b', name: 'Mixtral (8x22B)', provider: 'local', contextWindow: 65536, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'mixtral:8x7b', name: 'Mixtral (8x7B)', provider: 'local', contextWindow: 32768, maxOutputTokens: 4096, supportsStreaming: true },
    // Qwen family
    { id: 'qwen2.5:72b', name: 'Qwen 2.5 (72B)', provider: 'local', contextWindow: 32768, maxOutputTokens: 8192, supportsStreaming: true },
    { id: 'qwen2.5:32b', name: 'Qwen 2.5 (32B)', provider: 'local', contextWindow: 32768, maxOutputTokens: 8192, supportsStreaming: true },
    { id: 'qwen2.5:14b', name: 'Qwen 2.5 (14B)', provider: 'local', contextWindow: 32768, maxOutputTokens: 8192, supportsStreaming: true },
    { id: 'qwen2.5:7b', name: 'Qwen 2.5 (7B)', provider: 'local', contextWindow: 32768, maxOutputTokens: 8192, supportsStreaming: true },
    { id: 'qwen2', name: 'Qwen 2', provider: 'local', contextWindow: 32768, maxOutputTokens: 8192, supportsStreaming: true },
    // Gemma family
    { id: 'gemma2:27b', name: 'Gemma 2 (27B)', provider: 'local', contextWindow: 8192, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'gemma2:9b', name: 'Gemma 2 (9B)', provider: 'local', contextWindow: 8192, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'gemma2', name: 'Gemma 2', provider: 'local', contextWindow: 8192, maxOutputTokens: 4096, supportsStreaming: true },
    // DeepSeek
    { id: 'deepseek-coder-v2:236b', name: 'DeepSeek Coder V2 (236B)', provider: 'local', contextWindow: 163840, maxOutputTokens: 8192, supportsStreaming: true },
    { id: 'deepseek-coder-v2', name: 'DeepSeek Coder V2', provider: 'local', contextWindow: 163840, maxOutputTokens: 8192, supportsStreaming: true },
    { id: 'deepseek-coder:33b', name: 'DeepSeek Coder (33B)', provider: 'local', contextWindow: 16384, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'deepseek-coder:6.7b', name: 'DeepSeek Coder (6.7B)', provider: 'local', contextWindow: 16384, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'deepseek-llm:67b', name: 'DeepSeek LLM (67B)', provider: 'local', contextWindow: 4096, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'deepseek-llm:7b', name: 'DeepSeek LLM (7B)', provider: 'local', contextWindow: 4096, maxOutputTokens: 4096, supportsStreaming: true },
    // WizardLM
    { id: 'WizardLM2:8x22b', name: 'WizardLM 2 (8x22B)', provider: 'local', contextWindow: 65536, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'WizardLM2:7b', name: 'WizardLM 2 (7B)', provider: 'local', contextWindow: 32768, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'wizardlm2', name: 'WizardLM 2', provider: 'local', contextWindow: 32768, maxOutputTokens: 4096, supportsStreaming: true },
    // Command R
    { id: 'command-r7b:7b', name: 'Command R (7B)', provider: 'local', contextWindow: 131072, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'command-r', name: 'Command R', provider: 'local', contextWindow: 131072, maxOutputTokens: 4096, supportsStreaming: true },
    // Granite
    { id: 'granite3-moe:3b', name: 'Granite 3 MoE (3B)', provider: 'local', contextWindow: 128000, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'granite3-moe', name: 'Granite 3 MoE', provider: 'local', contextWindow: 128000, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'granite3.0:8b', name: 'Granite 3.0 (8B)', provider: 'local', contextWindow: 128000, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'granite3.0', name: 'Granite 3.0', provider: 'local', contextWindow: 128000, maxOutputTokens: 4096, supportsStreaming: true },
    // DBRX
    { id: 'dbrx:132b', name: 'DBRX (132B)', provider: 'local', contextWindow: 32768, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'dbrx', name: 'DBRX', provider: 'local', contextWindow: 32768, maxOutputTokens: 4096, supportsStreaming: true },
    // Starling
    { id: 'starling-lm:7b-beta', name: 'Starling LM (7B)', provider: 'local', contextWindow: 8192, maxOutputTokens: 4096, supportsStreaming: true },
    { id: 'starling-lm', name: 'Starling LM', provider: 'local', contextWindow: 8192, maxOutputTokens: 4096, supportsStreaming: true },
  ];

  constructor() {
    super();
    this.models = this.defaultModels;
  }

  async initialize(apiKey?: string, options?: Record<string, unknown>): Promise<void> {
    this.serverURL = (options?.baseURL as string) || 'http://localhost:11434';
    this.apiKey = apiKey;
    await this.fetchAvailableModels();
    this.isInitialized = true;
  }

  private async fetchAvailableModels(): Promise<void> {
    try {
      const url = `${this.serverURL}/api/tags`;
      const response = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(5000) });
      if (response.ok) {
        const data = await response.json() as any;
        const installed = data.models?.map((m: { name: string }) => {
          const matched = this.defaultModels.find(dm => dm.id === m.name || dm.name.toLowerCase().includes(m.name.split(':')[0]));
          return { 
            id: m.name, 
            name: m.name, 
            provider: 'local' as ModelProvider, 
            contextWindow: matched?.contextWindow || 8192, 
            maxOutputTokens: matched?.maxOutputTokens || 4096, 
            supportsStreaming: matched?.supportsStreaming ?? true 
          };
        }) || [];
        const ids = new Set(installed.map((m: AIModel) => m.id));
        const missing = this.defaultModels.filter(dm => !ids.has(dm.id));
        this.models = [...installed, ...missing];
        this.availableModels = installed;
      }
    } catch {
      this.models = this.defaultModels;
    }
  }

  isAvailable(): boolean { return this.isInitialized; }
  listModels(): AIModel[] { return this.models; }
  getInstalledModels(): AIModel[] { return this.availableModels; }

  async checkConnection(): Promise<boolean> {
    try {
      const url = `${this.serverURL}/api/tags`;
      const response = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(5000) });
      return response.ok;
    } catch { return false; }
  }

  async pullModel(modelName: string): Promise<void> {
    const url = `${this.serverURL}/api/pull`;
    const response = await fetch(url, { 
      method: 'POST', 
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify({ name: modelName, stream: false }) 
    });
    if (!response.ok) throw new Error(`Failed to pull model: ${response.statusText}`);
    await this.fetchAvailableModels();
  }

  async complete(options: CompletionOptions): Promise<CompletionResponse> {
    this.validateOptions(options);
    const url = `${this.serverURL}/chat/completions`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json', 
        ...(this.apiKey ? { 'Authorization': `Bearer ${this.apiKey}` } : {}) 
      },
      body: JSON.stringify({ 
        model: options.model, 
        messages: this.formatMessages(options.messages), 
        temperature: options.temperature, 
        max_tokens: options.maxTokens, 
        stream: false 
      }),
    });
    if (!response.ok) throw new Error(`Local AI error: ${response.status}`);
    const data = await response.json() as any;
    const choice = data.choices[0];
    return this.createResponse(data.id || this.generateId(), data.model || options.model, choice.message.content, choice.finish_reason, data.usage);
  }

  async *streamComplete(options: CompletionOptions): AsyncGenerator<StreamChunk> {
    this.validateOptions(options);
    const url = `${this.serverURL}/chat/completions`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json', 
        ...(this.apiKey ? { 'Authorization': `Bearer ${this.apiKey}` } : {}) 
      },
      body: JSON.stringify({ 
        model: options.model, 
        messages: this.formatMessages(options.messages), 
        temperature: options.temperature, 
        max_tokens: options.maxTokens, 
        stream: true 
      }),
    });
    if (!response.ok) throw new Error(`Local AI error: ${response.status}`);
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Failed to read response stream');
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
            const delta = chunk.choices?.[0]?.Delta?.content || '';
            if (delta) yield { id: chunk.id || this.generateId(), delta, finishReason: chunk.choices?.[0]?.finish_reason };
          } catch { /* skip */ }
        }
      }
    } finally { reader.releaseLock(); }
  }
}

export function createLocalProvider(): LocalProvider { return new LocalProvider(); }
