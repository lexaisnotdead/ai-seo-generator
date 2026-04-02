import { Embeddings } from '@langchain/core/embeddings';
import * as path from 'path';

type FeatureExtractor = (
  input: string,
  options?: {
    normalize?: boolean;
    pooling?: 'cls' | 'mean';
  },
) => Promise<unknown>;

type LocalTransformersEmbeddingsOptions = {
  cacheDir?: string;
  modelName?: string;
};

export class LocalTransformersEmbeddings extends Embeddings {
  private readonly cacheDir: string;
  private readonly modelName: string;
  private extractorPromise?: Promise<FeatureExtractor>;

  constructor(options: LocalTransformersEmbeddingsOptions = {}) {
    super({});
    this.modelName =
      options.modelName ??
      process.env.EMBEDDING_MODEL ??
      'Supabase/gte-small';
    this.cacheDir =
      options.cacheDir ??
      process.env.EMBEDDING_CACHE_DIR ??
      path.resolve(process.cwd(), '.cache/transformers');
  }

  async embedDocuments(documents: string[]): Promise<number[][]> {
    return Promise.all(documents.map((document) => this.embedQuery(document)));
  }

  async embedQuery(document: string): Promise<number[]> {
    const extractor = await this.getExtractor();
    const output = await extractor(document, {
      pooling: 'mean',
      normalize: true,
    });

    return this.toVector(output);
  }

  private async getExtractor(): Promise<FeatureExtractor> {
    if (!this.extractorPromise) {
      this.extractorPromise = this.createExtractor();
    }

    return this.extractorPromise;
  }

  private async createExtractor(): Promise<FeatureExtractor> {
    const transformers = (await import(
      '@huggingface/transformers'
    )) as unknown as {
      env: {
        cacheDir: string;
      };
      pipeline: (
        task: 'feature-extraction',
        modelName: string,
      ) => Promise<FeatureExtractor>;
    };

    transformers.env.cacheDir = this.cacheDir;

    return transformers.pipeline('feature-extraction', this.modelName);
  }

  private toVector(output: unknown): number[] {
    if (
      output &&
      typeof output === 'object' &&
      'tolist' in output &&
      typeof output.tolist === 'function'
    ) {
      return this.unwrapVector(output.tolist());
    }

    return this.unwrapVector(output);
  }

  private unwrapVector(value: unknown): number[] {
    if (!Array.isArray(value)) {
      throw new Error('Embedding model returned an unexpected output format');
    }

    if (value.length === 0) {
      return [];
    }

    const first = value[0];

    if (typeof first === 'number') {
      return value as number[];
    }

    if (Array.isArray(first)) {
      return this.unwrapVector(first);
    }

    throw new Error('Embedding model returned a non-numeric vector');
  }
}
