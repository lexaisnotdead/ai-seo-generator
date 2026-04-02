import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { MemoryVectorStore } from 'langchain/vectorstores/memory';
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { Document } from '@langchain/core/documents';
import * as fs from 'fs';
import * as path from 'path';
import { LocalTransformersEmbeddings } from './local-transformers.embeddings';

const KNOWLEDGE_BASE_PATH = path.resolve(
  __dirname,
  '../../knowledge-base/seo-guidelines.txt',
);

@Injectable()
export class VectorStoreService implements OnModuleInit {
  private readonly logger = new Logger(VectorStoreService.name);
  private store!: MemoryVectorStore;

  // ── Init: load knowledge base on startup ───────────────────────────────────

  async onModuleInit(): Promise<void> {
    this.logger.log('Initialising in-memory vector store…');

    const embeddings = new LocalTransformersEmbeddings();

    const docs = await this.loadAndChunkDocuments();

    this.store = await MemoryVectorStore.fromDocuments(docs, embeddings);
    this.logger.log(`Vector store ready — ${docs.length} chunks indexed`);
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Returns the top-k most relevant chunks for the given query.
   * Returns [] if the store is not ready or an error occurs.
   */
  async retrieve(query: string, topK = 4): Promise<string[]> {
    if (!this.store) {
      this.logger.warn('Vector store not initialised, skipping retrieval');
      return [];
    }

    try {
      const results: Document[] = await this.store.similaritySearch(query, topK);
      return results.map((doc) => doc.pageContent);
    } catch (err) {
      this.logger.error(`Retrieval failed: ${(err as Error).message}`);
      return [];
    }
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  private async loadAndChunkDocuments(): Promise<Document[]> {
    if (!fs.existsSync(KNOWLEDGE_BASE_PATH)) {
      this.logger.warn(`Knowledge base not found at ${KNOWLEDGE_BASE_PATH}. Starting with empty store.`);
      return [];
    }

    const raw = fs.readFileSync(KNOWLEDGE_BASE_PATH, 'utf-8');

    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 500,
      chunkOverlap: 80,
      separators: ['\n\n', '\n', '. ', ' ', ''],
    });

    const docs = await splitter.createDocuments([raw]);
    this.logger.log(`Chunked knowledge base into ${docs.length} pieces`);
    return docs;
  }
}
