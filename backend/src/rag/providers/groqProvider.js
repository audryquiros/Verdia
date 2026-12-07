const GROQ_CHAT_COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions';
const REQUEST_TIMEOUT_MS = 25_000;

export class GroqLlmProvider {
  constructor({ apiKey, model, fetchImpl = globalThis.fetch }) {
    this.apiKey = apiKey;
    this.model = model;
    this.fetchImpl = fetchImpl;
    this.configured = Boolean(apiKey && model);
  }

  async generate({ systemPrompt, prompt, temperature = 0.2, maxTokens = 600, responseFormat = null }) {
    if (!this.apiKey) {
      const error = new Error('Falta configurar GROQ_API_KEY en el entorno del backend.');
      error.status = 503;
      throw error;
    }
    if (!this.model) {
      const error = new Error('Falta configurar GROQ_MODEL en el entorno del backend.');
      error.status = 503;
      throw error;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await this.fetchImpl(GROQ_CHAT_COMPLETIONS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt },
          ],
          temperature,
          max_completion_tokens: maxTokens,
          ...(responseFormat ? { response_format: responseFormat } : {}),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const providerError = await response.json().catch(() => ({}));
        const providerMessage = String(providerError?.error?.message || '');
        const usageLimit = response.status === 429
          && /token|quota|limit|rate/i.test(`${providerError?.error?.code || ''} ${providerMessage}`);
        const error = new Error(response.status === 429
          ? usageLimit
            ? 'El servicio de análisis alcanzó un límite de uso (solicitudes o tokens). Revisa la cuota disponible y vuelve a intentar más tarde.'
            : 'El servicio de análisis está temporalmente limitado. Inténtalo de nuevo en unos minutos.'
          : 'No se pudo completar la consulta con Groq. Revisa la configuración del proveedor.');
        error.status = response.status === 429 ? 429 : 502;
        throw error;
      }

      const payload = await response.json();
      const content = payload?.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) {
        const error = new Error('Groq devolvió una respuesta vacía.');
        error.status = 502;
        throw error;
      }

      return { text: content.trim(), model: payload.model || this.model };
    } catch (cause) {
      if (cause?.status) throw cause;
      const error = new Error(cause?.name === 'AbortError'
        ? 'Groq tardó demasiado en responder. Inténtalo de nuevo.'
        : 'No fue posible conectar con Groq.');
      error.status = 502;
      error.cause = cause;
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}
