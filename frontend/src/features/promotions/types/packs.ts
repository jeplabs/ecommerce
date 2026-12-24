import { z } from 'zod';
import {
    localDateTimeSchema,
    moneySchema,
    nullableStringSchema,
    positiveIntSchema,
} from '@/utils/zod-helpers';
import { promotionStatusSchema } from './shared';

export const packDiscountTypeSchema = z.enum(['PORCENTAJE', 'MONTO_FIJO']);
export type PackDiscountType = z.infer<typeof packDiscountTypeSchema>;

export const packItemApiSchema = z.object({
    productoId: positiveIntSchema,
    sku: z.string(),
    nombre: z.string(),
    slug: z.string(),
    imagenPrincipalUrl: nullableStringSchema.optional().default(null),
    cantidadRequerida: z.number().int().positive(),
    precioUnitarioNormal: moneySchema,
    stockIndividual: z.number().int().nonnegative(),
});
export type PackItemApi = z.infer<typeof packItemApiSchema>;

/** Contrato alineado a {@code DatosRespuestaPackPromocion} del backend. */
export const packApiSchema = z.object({
    id: positiveIntSchema,
    nombre: z.string(),
    descripcion: nullableStringSchema.optional().default(null),
    imagenUrl: nullableStringSchema.optional().default(null),
    tipoDescuento: packDiscountTypeSchema,
    valorDescuento: moneySchema,
    moneda: nullableStringSchema.optional().default(null),
    maxPacksPorOrden: z.number().int().positive().nullable().optional().default(null),
    fechaInicio: localDateTimeSchema,
    fechaFin: localDateTimeSchema,
    activo: z.boolean(),
    estadoVigencia: promotionStatusSchema,
    disponible: z.boolean(),
    stockDisponiblePack: z.number().int().nonnegative(),
    precioNormalTotal: moneySchema,
    precioPackFinal: moneySchema,
    montoAhorro: moneySchema,
    items: z.array(packItemApiSchema).default([]),
    createdAt: localDateTimeSchema.nullable().optional(),
    updatedAt: localDateTimeSchema.nullable().optional(),
});
export type PackApi = z.infer<typeof packApiSchema>;

export const packListSchema = z.array(packApiSchema);

export interface PackItemInput {
    productoId: number;
    cantidadRequerida: number;
}

export interface CreatePackRequest {
    nombre: string;
    descripcion?: string | null;
    imagenUrl?: string | null;
    tipoDescuento: PackDiscountType;
    valorDescuento: number;
    moneda?: string | null;
    maxPacksPorOrden?: number | null;
    fechaInicio: string;
    fechaFin: string;
    activo: boolean;
    items: PackItemInput[];
}

export type UpdatePackRequest = CreatePackRequest;
