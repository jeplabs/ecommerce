import { z } from 'zod';
import { positiveIntSchema } from '@/utils/zod-helpers';

export const promotionStatusSchema = z.enum(['VIGENTE', 'PROGRAMADA', 'EXPIRADA', 'INACTIVA']);
export type PromotionStatus = z.infer<typeof promotionStatusSchema>;

export const promotionProductRefSchema = z.object({
    id: positiveIntSchema,
    sku: z.string(),
    nombre: z.string(),
});
export type PromotionProductRef = z.infer<typeof promotionProductRefSchema>;

export const promotionCategoryRefSchema = z.object({
    id: positiveIntSchema,
    nombre: z.string(),
    slug: z.string(),
});
export type PromotionCategoryRef = z.infer<typeof promotionCategoryRefSchema>;
