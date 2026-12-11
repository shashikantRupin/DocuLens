import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env';
import { ServiceUnavailableError } from '../../utils/errors';
import { withProviderRetry } from '../../utils/retry';

export interface EmbeddingsProvider {
  embedTexts(texts: string[]): Promise<number[][]>;
  embedQuery(text: string): Promise<number[]>;
}

const BATCH_SIZE = 32;

class GeminiEmbeddingsProvider implements EmbeddingsProvider {
  private client: GoogleGenAI | null = null;

  private getClient(): GoogleGenAI {
    if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY.startsWith('your_')) {
      throw new ServiceUnavailableError(
        'Gemini API key is not configured. Please set GEMINI_API_KEY in backend/.env.'
      );
    }
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    }
    return this.client;
  }

  private async embedBatch(
    texts: string[],
    taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY'
  ): Promise<number[][]> {
    if (texts.length === 0) return [];
    const client = this.getClient();
    const allEmbeddings: number[][] = [];

    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts
        .slice(i, i + BATCH_SIZE)
        .map((t) => t.replace(/\s+/g, ' ').trim() || ' ');

      const response = await withProviderRetry(
        () =>
          client.models.embedContent({
            model: env.GEMINI_EMBEDDING_MODEL,
            contents: batch,
            config: {
              taskType,
              outputDimensionality: env.EMBEDDING_DIMENSIONS,
            },
          }),
        { providerName: 'Google Gemini Embeddings' }
      );

      const embeddings = response.embeddings || [];
      if (embeddings.length !== batch.length) {
        throw new ServiceUnavailableError(
          `Gemini embedding response count mismatch: expected ${batch.length}, got ${embeddings.length}`
        );
      }

      for (const item of embeddings) {
        const values = item.values;
        if (!values || values.length !== env.EMBEDDING_DIMENSIONS) {
          throw new ServiceUnavailableError(
            `Gemini embedding dimension mismatch: expected ${env.EMBEDDING_DIMENSIONS}, got ${values?.length ?? 0}`
          );
        }
        allEmbeddings.push(values);
      }
    }

    return allEmbeddings;
  }

  async embedTexts(texts: string[]): Promise<number[][]> {
    return this.embedBatch(texts, 'RETRIEVAL_DOCUMENT');
  }

  async embedQuery(text: string): Promise<number[]> {
    const [embedding] = await this.embedBatch([text], 'RETRIEVAL_QUERY');
    return embedding;
  }
}

export class EmbeddingsService implements EmbeddingsProvider {
  constructor(private provider: EmbeddingsProvider = new GeminiEmbeddingsProvider()) {}

  setProvider(provider: EmbeddingsProvider): void {
    this.provider = provider;
  }

  embedTexts(texts: string[]): Promise<number[][]> {
    return this.provider.embedTexts(texts);
  }

  embedQuery(text: string): Promise<number[]> {
    return this.provider.embedQuery(text);
  }
}

export const embeddingsService = new EmbeddingsService();
