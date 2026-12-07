export class LlmProvider {
  configured = false;

  async generate() {
    throw new Error('LLM provider is not configured');
  }
}
