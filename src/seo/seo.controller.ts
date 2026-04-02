import {
  Controller,
  Post,
  Body,
  UsePipes,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { GenerateSeoDto, GenerateSeoSchema } from './dto/generate-seo.dto';
import { SeoResponse } from './schemas/seo-response.schema';
import { SeoService } from './seo.service';

@Controller('generate-seo')
export class SeoController {
  private readonly logger = new Logger(SeoController.name);

  constructor(private readonly seoService: SeoService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(GenerateSeoSchema))
  async generate(@Body() dto: GenerateSeoDto): Promise<SeoResponse> {
    this.logger.log(`Generating SEO for: ${dto.product_name} [${dto.category}]`);
    return this.seoService.generate(dto);
  }
}
