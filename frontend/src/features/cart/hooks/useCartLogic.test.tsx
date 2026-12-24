import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { useAuth } from '@/app/providers';
import { API_URL } from '@/config';
import { createAppQueryClient } from '@/lib/react-query';
import { useCartUiStore } from '../store/cart-ui-store';
import { useCartLogic } from './useCartLogic';
import { mockAdminAuthTokenResponse, mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { mockProduct } from '@/test/msw/fixtures/products';
import { setAccessToken } from '@/lib/auth-token-store';
import { server } from '@/test/msw/server';

function createWrapper() {
    const queryClient = createAppQueryClient();
    return function Wrapper({ children }: { children: ReactNode }) {
        return (
            <MemoryRouter>
                <AppProviders queryClient={queryClient}>{children}</AppProviders>
            </MemoryRouter>
        );
    };
}

function seedCustomerSession() {
    setAccessToken(mockAuthTokenResponse.token);
    localStorage.setItem('rol', 'ROLE_CUSTOMER');
}

describe('useCartLogic', () => {
    it('calcula total y cantidad al agregar productos, actualizar cantidad, eliminar y vaciar', async () => {
        seedCustomerSession();

        const { result } = renderHook(() => useCartLogic(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.loading).toBe(false));

        await act(async () => {
            const response = await result.current.addToCart(mockProduct.id, 2);
            expect(response.success).toBe(true);
        });

        await waitFor(() => expect(result.current.cartCount).toBe(2));
        expect(result.current.cartTotal).toBe(mockProduct.precioVenta * 2);
        expect(result.current.isEmpty).toBe(false);

        const itemId = result.current.items[0]!.id;

        await act(async () => {
            const upd = await result.current.updateQuantity(itemId, 5);
            expect(upd.success).toBe(true);
        });
        await waitFor(() => expect(result.current.cartCount).toBe(5));

        // Si cantidad <= 0 delega a removeFromCart
        await act(async () => {
            const rem = await result.current.updateQuantity(itemId, 0);
            expect(rem.success).toBe(true);
        });
        await waitFor(() => expect(result.current.isEmpty).toBe(true));

        await act(async () => {
            await result.current.addToCart(mockProduct.id, 3);
        });
        await waitFor(() => expect(result.current.cartCount).toBe(3));

        await act(async () => {
            const cleared = await result.current.clearCart();
            expect(cleared.success).toBe(true);
        });
        await waitFor(() => expect(result.current.isEmpty).toBe(true));
    });

    it('vacía ítems al cerrar sesión', async () => {
        seedCustomerSession();

        const { result } = renderHook(
            () => ({
                auth: useAuth(),
                cart: useCartLogic(),
            }),
            { wrapper: createWrapper() }
        );

        await waitFor(() => expect(result.current.cart.loading).toBe(false));

        await act(async () => {
            await result.current.cart.addToCart(mockProduct.id, 1);
        });

        await waitFor(() => expect(result.current.cart.cartCount).toBeGreaterThan(0));

        await act(async () => {
            await result.current.auth.logout();
        });

        await waitFor(() => {
            expect(result.current.cart.cartCount).toBe(0);
        });
        expect(result.current.cart.isEmpty).toBe(true);
    });

    it('devuelve error si falla la API al agregar, actualizar, eliminar o vaciar', async () => {
        seedCustomerSession();

        const { result } = renderHook(() => useCartLogic(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.loading).toBe(false));

        await act(async () => {
            const response = await result.current.addToCart(99999, 1);
            expect(response.success).toBe(false);
            if (!response.success) {
                expect(response.error).toBeTruthy();
            }
        });

        // Agregar ítem válido para probar rollback en removeFromCart y errores en updateQuantity/clearCart
        await act(async () => {
            await result.current.addToCart(mockProduct.id, 1);
        });
        const itemId = result.current.items[0]!.id;

        server.use(
            http.patch(`${API_URL}/api/carrito/items/:id`, () =>
                HttpResponse.json({ mensaje: 'Stock insuficiente' }, { status: 400 })
            ),
            http.delete(`${API_URL}/api/carrito/items/:id`, () =>
                HttpResponse.json({ mensaje: 'Error al eliminar ítem' }, { status: 500 })
            ),
            http.delete(`${API_URL}/api/carrito`, () =>
                HttpResponse.json({ mensaje: 'Error al vaciar carrito' }, { status: 500 })
            )
        );

        await act(async () => {
            const updErr = await result.current.updateQuantity(itemId, 10);
            expect(updErr.success).toBe(false);
        });

        await act(async () => {
            const remErr = await result.current.removeFromCart(itemId);
            expect(remErr.success).toBe(false);
        });
        // Rollback optimista mantiene el ítem
        expect(result.current.items).toHaveLength(1);

        await act(async () => {
            const clrErr = await result.current.clearCart();
            expect(clrErr.success).toBe(false);
        });
    });

    it('detecta expiración perezosa (410 GONE CARRITO_EXPIRADO), abre modal, permite renovar y restaurar', async () => {
        seedCustomerSession();

        const { result } = renderHook(() => useCartLogic(), { wrapper: createWrapper() });
        await waitFor(() => expect(result.current.loading).toBe(false));

        await act(async () => {
            await result.current.addToCart(mockProduct.id, 2);
        });
        await waitFor(() => expect(result.current.items).toHaveLength(1));

        // Simular que el carrito expiró en el backend al intentar actualizar
        server.use(
            http.patch(`${API_URL}/api/carrito/items/:id`, () =>
                HttpResponse.json(
                    {
                        mensaje: 'El carrito ha expirado por inactividad',
                        codigo: 'CARRITO_EXPIRADO',
                    },
                    { status: 410 }
                )
            )
        );

        const itemId = result.current.items[0]!.id;
        await act(async () => {
            const res = await result.current.updateQuantity(itemId, 3);
            expect(res.success).toBe(false);
            if (!res.success) {
                expect(res.isExpired).toBe(true);
            }
        });

        expect(result.current.showExpiredModal).toBe(true);
        expect(result.current.items).toHaveLength(0);
        expect(useCartUiStore.getState().segundosRestantes).toBe(0);

        // Restaurar carrito con un ítem ajustado en itemsNoRestaurados
        server.use(
            http.post(`${API_URL}/api/carrito/restaurar`, () =>
                HttpResponse.json({
                    carrito: {
                        id: 2,
                        estado: 'ACTIVO',
                        expiraAt: '2026-12-31T23:59:59',
                        items: [
                            {
                                id: 201,
                                productoId: mockProduct.id,
                                nombreProducto: mockProduct.nombre,
                                skuProducto: mockProduct.sku,
                                cantidad: 1,
                                precioUnitario: mockProduct.precioVenta,
                                subtotal: mockProduct.precioVenta,
                            },
                        ],
                        total: mockProduct.precioVenta,
                        totalItems: 1,
                        expiracion: {
                            expiraAt: '2026-12-31T23:59:59',
                            segundosRestantes: 900,
                            ttlTotalSegundos: 1800,
                            avisoSegundosAntes: 600,
                            carritoAnteriorExpirado: false,
                        },
                    },
                    itemsNoRestaurados: [
                        {
                            productoId: mockProduct.id,
                            nombre: mockProduct.nombre,
                            motivo: 'STOCK_PARCIAL',
                            cantidadSolicitada: 2,
                            cantidadRestaurada: 1,
                        },
                    ],
                })
            )
        );

        await act(async () => {
            const restored = await result.current.restaurarCart();
            expect(restored.success).toBe(true);
        });

        expect(result.current.showExpiredModal).toBe(false);
        expect(result.current.cartCount).toBe(1);
        expect(result.current.itemsNoRestaurados).toHaveLength(1);
        expect(useCartUiStore.getState().segundosRestantes).toBe(900);

        // Renovar tiempo del carrito activo
        await act(async () => {
            const renewed = await result.current.renovarCart();
            expect(renewed.success).toBe(true);
        });
        expect(useCartUiStore.getState().segundosRestantes).toBe(1800);

        // Cerrar modal manualmente y refrescar carrito
        act(() => {
            result.current.closeExpiredModal();
        });
        await act(async () => {
            await result.current.refreshCart();
        });
    });

    it('abre el modal si getCart reporta carritoAnteriorExpirado y maneja error en restaurarCart / renovarCart', async () => {
        seedCustomerSession();

        server.use(
            http.get(`${API_URL}/api/carrito`, () =>
                HttpResponse.json({
                    id: 3,
                    estado: 'ACTIVO',
                    expiraAt: '2026-12-31T23:59:59',
                    items: [],
                    total: 0,
                    totalItems: 0,
                    expiracion: {
                        expiraAt: '2026-12-31T23:59:59',
                        segundosRestantes: 1800,
                        ttlTotalSegundos: 1800,
                        avisoSegundosAntes: 600,
                        carritoAnteriorExpirado: true,
                    },
                })
            ),
            http.post(`${API_URL}/api/carrito/restaurar`, () =>
                HttpResponse.json({ mensaje: 'Error al restaurar' }, { status: 500 })
            ),
            http.post(`${API_URL}/api/carrito/renovar`, () =>
                HttpResponse.json({ mensaje: 'Carrito expirado' }, { status: 410 })
            )
        );

        const { result } = renderHook(() => useCartLogic(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.showExpiredModal).toBe(true));

        await act(async () => {
            const restErr = await result.current.restaurarCart();
            expect(restErr.success).toBe(false);
        });

        await act(async () => {
            const renErr = await result.current.renovarCart();
            expect(renErr.success).toBe(false);
        });
    });

    it('no dispara GET /api/carrito al montar ni en visibilitychange con sesión ROLE_ADMIN', async () => {
        const getCartSpy = vi.fn();
        server.use(
            http.get(`${API_URL}/api/carrito`, () => {
                getCartSpy();
                return HttpResponse.json({
                    id: 1,
                    estado: 'ACTIVO',
                    expiraAt: null,
                    items: [],
                    total: 0,
                    totalItems: 0,
                });
            })
        );

        setAccessToken(mockAdminAuthTokenResponse.token);

        const { result } = renderHook(
            () => ({
                auth: useAuth(),
                cart: useCartLogic(),
            }),
            { wrapper: createWrapper() }
        );

        await waitFor(() => expect(result.current.auth.loading).toBe(false));
        expect(result.current.auth.userRol).toBe('ROLE_ADMIN');

        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });

        expect(getCartSpy).not.toHaveBeenCalled();

        await act(async () => {
            const addRes = await result.current.cart.addToCart(mockProduct.id, 1);
            expect(addRes.success).toBe(false);
            if (!addRes.success) {
                expect(addRes.error).toBe(
                    'Las cuentas administrativas no tienen carrito de compras'
                );
            }
        });
    });

    it('permite agregar pack, aplicar/quitar cupón y deduplica toast de avisoPromocion', async () => {
        const { useToastStore, resetToastStore } = await import('@/stores');
        resetToastStore();
        seedCustomerSession();

        const { result } = renderHook(() => useCartLogic(), { wrapper: createWrapper() });
        await waitFor(() => expect(result.current.loading).toBe(false));

        await act(async () => {
            const packRes = await result.current.addPackToCart(1, 1);
            expect(packRes.success).toBe(true);
        });
        await waitFor(() => expect(result.current.cartCount).toBeGreaterThan(0));

        await act(async () => {
            const couponRes = await result.current.applyCoupon('BIENVENIDO10');
            expect(couponRes.success).toBe(true);
        });
        await waitFor(() => expect(result.current.beneficioAplicado?.codigo).toBe('BIENVENIDO10'));
        expect(result.current.descuentoCupon).toBeGreaterThan(0);

        // Simular que GET /api/carrito devuelve el mismo avisoPromocion en dos refetches consecutivos
        server.use(
            http.get(`${API_URL}/api/carrito`, () =>
                HttpResponse.json({
                    id: 1,
                    estado: 'ACTIVO',
                    expiraAt: '2026-12-31T23:59:59',
                    items: [
                        {
                            id: 1,
                            productoId: mockProduct.id,
                            nombreProducto: mockProduct.nombre,
                            skuProducto: mockProduct.sku,
                            cantidad: 1,
                            precioUnitario: mockProduct.precioVenta,
                            subtotal: mockProduct.precioVenta,
                        },
                    ],
                    avisoPromocion: 'Tu cupón fue reemplazado por un mejor beneficio automático',
                    total: mockProduct.precioVenta,
                    totalItems: 1,
                })
            )
        );

        await act(async () => {
            await result.current.refreshCart();
        });
        await waitFor(() =>
            expect(result.current.avisoPromocion).toBe(
                'Tu cupón fue reemplazado por un mejor beneficio automático'
            )
        );
        const toastsAfterFirst = useToastStore
            .getState()
            .toasts.filter(
                (t) => t.message === 'Tu cupón fue reemplazado por un mejor beneficio automático'
            );
        expect(toastsAfterFirst).toHaveLength(1);

        // Refetch con el mismo aviso no debe duplicar el toast
        await act(async () => {
            await result.current.refreshCart();
        });
        const toastsAfterSecond = useToastStore
            .getState()
            .toasts.filter(
                (t) => t.message === 'Tu cupón fue reemplazado por un mejor beneficio automático'
            );
        expect(toastsAfterSecond).toHaveLength(1);

        await act(async () => {
            const removed = await result.current.removeCoupon();
            expect(removed.success).toBe(true);
        });
        await waitFor(() => expect(result.current.beneficioAplicado).toBeNull());
    });
});
