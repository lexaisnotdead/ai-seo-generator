import { Module } from '@nestjs/common';
import { SeoController } from './seo.controller';
import { SeoService } from './seo.service';
import { VectorStoreModule } from '../vector-store/vector-store.module';
import { FlowiseModule } from '../flowise/flowise.module';
import { PromptBuilder } from '../prompt/prompt.builder';

@Module({
  imports: [VectorStoreModule, FlowiseModule],
  controllers: [SeoController],
  providers: [SeoService, PromptBuilder],
})
export class SeoModule {}
