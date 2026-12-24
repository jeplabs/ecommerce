import { z } from 'zod';
import { localDateTimeSchema, moneySchema, positiveIntSchema } from '@/utils/zod-helpers';

/** {@code EstadoCarrito}. */
export const cartStatusSchema = z.enum(['ACTIVO', 'ABANDONADO', 'CONVERTIDO', 'EXPIRADO']);

/** {@code DatosExpiracionCarrito}. */
export const cartExpirationSchema = z.object({
    expiraAt: z.string().nullable().optional(),
    segundosRestantes: z.number().int().nonnegative(),
    ttlTotalSegundos: z.number().int().positive(),
    avisoSegundosAntes: z.number().int().nonnegative(),
    carritoAnteriorExpirado: z.boolean().default(false),
});

/** Motivos de ítems no restaurados. */
export const itemNoRestauradoMotivoSchema = z.enum([
    'SIN_STOCK',
    'STOCK_PARCIAL',
    'NO_DISPONIBLE',
    'SIN_PRECIO',
]);

/** {@code ItemNoRestaurado}. */
export const itemNoRestauradoSchema = z.object({
    productoId: positiveIntSchema,
    nombre: z.string(),
    motivo: itemNoRestauradoMotivoSchema,
    cantidadSolicitada: z.number().int().positive().optional(),
    cantidadRestaurada: z.number().int().nonnegative().optional(),
});

/** {@code DatosRespuestaCarritoItem}. */
export const cartItemApiSchema = z.object({
    id: positiveIntSchema,
    productoId: positiveIntSchema,
    nombreProducto: z.string(),
    skuProducto: z.string(),
    cantidad: z.number().int().positive(),
    precioUnitario: moneySchema,
    subtotal: moneySchema,
    tienePromocion: z.boolean().optional(),
    precioOriginal: moneySchema.nullable().optional(),
    porcentajeDescuento: moneySchema.nullable().optional(),
    montoDescuentoUnitario: moneySchema.nullable().optional(),
});

/** {@code PackAplicadoResumen} — pack detectado o agregado en carrito/preview. */
export const appliedPackApiSchema = z.object({
    packId: positiveIntSchema,
    nombre: z.string(),
    combosAplicados: z.number().int().positive(),
    montoAhorro: moneySchema,
});

/** {@code BeneficioCarritoResumen} — cupón manual (3A) o regla automática (3C/4B). */
export const cartBenefitApiSchema = z.object({
    cuponId: positiveIntSchema,
    codigo: z.string().nullable().optional(),
    nombre: z.string(),
    automatico: z.boolean(),
    tipoBeneficio: z.enum(['PORCENTAJE', 'MONTO_FIJO', 'ENVIO_GRATIS']),
    valor: moneySchema.nullable().optional(),
    montoDescuento: moneySchema,
    otorgaEnvioGratis: z.boolean(),
    incluyeEnvioExpress: z.boolean(),
});

/** {@code DatosRespuestaCarrito}. */
export const cartApiSchema = z.object({
    id: positiveIntSchema.nullable().optional(),
    estado: cartStatusSchema,
    expiraAt: localDateTimeSchema.nullable().optional(),
    items: z.array(cartItemApiSchema).default([]),
    subtotalSinDescuentos: moneySchema.optional(),
    descuentoCatalogo: moneySchema.optional(),
    descuentoPacks: moneySchema.optional(),
    packsAplicados: z.array(appliedPackApiSchema).optional(),
    beneficioAplicado: cartBenefitApiSchema.nullable().optional(),
    descuentoCupon: moneySchema.optional(),
    tieneEnvioGratisPromocional: z.boolean().optional(),
    motivoEnvioGratis: z.string().nullable().optional(),
    montoFaltanteEnvioGratis: moneySchema.nullable().optional(),
    avisoPromocion: z.string().nullable().optional(),
    total: moneySchema,
    totalItems: z.number().int().nonnegative(),
    expiracion: cartExpirationSchema.optional(),
});

/** {@code DatosRespuestaPreviewCheckout} — GET /api/carrito/preview-checkout. */
export const checkoutPreviewApiSchema = z.object({
    subtotalSinDescuentos: moneySchema,
    descuentoCatalogo: moneySchema,
    descuentoPacks: moneySchema,
    packsAplicados: z.array(appliedPackApiSchema).default([]),
    beneficioCarrito: cartBenefitApiSchema.nullable().optional(),
    descuentoCupon: moneySchema,
    metodoPagoCodigo: z.string().nullable().optional(),
    promocionPagoNombre: z.string().nullable().optional(),
    porcentajeDescuentoPago: moneySchema.nullable().optional(),
    descuentoMedioPago: moneySchema,
    subtotalNetoProductos: moneySchema,
    costoEnvio: moneySchema,
    envioGratisAplicado: z.boolean(),
    envioGratisPromocional: z.boolean(),
    motivoEnvioGratis: z.string().nullable().optional(),
    montoFaltanteEnvioGratis: moneySchema.nullable().optional(),
    ivaTotal: moneySchema,
    totalPagar: moneySchema,
});

/** {@code DatosRespuestaRestauracion}. */
export const restauracionCartApiSchema = z.object({
    carrito: cartApiSchema,
    itemsNoRestaurados: z.array(itemNoRestauradoSchema).default([]),
});

export type CartStatus = z.infer<typeof cartStatusSchema>;
export type CartExpirationApi = z.infer<typeof cartExpirationSchema>;
export type ItemNoRestauradoMotivo = z.infer<typeof itemNoRestauradoMotivoSchema>;
export type ItemNoRestauradoApi = z.infer<typeof itemNoRestauradoSchema>;
export type CartItemApi = z.infer<typeof cartItemApiSchema>;
export type AppliedPackApi = z.infer<typeof appliedPackApiSchema>;
export type CartBenefitApi = z.infer<typeof cartBenefitApiSchema>;
export type CartApi = z.infer<typeof cartApiSchema>;
export type CheckoutPreviewApi = z.infer<typeof checkoutPreviewApiSchema>;
export type RestauracionCartApi = z.infer<typeof restauracionCartApiSchema>;
