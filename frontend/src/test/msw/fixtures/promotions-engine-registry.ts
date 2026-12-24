import type {
    CouponApi,
    CreateCouponRequest,
    CreatePackRequest,
    CreatePaymentPromotionRequest,
    PackApi,
    PaymentPromotionApi,
    UpdateCouponRequest,
    UpdatePackRequest,
    UpdatePaymentPromotionRequest,
} from '@/features/promotions';
import { getDynamicCart } from './cart-registry';
import type { CheckoutPreviewApi } from '@/features/cart/types/schemas/api';

const INITIAL_PACKS: PackApi[] = [
    {
        id: 1,
        nombre: 'Pack Pro Gamer',
        descripcion: 'Producto de prueba + Auriculares Alpha con 15% OFF',
        imagenUrl: null,
        tipoDescuento: 'PORCENTAJE',
        valorDescuento: 15,
        moneda: null,
        maxPacksPorOrden: 2,
        fechaInicio: '2026-01-01T00:00:00',
        fechaFin: '2026-12-31T23:59:59',
        activo: true,
        estadoVigencia: 'VIGENTE',
        disponible: true,
        stockDisponiblePack: 5,
        precioNormalTotal: 250,
        precioPackFinal: 212.5,
        montoAhorro: 37.5,
        items: [
            {
                productoId: 1,
                sku: 'TEST-001',
                nombre: 'Producto de prueba',
                slug: 'producto-de-prueba',
                imagenPrincipalUrl: 'https://cdn.example.com/prod-1.webp',
                cantidadRequerida: 1,
                precioUnitarioNormal: 100,
                stockIndividual: 10,
            },
            {
                productoId: 3,
                sku: 'ALPHA-001',
                nombre: 'Auriculares Alpha',
                slug: 'auriculares-alpha',
                imagenPrincipalUrl: 'https://cdn.example.com/prod-3.webp',
                cantidadRequerida: 1,
                precioUnitarioNormal: 150,
                stockIndividual: 5,
            },
        ],
        createdAt: '2026-01-01T00:00:00',
        updatedAt: '2026-01-01T00:00:00',
    },
];

const INITIAL_COUPONS: CouponApi[] = [
    {
        id: 1,
        codigo: 'BIENVENIDO10',
        aplicacionAutomatica: false,
        nombre: '10% Primera Compra',
        descripcion: 'Descuento para nuevos clientes',
        tipoBeneficio: 'PORCENTAJE',
        valor: 10,
        moneda: null,
        montoMinimoCompra: 50,
        montoMaximoDescuento: 200,
        aplicaSobreOfertas: false,
        incluyeEnvioExpress: false,
        soloPrimeraCompra: true,
        restringidoAUsuarios: false,
        maxUsosTotales: 100,
        usosActuales: 5,
        maxUsosPorUsuario: 1,
        fechaInicio: '2026-01-01T00:00:00',
        fechaFin: '2026-12-31T23:59:59',
        activo: true,
        estadoVigencia: 'VIGENTE',
        productos: [],
        categorias: [],
        emailsPermitidos: [],
        createdAt: '2026-01-01T00:00:00',
        updatedAt: '2026-01-01T00:00:00',
    },
    {
        id: 2,
        codigo: 'ENVIOGRATIS',
        aplicacionAutomatica: false,
        nombre: 'Envío Gratis Cupón',
        descripcion: 'Envío gratis estándar',
        tipoBeneficio: 'ENVIO_GRATIS',
        valor: null,
        moneda: null,
        montoMinimoCompra: null,
        montoMaximoDescuento: null,
        aplicaSobreOfertas: true,
        incluyeEnvioExpress: false,
        soloPrimeraCompra: false,
        restringidoAUsuarios: false,
        maxUsosTotales: null,
        usosActuales: 0,
        maxUsosPorUsuario: null,
        fechaInicio: '2026-01-01T00:00:00',
        fechaFin: '2026-12-31T23:59:59',
        activo: true,
        estadoVigencia: 'VIGENTE',
        productos: [],
        categorias: [],
        emailsPermitidos: [],
        createdAt: '2026-01-01T00:00:00',
        updatedAt: '2026-01-01T00:00:00',
    },
];

