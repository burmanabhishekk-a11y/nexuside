export { BaseAIProvider, OpenAICompatibleProvider } from './base';
export { OpenAIProvider, createOpenAIProvider } from './openai';
export { AnthropicProvider, createAnthropicProvider } from './anthropic';
export { GoogleProvider, createGoogleProvider } from './google';
export { OllamaProvider, createOllamaProvider } from './ollama';
export { LocalProvider, createLocalProvider } from './local';

import { OpenAIProvider } from './openai';
import { AnthropicProvider } from './anthropic';
import { GoogleProvider } from './google';
import { OllamaProvider } from './ollama';
import { LocalProvider } from './local';

/**
 * Get all available providers
 */
export function getAllProviders() {
  return [
    new OpenAIProvider(),
    new AnthropicProvider(),
    new GoogleProvider(),
    new OllamaProvider(),
    new LocalProvider(),
  ];
}
