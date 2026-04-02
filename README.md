# SEO RAG: Product Description Generator

NestJS MVP that generates structured SEO copy for e-commerce products using:

- retrieval from a local knowledge base
- local transformer embeddings via Hugging Face Transformers
- a Flowise prediction endpoint for final text generation
- Zod validation for input and output contracts

## Overview

- [Stack](#stack)
- [Architecture](#architecture)
- [Retrieval Flow](#retrieval-flow)
- [Request Lifecycle](#request-lifecycle)
- [Project Structure](#project-structure)
- [Setup](#setup)
- [Running the Project](#running-the-project)
- [Knowledge Base and Ingestion](#knowledge-base-and-ingestion)
- [API](#api)
- [Environment Variables](#environment-variables)

## Stack

- NestJS
- TypeScript
- LangChain JS
- MemoryVectorStore
- Flowise
- Zod
- `@huggingface/transformers`

## Architecture

```text
Client
  |
  v
POST /api/generate-seo
  |
  v
SeoController
  |
  v
SeoService
  |
  +--> VectorStoreService
  |      |
  |      +--> chunk local knowledge base
  |      +--> create local embeddings
  |      +--> similarity search
  |
  +--> PromptBuilder
  |      |
  |      +--> combine product data + retrieved context
  |
  +--> FlowiseClient
         |
         +--> POST prompt to Flowise prediction API
                |
                v
           raw JSON-like text
                |
                v
        parse + validate with SeoResponseSchema
                |
                v
      { title, meta_description, h1, description, bullets }
```

## Retrieval Flow

```text
knowledge-base/seo-guidelines.txt
  |
  v
RecursiveCharacterTextSplitter
chunkSize=500
chunkOverlap=80
  |
  v
LocalTransformersEmbeddings
default model: Supabase/gte-small
  |
  v
MemoryVectorStore
  |
  v
similaritySearch(query, topK=4)
  |
  v
joined context
  |
  v
PromptBuilder -> Flowise
```

## Request Lifecycle

```text
1. Validate request body with GenerateSeoSchema
2. Build retrieval query from product_name + category + keywords
3. Fetch top 4 relevant chunks from MemoryVectorStore
4. Build prompt with retrieved context
5. Send prompt to Flowise prediction endpoint
6. Strip markdown fences if present
7. Parse JSON
8. Validate response with SeoResponseSchema
9. Return structured SEO payload
```

## Project Structure

```text
seo-rag/
├── src/
│   ├── app.module.ts
│   ├── main.ts
│   ├── common/
│   │   └── zod-validation.pipe.ts
│   ├── flowise/
│   │   ├── flowise.client.ts
│   │   └── flowise.module.ts
│   ├── prompt/
│   │   └── prompt.builder.ts
│   ├── seo/
│   │   ├── dto/
│   │   │   └── generate-seo.dto.ts
│   │   ├── schemas/
│   │   │   └── seo-response.schema.ts
│   │   ├── seo.controller.ts
│   │   ├── seo.module.ts
│   │   └── seo.service.ts
│   └── vector-store/
│       ├── local-transformers.embeddings.ts
│       ├── vector-store.module.ts
│       └── vector-store.service.ts
├── scripts/
│   └── ingest.ts
├── knowledge-base/
│   └── seo-guidelines.txt
├── .env.example
├── .env.flowise.example
├── docker-compose.flowise.yml
├── package.json
└── tsconfig.json
```

## Setup

### 1. Install project dependencies

```bash
npm install
```

### 2. Configure the app

```bash
cp .env.example .env
```

Set values in `.env`:

```env
FLOWISE_API_URL=http://localhost:3000/api/v1/prediction/YOUR_FLOW_ID
FLOWISE_API_KEY=
EMBEDDING_MODEL=Supabase/gte-small
EMBEDDING_CACHE_DIR=.cache/transformers
PORT=4000
FLOWISE_TIMEOUT_MS=15000
```

Notes:

- `FLOWISE_API_URL` is required by the Nest app at startup.
- Local embedding models are downloaded on first use and cached in `.cache/transformers`.

### 3. Start Flowise with Docker

```bash
cp .env.flowise.example .env.flowise
docker compose -f docker-compose.flowise.yml up -d
```

Then open `http://localhost:3000`.

Create a flow that accepts a `question` input and returns JSON text. A minimal setup is:

- an LLM node
- a prompt node
- an LLM Chain node

Recommended system instruction:

```text
You are an expert SEO copywriter. Always respond in valid JSON only.

Return exactly this JSON shape:
{
  "title": "...",
  "meta_description": "...",
  "h1": "...",
  "description": "...",
  "bullets": ["...", "...", "...", "...", "..."]
}

User request:
{question}
```

After creating the flow, copy its prediction endpoint URL into `FLOWISE_API_URL`.

To stop Flowise:

```bash
docker compose -f docker-compose.flowise.yml stop
```

To remove the container:

```bash
docker compose -f docker-compose.flowise.yml down
```

## Running the Project

### Build

```bash
npm run build
```

### Development

```bash
npm run start:dev
```

### Production

```bash
npm start
```

The API will be available at `http://localhost:4000/api`.

## Knowledge Base and Ingestion

The application and the ingestion script do not behave exactly the same:

- On server startup, `VectorStoreService` indexes only `knowledge-base/seo-guidelines.txt`.
- The standalone ingestion script reads all `.txt` files in `knowledge-base/`.

Run the ingestion script to verify chunking and retrieval:

```bash
npm run ingest
```

Expected output includes:

- number of files loaded
- number of chunks created
- top retrieval results for several test queries

## API

### Endpoint

`POST /api/generate-seo`

### Request body

```json
{
  "product_name": "Nike Air Max 270",
  "category": "Footwear",
  "keywords": ["running shoes", "air cushion", "men's sneakers", "lightweight"]
}
```

### Input validation

| Field | Type | Constraints |
|---|---|---|
| `product_name` | `string` | 2 to 200 characters |
| `category` | `string` | 2 to 100 characters |
| `keywords` | `string[]` | 1 to 10 items, each non-empty after trim |

### Response shape

```json
{
  "title": "Nike Air Max 270 – Men's Lightweight Running Shoes",
  "meta_description": "Shop Nike Air Max 270 men's sneakers with superior air cushion technology. Lightweight design for all-day comfort. Free shipping. Order now.",
  "h1": "Nike Air Max 270 Men's Running Shoes – Ultimate Air Cushion Comfort",
  "description": "Experience next-level performance with the Nike Air Max 270...",
  "bullets": [
    "Largest Air unit ever seen in lifestyle footwear for all-day cushioning",
    "Lightweight mesh upper keeps your feet cool and comfortable",
    "Rubber outsole provides durable traction on any surface",
    "Available in 12 colours to match any outfit or style",
    "Padded collar and tongue for a secure, snug fit"
  ]
}
```

### Output validation

The app validates the Flowise response with `SeoResponseSchema`:

- `title`: 10 to 70 chars
- `meta_description`: 50 to 170 chars
- `h1`: 5 to 120 chars
- `description`: at least 100 chars
- `bullets`: 3 to 8 items

### Error responses

| Status | Scenario |
|---|---|
| `400` | Request body failed Zod validation |
| `422` | Flowise returned invalid JSON or failed response schema validation |
| `503` | Flowise timed out or was unavailable |

## Example Request

```bash
curl -X POST http://localhost:4000/api/generate-seo \
  -H "Content-Type: application/json" \
  -d '{
    "product_name": "Sony WH-1000XM5",
    "category": "Electronics",
    "keywords": ["noise cancelling headphones", "wireless", "30hr battery", "premium audio"]
  }'
```

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `FLOWISE_API_URL` | Yes | Full Flowise prediction endpoint URL |
| `FLOWISE_API_KEY` | No | Bearer token for Flowise if auth is enabled |
| `EMBEDDING_MODEL` | No | Local Hugging Face embedding model id |
| `EMBEDDING_CACHE_DIR` | No | Local cache directory for downloaded embedding models |
| `PORT` | No | Nest server port, defaults to `4000` |
| `FLOWISE_TIMEOUT_MS` | No | Flowise request timeout in milliseconds, defaults to `15000` |
