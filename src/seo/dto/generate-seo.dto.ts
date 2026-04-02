import { z } from 'zod';

// ── Input schema ──────────────────────────────────────────────────────────────

export const GenerateSeoSchema = z.object({
  product_name: z
    .string()
    .min(2, 'product_name must be at least 2 characters')
    .max(200, 'product_name must be at most 200 characters')
    .trim(),

  category: z
    .string()
    .min(2, 'category must be at least 2 characters')
    .max(100, 'category must be at most 100 characters')
    .trim(),

  keywords: z
    .array(z.string().trim().min(1))
    .min(1, 'Provide at least 1 keyword')
    .max(10, 'Provide at most 10 keywords'),
});

export type GenerateSeoDto = z.infer<typeof GenerateSeoSchema>;
