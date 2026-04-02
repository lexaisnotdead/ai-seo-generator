/**
 * Ingestion Script
 * ----------------
 * Run with:  npm run ingest
 *
 * This script loads documents from knowledge-base/, splits them into chunks
 * using RecursiveCharacterTextSplitter, builds a MemoryVectorStore, and
 * runs a test query to verify retrieval is working correctly.
 *
 * In production you would persist the vector store to disk (Chroma, Pinecone, etc.)
 * For this MVP the store is rebuilt on every server start via VectorStoreService.onModuleInit()
 */

import * as dotenv from 'dotenv';
dotenv.config();

import * as fs from 'fs';
import * as path from 'path';
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { MemoryVectorStore } from 'langchain/vectorstores/memory';
import { Document } from '@langchain/core/documents';
import { LocalTransformersEmbeddings } from '../src/vector-store/local-transformers.embeddings';

const KB_DIR = path.resolve(__dirname, '../knowledge-base');

// ── Helpers ──────────────────────────────────────────────────────────────────

function loadTextFiles(dir: string): { content: string; filename: string }[] {
  if (!fs.existsSync(dir)) {
    console.error(`❌ Knowledge base directory not found: ${dir}`);
    process.exit(1);
  }

  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.txt'));
  if (files.length === 0) {
    console.warn('⚠️  No .txt files found in knowledge-base/');
    return [];
  }

  return files.map((filename) => ({
    filename,
    content: fs.readFileSync(path.join(dir, filename), 'utf-8'),
  }));
}

async function chunkDocuments(
  sources: { content: string; filename: string }[],
): Promise<Document[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 500,
    chunkOverlap: 80,
    separators: ['\n\n', '\n', '. ', ' ', ''],
  });

  const allDocs: Document[] = [];

  for (const source of sources) {
    const chunks = await splitter.createDocuments(
      [source.content],
      [{ source: source.filename }], // metadata per chunk
    );
    allDocs.push(...chunks);
    console.log(`  📄 ${source.filename} → ${chunks.length} chunks`);
  }

  return allDocs;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('🔍 SEO RAG — Ingestion Script\n');

  // 1. Load source files
  console.log(`📁 Loading files from: ${KB_DIR}`);
  const sources = loadTextFiles(KB_DIR);
  console.log(`   Found ${sources.length} file(s)\n`);

  // 2. Chunk
  console.log('✂️  Chunking documents…');
  const docs = await chunkDocuments(sources);
  console.log(`\n   Total chunks: ${docs.length}\n`);

  // 3. Embed + store
  console.log('🧠 Creating local transformer embeddings and building vector store…');
  const embeddings = new LocalTransformersEmbeddings();

  const store = await MemoryVectorStore.fromDocuments(docs, embeddings);
  console.log('   ✅ Vector store built\n');

  // 4. Test retrieval
  const testQueries = [
    'how long should a meta description be',
    'bullet points for clothing product',
    'electronics SEO keywords',
  ];

  console.log('🔎 Running test queries…\n');
  for (const query of testQueries) {
    const results = await store.similaritySearch(query, 2);
    console.log(`Query: "${query}"`);
    results.forEach((r, i) => {
      const preview = r.pageContent.slice(0, 120).replace(/\n/g, ' ');
      console.log(`  [${i + 1}] ${preview}…`);
    });
    console.log();
  }

  console.log('✅ Ingestion complete. The server will re-index on startup.');
  console.log('   To add more content, drop .txt files in knowledge-base/ and restart.\n');
}

main().catch((err) => {
  console.error('❌ Ingestion failed:', err);
  process.exit(1);
});
