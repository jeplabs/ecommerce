import { z } from 'zod';
import { localDateTimeSchema, moneySchema, nullableStringSchema, positiveIntSchema } from '@/utils/zod-helpers';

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

/** Contrato alineado a {@code DatosRespuestaPromocion} del backend. */
export const promotionApiSchema = z.object({
    id: positiveIntSchema,
    nombre: z.string(),
    descripcion: nullableStringSchema.optional().default(null),
    porcentajeDescuento: moneySchema,
    fechaInicio: localDateTimeSchema,
    fechaFin: localDateTimeSchema,
    activo: z.boolean(),
    estadoVigencia: promotionStatusSchema,
    productos: z.array(promotionProductRefSchema).default([]),
    categorias: z.array(promotionCategoryRefSchema).default([]),
    createdAt: localDateTimeSchema.nullable().optional(),
    updatedAt: localDateTimeSchema.nullable().optional(),
});

export type PromotionApi = z.infer<typeof promotionApiSchema>;

export const promotionListSchema = z.array(promotionApiSchema);

export interface CreatePromotionRequest {
    nombre: string;
    descripcion?: string | null;
    porcentajeDescuento: number;
    fechaInicio: string;
    fechaFin: string;
    activo: boolean;
    productoIds: number[];
    categoriaIds: number[];
}

export type UpdatePromotionRequest = CreatePromotionRequest;

export const promotionFormSchema = z
    .object({
        nombre: z
            .string()
            .trim()
            .min(2, 'El nombre debe tener al menos 2 caracteres')
            .max(120, 'El nombre no puede superar 120 caracteres'),
        descripcion: z.string().max(500, 'Máximo 500 caracteres'),
        porcentajeDescuento: z
            .number({ message: 'Ingresa un porcentaje válido' })
            .gt(0, 'El porcentaje debe ser mayor a 0')
            .lt(100, 'El porcentaje debe ser menor a 100'),
        fechaInicio: z.string().min(1, 'La fecha de inicio es obligatoria'),
        fechaFin: z.string().min(1, 'La fecha de fin es obligatoria'),
        activo: z.boolean(),
        productoIds: z.array(z.number().int().positive()),
        categoriaIds: z.array(z.number().int().positive()),
    })
    .refine(
        (data) => {
            if (!data.fechaInicio || !data.fechaFin) return true;
            return new Date(data.fechaFin).getTime() > new Date(data.fechaInicio).getTime();
        },
        {
            message: 'La fecha de fin debe ser posterior a la fecha de inicio',
            path: ['fechaFin'],
        }
    )
    .refine((data) => data.productoIds.length + data.categoriaIds.length > 0, {
        message: 'Selecciona al menos un producto o una categoría',
        path: ['productoIds'],
    });

export type PromotionFormValues = z.infer<typeof promotionFormSchema>;
