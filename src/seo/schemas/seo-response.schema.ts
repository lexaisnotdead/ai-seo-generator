import { z } from 'zod';

// ── Output schema ─────────────────────────────────────────────────────────────

export const SeoResponseSchema = z.object({
  title: z
    .string()
    .min(10)
    .max(70, 'title must be ≤70 chars for SEO'),

  meta_description: z
    .string()
    .min(50)
    .max(170, 'meta_description must be ≤170 chars for SEO'),

  h1: z
    .string()
    .min(5)
    .max(120),

  description: z
    .string()
    .min(100, 'description must be at least 100 chars'),

  bullets: z
    .array(z.string().min(5))
    .min(3)
    .max(8),
});

export type SeoResponse = z.infer<typeof SeoResponseSchema>;
