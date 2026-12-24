import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearAuthTokens, setAccessToken } from '@/lib/auth-token-store';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { cartApi } from '@/features/cart';
import { packsApi } from './packsApi';
import { couponsApi } from './couponsApi';
import { paymentPromotionsApi } from './paymentPromotionsApi';

describe('Promotions Engine APIs (Packs 2C, Cupones 3A/3C/4B, Medio de Pago 5A y Carrito)', () => {
    beforeEach(() => {
        setAccessToken(mockAdminAuthTokenResponse.token);
    });

    afterEach(() => {
        clearAuthTokens();
    });

    it('ejecuta CRUD completo y consultas públicas en packsApi', async () => {
        const publicPacks = await packsApi.listarVigentes();
        expect(publicPacks.length).toBeGreaterThanOrEqual(1);

        const byProduct = await packsApi.listarPorProducto(1);
        expect(byProduct.some((p) => p.id === 1)).toBe(true);

        const created = await packsApi.crearAdmin({
            nombre: 'Pack Oficina',
            descripcion: 'Combo oficina',
            tipoDescuento: 'MONTO_FIJO',
            valorDescuento: 50,
            moneda: 'GTQ',
            fechaInicio: '2026-06-01T00:00:00',
            fechaFin: '2026-06-30T23:59:59',
            activo: true,
            items: [
                { productoId: 1, cantidadRequerida: 1 },
                { productoId: 3, cantidadRequerida: 1 },
            ],
        });
        expect(created.nombre).toBe('Pack Oficina');

        const fetched = await packsApi.obtenerAdmin(created.id);
        expect(fetched.id).toBe(created.id);

        const toggled = await packsApi.toggleEstadoAdmin(created.id);
        expect(toggled.activo).toBe(false);

        await packsApi.eliminarAdmin(created.id);
        await expect(packsApi.obtenerAdmin(created.id)).rejects.toThrow();
    });

    it('ejecuta CRUD completo en couponsApi', async () => {
        const initial = await couponsApi.listarAdmin();
        expect(initial.some((c) => c.codigo === 'BIENVENIDO10')).toBe(true);

        const created = await couponsApi.crearAdmin({
            codigo: 'VIP20',
            aplicacionAutomatica: false,
            nombre: '20% VIP',
            tipoBeneficio: 'PORCENTAJE',
            valor: 20,
            aplicaSobreOfertas: false,
            incluyeEnvioExpress: false,
            soloPrimeraCompra: false,
            restringidoAUsuarios: true,
            emailsPermitidos: ['vip@test.com'],
            fechaInicio: '2026-06-01T00:00:00',
            fechaFin: '2026-06-30T23:59:59',
            activo: true,
        });
        expect(created.codigo).toBe('VIP20');

        const updated = await couponsApi.actualizarAdmin(created.id, {
            codigo: 'VIP25',
            aplicacionAutomatica: false,
            nombre: '25% VIP',
            tipoBeneficio: 'PORCENTAJE',
            valor: 25,
            aplicaSobreOfertas: false,
            incluyeEnvioExpress: false,
            soloPrimeraCompra: false,
            restringidoAUsuarios: true,
            emailsPermitidos: ['vip@test.com'],
            fechaInicio: '2026-06-01T00:00:00',
            fechaFin: '2026-06-30T23:59:59',
            activo: true,
        });
        expect(updated.codigo).toBe('VIP25');

        const toggled = await couponsApi.toggleEstadoAdmin(created.id);
        expect(toggled.activo).toBe(false);

        await couponsApi.eliminarAdmin(created.id);
        await expect(couponsApi.obtenerAdmin(created.id)).rejects.toThrow();
    });

    it('ejecuta CRUD completo y consulta pública en paymentPromotionsApi', async () => {
        const publicPromos = await paymentPromotionsApi.listarVigentes();
        expect(publicPromos.some((p) => p.metodoPagoCodigo === 'TRANSFERENCIA')).toBe(true);

        const created = await paymentPromotionsApi.crearAdmin({
            nombre: '3% OFF Webpay',
            metodoPagoCodigo: 'WEBPAY',
            porcentajeDescuento: 3,
            aplicaSobreOfertas: true,
            aplicaConCupon: false,
            fechaInicio: '2026-06-01T00:00:00',
            fechaFin: '2026-06-30T23:59:59',
            activo: true,
        });
        expect(created.metodoPagoCodigo).toBe('WEBPAY');

        const toggled = await paymentPromotionsApi.toggleEstadoAdmin(created.id);
        expect(toggled.activo).toBe(false);

        await paymentPromotionsApi.eliminarAdmin(created.id);
        await expect(paymentPromotionsApi.obtenerAdmin(created.id)).rejects.toThrow();
    });

    it('agrega pack al carrito, aplica/quita cupón y consulta preview-checkout', async () => {
        const cartWithPack = await cartApi.addPackToCart(1, 1);
        expect(cartWithPack.packsAplicados?.length).toBe(1);

        const cartWithCoupon = await cartApi.applyCoupon('BIENVENIDO10');
        expect(cartWithCoupon.beneficioAplicado?.codigo).toBe('BIENVENIDO10');

        const preview = await cartApi.previewCheckout({
            servicioEnvioId: 1,
            formaPagoEnvio: 'EN_LINEA',
            metodoPagoCodigo: 'TRANSFERENCIA',
        });
        expect(preview.metodoPagoCodigo).toBe('TRANSFERENCIA');
        expect(preview.descuentoMedioPago).toBeGreaterThan(0);

        const cartAfterRemove = await cartApi.removeCoupon();
        expect(cartAfterRemove.beneficioAplicado).toBeNull();
    });
});
