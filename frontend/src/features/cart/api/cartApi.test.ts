import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '@/config';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { mockProduct } from '@/test/msw/fixtures/products';
import { server } from '@/test/msw/server';
import { cartApi } from './cartApi';

describe('cartApi', () => {
    beforeEach(() => {
        setAccessToken(mockAuthTokenResponse.token);
    });

    it('obtiene el carrito actual (getCart)', async () => {
        const cart = await cartApi.getCart();
        expect(cart.estado).toBe('ACTIVO');
        expect(cart.items).toEqual([]);
    });

    it('agrega un producto con addToCart y con addCartItem', async () => {
        const afterFirst = await cartApi.addToCart(mockProduct.id, 1);
        expect(afterFirst.totalItems).toBe(1);

        const afterSecond = await cartApi.addCartItem({
            productoId: mockProduct.id,
            cantidad: 2,
        });
        expect(afterSecond.totalItems).toBe(3);
    });

    it('actualiza cantidad (updateItemQuantity), elimina ítem (removeItem) y vacía carrito (clearCart)', async () => {
        const created = await cartApi.addToCart(mockProduct.id, 1);
        const itemId = created.items[0]!.id;

        const updated = await cartApi.updateItemQuantity(itemId, 4);
        expect(updated.totalItems).toBe(4);

        const removed = await cartApi.removeItem(itemId);
        expect(removed.items).toHaveLength(0);

        await cartApi.addToCart(mockProduct.id, 2);
        const cleared = await cartApi.clearCart();
        expect(cleared.items).toHaveLength(0);
    });

    it('renueva la expiración del carrito (renovarCart)', async () => {
        const renewed = await cartApi.renovarCart();
        expect(renewed.expiracion?.segundosRestantes).toBe(1800);
    });

    it('restaura un carrito expirado (restaurarCart) y propaga error cuando falla', async () => {
        const restored = await cartApi.restaurarCart();
        expect(restored.carrito.estado).toBe('ACTIVO');
        expect(restored.itemsNoRestaurados).toEqual([]);

        server.use(
            http.post(`${API_URL}/api/carrito/restaurar`, () =>
                HttpResponse.json(
                    { mensaje: 'No hay carrito expirado para restaurar' },
                    { status: 404 }
                )
            )
        );

        await expect(cartApi.restaurarCart()).rejects.toThrow(
            'No hay carrito expirado para restaurar'
        );
    });

    it('acepta carrito vacío virtual con id null devuelto por creación perezosa', async () => {
        server.use(
            http.get(`${API_URL}/api/carrito`, () =>
                HttpResponse.json({
                    id: null,
                    estado: 'ACTIVO',
                    expiraAt: null,
                    items: [],
                    total: 0,
                    totalItems: 0,
                    expiracion: {
                        expiraAt: null,
                        segundosRestantes: 0,
                        ttlTotalSegundos: 1800,
                        avisoSegundosAntes: 600,
                        carritoAnteriorExpirado: false,
                    },
                })
            )
        );

        const cart = await cartApi.getCart();

        expect(cart.id).toBeNull();
        expect(cart.items).toEqual([]);
        expect(cart.totalItems).toBe(0);
        expect(cart.expiracion?.carritoAnteriorExpirado).toBe(false);
    });
});