const INITIAL_PAYMENT_PROMOS: PaymentPromotionApi[] = [
    {
        id: 1,
        nombre: '5% OFF pagando con Transferencia',
        descripcion: 'Ahorra al pagar mediante transferencia bancaria',
        metodoPagoCodigo: 'TRANSFERENCIA',
        porcentajeDescuento: 5,
        moneda: 'GTQ',
        montoMinimoCompra: 100,
        montoMaximoDescuento: 250,
        aplicaSobreOfertas: true,
        aplicaConCupon: false,
        fechaInicio: '2026-01-01T00:00:00',
        fechaFin: '2026-12-31T23:59:59',
        activo: true,
        estadoVigencia: 'VIGENTE',
        createdAt: '2026-01-01T00:00:00',
        updatedAt: '2026-01-01T00:00:00',
    },
];

let dynamicPacks: PackApi[] = [];
let dynamicCoupons: CouponApi[] = [];
let dynamicPaymentPromos: PaymentPromotionApi[] = [];
let activeCartCouponCode: string | null = null;
let nextPackId = 10;
let nextCouponId = 10;
let nextPaymentPromoId = 10;

export function resetDynamicPromotionsEngine() {
    dynamicPacks = INITIAL_PACKS.map((p) => ({ ...p, items: p.items.map((i) => ({ ...i })) }));
    dynamicCoupons = INITIAL_COUPONS.map((c) => ({
        ...c,
        productos: [...c.productos],
        categorias: [...c.categorias],
        emailsPermitidos: [...c.emailsPermitidos],
    }));
    dynamicPaymentPromos = INITIAL_PAYMENT_PROMOS.map((p) => ({ ...p }));
    activeCartCouponCode = null;
    nextPackId = 10;
    nextCouponId = 10;
    nextPaymentPromoId = 10;
}

resetDynamicPromotionsEngine();

// --- PACKS ---
export function getDynamicPublicPacks(): PackApi[] {
    return dynamicPacks.filter((p) => p.activo && p.estadoVigencia === 'VIGENTE');
}

export function getDynamicPacksByProduct(productoId: number): PackApi[] {
    return getDynamicPublicPacks().filter((p) =>
        p.items.some((item) => item.productoId === productoId)
    );
}

export function getDynamicAdminPacks(estado?: string | null): PackApi[] {
    if (!estado) return [...dynamicPacks];
    return dynamicPacks.filter((p) => p.estadoVigencia === estado);
}

export function getDynamicPackById(id: number): PackApi | undefined {
    return dynamicPacks.find((p) => p.id === id);
}

export function createDynamicPack(data: CreatePackRequest): PackApi {
    const created: PackApi = {
        id: nextPackId++,
        nombre: data.nombre,
        descripcion: data.descripcion ?? null,
        imagenUrl: data.imagenUrl ?? null,
        tipoDescuento: data.tipoDescuento,
        valorDescuento: data.valorDescuento,
        moneda: data.moneda ?? null,
        maxPacksPorOrden: data.maxPacksPorOrden ?? null,
        fechaInicio: data.fechaInicio,
        fechaFin: data.fechaFin,
        activo: data.activo,
        estadoVigencia: data.activo ? 'VIGENTE' : 'INACTIVA',
        disponible: data.activo,
        stockDisponiblePack: 5,
        precioNormalTotal: 200,
        precioPackFinal:
            data.tipoDescuento === 'PORCENTAJE'
                ? Number((200 * (1 - data.valorDescuento / 100)).toFixed(2))
                : Math.max(0, 200 - data.valorDescuento),
        montoAhorro:
            data.tipoDescuento === 'PORCENTAJE'
                ? Number((200 * (data.valorDescuento / 100)).toFixed(2))
                : data.valorDescuento,
        items: data.items.map((item) => ({
            productoId: item.productoId,
            sku: `SKU-${item.productoId}`,
            nombre: `Producto ${item.productoId}`,
            slug: `producto-${item.productoId}`,
            imagenPrincipalUrl: null,
            cantidadRequerida: item.cantidadRequerida,
            precioUnitarioNormal: 100,
            stockIndividual: 10,
        })),
        createdAt: '2026-05-01T10:00:00',
        updatedAt: '2026-05-01T10:00:00',
    };
    dynamicPacks.push(created);
    return created;
}

