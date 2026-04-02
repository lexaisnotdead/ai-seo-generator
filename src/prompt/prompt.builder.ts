import { Injectable } from '@nestjs/common';

interface PromptInput {
  product_name: string;
  category: string;
  keywords: string[];
  context: string; // retrieved docs, may be empty
}

@Injectable()
export class PromptBuilder {
  build(input: PromptInput): string {
    const { product_name, category, keywords, context } = input;
    const keywordList = keywords.join(', ');

    const contextSection = context.trim()
      ? `## SEO Knowledge Base Context\n${context.trim()}\n`
      : `## Note\nNo specific context was retrieved. Generate based on general SEO best practices.\n`;

    return `You are an expert e-commerce SEO copywriter.
Your task is to generate optimized SEO content for a product page.

${contextSection}
## Product Information
- Product name: ${product_name}
- Category: ${category}
- Target keywords: ${keywordList}

## Instructions
Generate SEO content following these rules:
1. title: 50-60 chars, include primary keyword near the start
2. meta_description: 140-160 chars, include CTA and primary keyword
3. h1: clear, keyword-rich, slightly different from title
4. description: 150-250 words, natural language, mention all keywords, highlight benefits
5. bullets: exactly 5 bullet points, each 10-20 words, start with a strong verb or key attribute

## Output format
Respond ONLY with a valid JSON object. No markdown fences, no explanations, no extra text.

{
  "title": "...",
  "meta_description": "...",
  "h1": "...",
  "description": "...",
  "bullets": ["...", "...", "...", "...", "..."]
}`;
  }
}
