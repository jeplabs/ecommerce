import { z } from 'zod';
import {
    localDateTimeSchema,
    moneySchema,
    nullableStringSchema,
    positiveIntSchema,
} from '@/utils/zod-helpers';
import { promotionStatusSchema } from './shared';

/** Contrato alineado a {@code DatosRespuestaPromocionMedioPago} del backend (5A). */
export const paymentPromotionApiSchema = z.object({
    id: positiveIntSchema,
    nombre: z.string(),
    descripcion: nullableStringSchema.optional().default(null),
    metodoPagoCodigo: z.string(),
    porcentajeDescuento: moneySchema,
    moneda: nullableStringSchema.optional().default(null),
    montoMinimoCompra: moneySchema.nullable().optional().default(null),
    montoMaximoDescuento: moneySchema.nullable().optional().default(null),
    aplicaSobreOfertas: z.boolean(),
    aplicaConCupon: z.boolean(),
    fechaInicio: localDateTimeSchema,
    fechaFin: localDateTimeSchema,
    activo: z.boolean(),
    estadoVigencia: promotionStatusSchema,
    createdAt: localDateTimeSchema.nullable().optional(),
    updatedAt: localDateTimeSchema.nullable().optional(),
});
export type PaymentPromotionApi = z.infer<typeof paymentPromotionApiSchema>;

export const paymentPromotionListSchema = z.array(paymentPromotionApiSchema);

export interface CreatePaymentPromotionRequest {
    nombre: string;
    descripcion?: string | null;
    metodoPagoCodigo: string;
    porcentajeDescuento: number;
    moneda?: string | null;
    montoMinimoCompra?: number | null;
    montoMaximoDescuento?: number | null;
    aplicaSobreOfertas: boolean;
    aplicaConCupon: boolean;
    fechaInicio: string;
    fechaFin: string;
    activo: boolean;
}

export type UpdatePaymentPromotionRequest = CreatePaymentPromotionRequest;