export function updateDynamicPack(id: number, data: UpdatePackRequest): PackApi | null {
    const index = dynamicPacks.findIndex((p) => p.id === id);
    if (index === -1) return null;
    const current = dynamicPacks[index]!;
    const updated: PackApi = {
        ...current,
        nombre: data.nombre,
        descripcion: data.descripcion ?? null,
        imagenUrl: data.imagenUrl ?? null,
        tipoDescuento: data.tipoDescuento,
        valorDescuento: data.valorDescuento,
        moneda: data.moneda ?? null,
        maxPacksPorOrden: data.maxPacksPorOrden ?? null,
        fechaInicio: data.fechaInicio,
        fechaFin: data.fechaFin,
        activo: data.activo,
        estadoVigencia: data.activo ? 'VIGENTE' : 'INACTIVA',
    };
    dynamicPacks[index] = updated;
    return updated;
}

export function toggleDynamicPack(id: number): PackApi | null {
    const index = dynamicPacks.findIndex((p) => p.id === id);
    if (index === -1) return null;
    const current = dynamicPacks[index]!;
    const nextActivo = !current.activo;
    const updated: PackApi = {
        ...current,
        activo: nextActivo,
        estadoVigencia: nextActivo ? 'VIGENTE' : 'INACTIVA',
        disponible: nextActivo,
    };
    dynamicPacks[index] = updated;
    return updated;
}

export function deleteDynamicPack(id: number): boolean {
    const before = dynamicPacks.length;
    dynamicPacks = dynamicPacks.filter((p) => p.id !== id);
    return dynamicPacks.length < before;
}

// --- COUPONS ---
export function getDynamicAdminCoupons(estado?: string | null): CouponApi[] {
    if (!estado) return [...dynamicCoupons];
    return dynamicCoupons.filter((c) => c.estadoVigencia === estado);
}

export function getDynamicCouponById(id: number): CouponApi | undefined {
    return dynamicCoupons.find((c) => c.id === id);
}

export function findDynamicCouponByCode(code: string): CouponApi | undefined {
    const normalized = code.trim().toUpperCase();
    return dynamicCoupons.find((c) => c.codigo?.toUpperCase() === normalized && c.activo);
}

export function createDynamicCoupon(data: CreateCouponRequest): CouponApi {
    const created: CouponApi = {
        id: nextCouponId++,
        codigo: data.aplicacionAutomatica ? null : (data.codigo?.trim().toUpperCase() ?? null),
        aplicacionAutomatica: data.aplicacionAutomatica,
        nombre: data.nombre,
        descripcion: data.descripcion ?? null,
        tipoBeneficio: data.tipoBeneficio,
        valor: data.valor ?? null,
        moneda: data.moneda ?? null,
        montoMinimoCompra: data.montoMinimoCompra ?? null,
        montoMaximoDescuento: data.montoMaximoDescuento ?? null,
        aplicaSobreOfertas: data.aplicaSobreOfertas,
        incluyeEnvioExpress: data.incluyeEnvioExpress,
        soloPrimeraCompra: data.soloPrimeraCompra,
        restringidoAUsuarios: data.restringidoAUsuarios,
        maxUsosTotales: data.maxUsosTotales ?? null,
        usosActuales: 0,
        maxUsosPorUsuario: data.maxUsosPorUsuario ?? null,
        fechaInicio: data.fechaInicio,
        fechaFin: data.fechaFin,
        activo: data.activo,
        estadoVigencia: data.activo ? 'VIGENTE' : 'INACTIVA',
        productos: [],
        categorias: [],
        emailsPermitidos: data.emailsPermitidos ?? [],
        createdAt: '2026-05-01T10:00:00',
        updatedAt: '2026-05-01T10:00:00',
    };
    dynamicCoupons.push(created);
    return created;
}

