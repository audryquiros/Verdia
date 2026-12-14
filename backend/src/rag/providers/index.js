import { env } from '../../config/env.js';
import { LlmProvider } from './llmProvider.js';
import { GroqLlmProvider } from './groqProvider.js';

export function createLlmProvider(model = env.GROQ_MODEL) {
  if (!env.GROQ_API_KEY) return new LlmProvider();
  return new GroqLlmProvider({ apiKey: env.GROQ_API_KEY, model });
}
