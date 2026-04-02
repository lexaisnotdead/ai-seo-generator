import {
  Injectable,
  Logger,
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { GenerateSeoDto } from './dto/generate-seo.dto';
import { SeoResponse, SeoResponseSchema } from './schemas/seo-response.schema';
import { VectorStoreService } from '../vector-store/vector-store.service';
import { FlowiseClient } from '../flowise/flowise.client';
import { PromptBuilder } from '../prompt/prompt.builder';

@Injectable()
export class SeoService {
  private readonly logger = new Logger(SeoService.name);

  constructor(
    private readonly vectorStore: VectorStoreService,
    private readonly flowise: FlowiseClient,
    private readonly promptBuilder: PromptBuilder,
  ) {}

  async generate(dto: GenerateSeoDto): Promise<SeoResponse> {
    // ── 1. Retrieval ───────────────────────────────────────────────────────
    const query = `${dto.product_name} ${dto.category} ${dto.keywords.join(' ')}`;
    const chunks = await this.vectorStore.retrieve(query, 4);

    if (chunks.length === 0) {
      this.logger.warn('No chunks retrieved — generating without context (fallback)');
    } else {
      this.logger.debug(`Retrieved ${chunks.length} chunks`);
    }

    // ── 2. Prompt assembly ─────────────────────────────────────────────────
    const context = chunks.join('\n\n---\n\n');
    const prompt = this.promptBuilder.build({
      product_name: dto.product_name,
      category: dto.category,
      keywords: dto.keywords,
      context,
    });

    // ── 3. Generation via Flowise ──────────────────────────────────────────
    const raw = await this.flowise.predict(prompt);
    this.logger.debug(`Flowise raw response length: ${raw.length}`);

    // ── 4. Parse & validate JSON ───────────────────────────────────────────
    return this.parseAndValidate(raw);
  }

  // ── Private helpers ──────────────────────────────────────────────────────

  private parseAndValidate(raw: string): SeoResponse {
    // Strip potential markdown fences like ```json ... ```
    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      this.logger.error(`Failed to parse JSON from Flowise: ${cleaned.slice(0, 200)}`);
      throw new UnprocessableEntityException(
        'The generation service returned invalid JSON. Please retry.',
      );
    }

    const result = SeoResponseSchema.safeParse(parsed);
    if (!result.success) {
      const issues = result.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      this.logger.error(`Response schema validation failed: ${issues}`);
      throw new UnprocessableEntityException(`Generated content failed validation: ${issues}`);
    }

    return result.data;
  }
}