export function updateDynamicCoupon(id: number, data: UpdateCouponRequest): CouponApi | null {
    const index = dynamicCoupons.findIndex((c) => c.id === id);
    if (index === -1) return null;
    const current = dynamicCoupons[index]!;
    const updated: CouponApi = {
        ...current,
        codigo: data.aplicacionAutomatica ? null : (data.codigo?.trim().toUpperCase() ?? null),
        aplicacionAutomatica: data.aplicacionAutomatica,
        nombre: data.nombre,
        descripcion: data.descripcion ?? null,
        tipoBeneficio: data.tipoBeneficio,
        valor: data.valor ?? null,
        moneda: data.moneda ?? null,
        montoMinimoCompra: data.montoMinimoCompra ?? null,
        montoMaximoDescuento: data.montoMaximoDescuento ?? null,
        aplicaSobreOfertas: data.aplicaSobreOfertas,
        incluyeEnvioExpress: data.incluyeEnvioExpress,
        soloPrimeraCompra: data.soloPrimeraCompra,
        restringidoAUsuarios: data.restringidoAUsuarios,
        maxUsosTotales: data.maxUsosTotales ?? null,
        maxUsosPorUsuario: data.maxUsosPorUsuario ?? null,
        fechaInicio: data.fechaInicio,
        fechaFin: data.fechaFin,
        activo: data.activo,
        estadoVigencia: data.activo ? 'VIGENTE' : 'INACTIVA',
        emailsPermitidos: data.emailsPermitidos ?? [],
    };
    dynamicCoupons[index] = updated;
    return updated;
}

export function toggleDynamicCoupon(id: number): CouponApi | null {
    const index = dynamicCoupons.findIndex((c) => c.id === id);
    if (index === -1) return null;
    const current = dynamicCoupons[index]!;
    const nextActivo = !current.activo;
    const updated: CouponApi = {
        ...current,
        activo: nextActivo,
        estadoVigencia: nextActivo ? 'VIGENTE' : 'INACTIVA',
    };
    dynamicCoupons[index] = updated;
    return updated;
}

export function deleteDynamicCoupon(id: number): boolean {
    const before = dynamicCoupons.length;
    dynamicCoupons = dynamicCoupons.filter((c) => c.id !== id);
    return dynamicCoupons.length < before;
}

// --- PAYMENT PROMOTIONS ---
export function getDynamicPublicPaymentPromotions(): PaymentPromotionApi[] {
    return dynamicPaymentPromos.filter((p) => p.activo && p.estadoVigencia === 'VIGENTE');
}

export function getDynamicAdminPaymentPromotions(estado?: string | null): PaymentPromotionApi[] {
    if (!estado) return [...dynamicPaymentPromos];
    return dynamicPaymentPromos.filter((p) => p.estadoVigencia === estado);
}

export function getDynamicPaymentPromotionById(id: number): PaymentPromotionApi | undefined {
    return dynamicPaymentPromos.find((p) => p.id === id);
}

export function createDynamicPaymentPromotion(
    data: CreatePaymentPromotionRequest
): PaymentPromotionApi {
    const created: PaymentPromotionApi = {
        id: nextPaymentPromoId++,
        nombre: data.nombre,
        descripcion: data.descripcion ?? null,
        metodoPagoCodigo: data.metodoPagoCodigo,
        porcentajeDescuento: data.porcentajeDescuento,
        moneda: data.moneda ?? null,
        montoMinimoCompra: data.montoMinimoCompra ?? null,
        montoMaximoDescuento: data.montoMaximoDescuento ?? null,
        aplicaSobreOfertas: data.aplicaSobreOfertas,
        aplicaConCupon: data.aplicaConCupon,
        fechaInicio: data.fechaInicio,
        fechaFin: data.fechaFin,
        activo: data.activo,
        estadoVigencia: data.activo ? 'VIGENTE' : 'INACTIVA',
        createdAt: '2026-05-01T10:00:00',
        updatedAt: '2026-05-01T10:00:00',
    };
    dynamicPaymentPromos.push(created);
    return created;
}

export function updateDynamicPaymentPromotion(
    id: number,
    data: UpdatePaymentPromotionRequest
): PaymentPromotionApi | null {
    const index = dynamicPaymentPromos.findIndex((p) => p.id === id);
    if (index === -1) return null;
    const current = dynamicPaymentPromos[index]!;
    const updated: PaymentPromotionApi = {
        ...current,
        nombre: data.nombre,
        descripcion: data.descripcion ?? null,
        metodoPagoCodigo: data.metodoPagoCodigo,
        porcentajeDescuento: data.porcentajeDescuento,
        moneda: data.moneda ?? null,
        montoMinimoCompra: data.montoMinimoCompra ?? null,
        montoMaximoDescuento: data.montoMaximoDescuento ?? null,
        aplicaSobreOfertas: data.aplicaSobreOfertas,
        aplicaConCupon: data.aplicaConCupon,
        fechaInicio: data.fechaInicio,
        fechaFin: data.fechaFin,
        activo: data.activo,
        estadoVigencia: data.activo ? 'VIGENTE' : 'INACTIVA',
    };
    dynamicPaymentPromos[index] = updated;
    return updated;
}

