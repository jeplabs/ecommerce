import { z } from 'zod';
import {
    localDateTimeSchema,
    moneySchema,
    nullableStringSchema,
    positiveIntSchema,
} from '@/utils/zod-helpers';
import {
    promotionCategoryRefSchema,
    promotionProductRefSchema,
    promotionStatusSchema,
} from './shared';

export const couponBenefitTypeSchema = z.enum(['PORCENTAJE', 'MONTO_FIJO', 'ENVIO_GRATIS']);
export type CouponBenefitType = z.infer<typeof couponBenefitTypeSchema>;

/** Contrato alineado a {@code DatosRespuestaCupon} del backend (3A, 3C y 4B). */
export const couponApiSchema = z.object({
    id: positiveIntSchema,
    codigo: nullableStringSchema.optional().default(null),
    aplicacionAutomatica: z.boolean(),
    nombre: z.string(),
    descripcion: nullableStringSchema.optional().default(null),
    tipoBeneficio: couponBenefitTypeSchema,
    valor: moneySchema.nullable().optional().default(null),
    moneda: nullableStringSchema.optional().default(null),
    montoMinimoCompra: moneySchema.nullable().optional().default(null),
    montoMaximoDescuento: moneySchema.nullable().optional().default(null),
    aplicaSobreOfertas: z.boolean(),
    incluyeEnvioExpress: z.boolean(),
    soloPrimeraCompra: z.boolean(),
    restringidoAUsuarios: z.boolean(),
    maxUsosTotales: z.number().int().positive().nullable().optional().default(null),
    usosActuales: z.number().int().nonnegative(),
    maxUsosPorUsuario: z.number().int().positive().nullable().optional().default(null),
    fechaInicio: localDateTimeSchema,
    fechaFin: localDateTimeSchema,
    activo: z.boolean(),
    estadoVigencia: promotionStatusSchema,
    productos: z.array(promotionProductRefSchema).default([]),
    categorias: z.array(promotionCategoryRefSchema).default([]),
    emailsPermitidos: z.array(z.string()).default([]),
    createdAt: localDateTimeSchema.nullable().optional(),
    updatedAt: localDateTimeSchema.nullable().optional(),
});
export type CouponApi = z.infer<typeof couponApiSchema>;

export const couponListSchema = z.array(couponApiSchema);

export interface CreateCouponRequest {
    codigo?: string | null;
    aplicacionAutomatica: boolean;
    nombre: string;
    descripcion?: string | null;
    tipoBeneficio: CouponBenefitType;
    valor?: number | null;
    moneda?: string | null;
    montoMinimoCompra?: number | null;
    montoMaximoDescuento?: number | null;
    aplicaSobreOfertas: boolean;
    incluyeEnvioExpress: boolean;
    soloPrimeraCompra: boolean;
    restringidoAUsuarios: boolean;
    maxUsosTotales?: number | null;
    maxUsosPorUsuario?: number | null;
    fechaInicio: string;
    fechaFin: string;
    activo: boolean;
    productoIds?: number[];
    categoriaIds?: number[];
    emailsPermitidos?: string[];
}

export type UpdateCouponRequest = CreateCouponRequest;