export function toggleDynamicPaymentPromotion(id: number): PaymentPromotionApi | null {
    const index = dynamicPaymentPromos.findIndex((p) => p.id === id);
    if (index === -1) return null;
    const current = dynamicPaymentPromos[index]!;
    const nextActivo = !current.activo;
    const updated: PaymentPromotionApi = {
        ...current,
        activo: nextActivo,
        estadoVigencia: nextActivo ? 'VIGENTE' : 'INACTIVA',
    };
    dynamicPaymentPromos[index] = updated;
    return updated;
}

export function deleteDynamicPaymentPromotion(id: number): boolean {
    const before = dynamicPaymentPromos.length;
    dynamicPaymentPromos = dynamicPaymentPromos.filter((p) => p.id !== id);
    return dynamicPaymentPromos.length < before;
}

// --- CART COUPON / PREVIEW HELPERS ---
export function setActiveCartCouponCode(code: string | null) {
    activeCartCouponCode = code;
}

export function getActiveCartCouponCode(): string | null {
    return activeCartCouponCode;
}

export function buildDynamicCheckoutPreview(metodoPagoCodigo?: string | null): CheckoutPreviewApi {
    const cart = getDynamicCart();
    const subtotal = cart.total;
    const coupon = activeCartCouponCode ? findDynamicCouponByCode(activeCartCouponCode) : undefined;
    const descuentoCupon =
        coupon && coupon.tipoBeneficio === 'PORCENTAJE' && coupon.valor
            ? Number(((subtotal * coupon.valor) / 100).toFixed(2))
            : coupon && coupon.tipoBeneficio === 'MONTO_FIJO' && coupon.valor
              ? Math.min(subtotal, coupon.valor)
              : 0;

    const paymentPromo = metodoPagoCodigo
        ? getDynamicPublicPaymentPromotions().find(
              (p) => p.metodoPagoCodigo.toUpperCase() === metodoPagoCodigo.toUpperCase()
          )
        : undefined;

    const basePago = Math.max(0, subtotal - descuentoCupon);
    const descuentoMedioPago = paymentPromo
        ? Number(((basePago * paymentPromo.porcentajeDescuento) / 100).toFixed(2))
        : 0;

    const subtotalNeto = Math.max(0, Number((subtotal - descuentoCupon - descuentoMedioPago).toFixed(2)));
    const envioGratisPromocional = coupon?.tipoBeneficio === 'ENVIO_GRATIS';
    const envioGratisAplicado = envioGratisPromocional || subtotalNeto >= 500;
    const costoEnvio = envioGratisAplicado ? 0 : 25;

    return {
        subtotalSinDescuentos: subtotal,
        descuentoCatalogo: 0,
        descuentoPacks: 0,
        packsAplicados: [],
        beneficioCarrito: coupon
            ? {
                  cuponId: coupon.id,
                  codigo: coupon.codigo,
                  nombre: coupon.nombre,
                  automatico: coupon.aplicacionAutomatica,
                  tipoBeneficio: coupon.tipoBeneficio,
                  valor: coupon.valor,
                  montoDescuento: descuentoCupon,
                  otorgaEnvioGratis: envioGratisPromocional,
                  incluyeEnvioExpress: coupon.incluyeEnvioExpress,
              }
            : null,
        descuentoCupon,
        metodoPagoCodigo: metodoPagoCodigo ?? null,
        promocionPagoNombre: paymentPromo?.nombre ?? null,
        porcentajeDescuentoPago: paymentPromo?.porcentajeDescuento ?? null,
        descuentoMedioPago,
        subtotalNetoProductos: subtotalNeto,
        costoEnvio,
        envioGratisAplicado,
        envioGratisPromocional,
        motivoEnvioGratis: envioGratisPromocional
            ? `Cupón ${coupon?.codigo}`
            : envioGratisAplicado
              ? 'Compra alcanza el mínimo para envío gratis'
              : null,
        montoFaltanteEnvioGratis: envioGratisAplicado ? 0 : Math.max(0, 500 - subtotalNeto),
        ivaTotal: Number((subtotalNeto * 0.12).toFixed(2)),
        totalPagar: Number((subtotalNeto + costoEnvio).toFixed(2)),
    };
}
