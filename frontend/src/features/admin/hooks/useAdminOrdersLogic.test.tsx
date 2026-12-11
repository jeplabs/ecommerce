import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { clearAuthTokens, setAccessToken } from '@/lib/auth-token-store';
import { createAppQueryClient } from '@/lib/react-query';
import { server } from '@/test/msw/server';
import { useAdminOrdersLogic } from './useAdminOrdersLogic';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import {
    MOCK_ORDER_PENDING_ID,
    getDynamicOrdersAdminPage,
    resetDynamicOrders,
} from '@/test/msw/fixtures/orders-registry';

function createWrapper() {
    const queryClient = createAppQueryClient();
    return function Wrapper({ children }: { children: ReactNode }) {
        return (
            <MemoryRouter initialEntries={['/admin/orders']}>
                <AppProviders queryClient={queryClient}>{children}</AppProviders>
            </MemoryRouter>
        );
    };
}

function seedAdminToken() {
    setAccessToken(mockAdminAuthTokenResponse.token);
    localStorage.setItem('rol', 'ROLE_ADMIN');
}

describe('useAdminOrdersLogic', () => {
    beforeEach(() => {
        resetDynamicOrders();
    });

    afterEach(() => {
        clearAuthTokens();
    });

    it('carga pedidos admin y soporta refetch', async () => {
        seedAdminToken();

        const { result } = renderHook(() => useAdminOrdersLogic(), {
            wrapper: createWrapper(),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.ordenes.length).toBeGreaterThanOrEqual(3);
        expect(result.current.totalElements).toBeGreaterThanOrEqual(3);

        await act(async () => {
            await result.current.refetch();
        });

        expect(result.current.ordenes.length).toBeGreaterThanOrEqual(3);
    });

    it('filtra por estado PENDIENTE y pagina respetando límites', async () => {
        seedAdminToken();

        server.use(
            http.get('*/api/ordenes/admin', ({ request }) => {
                const url = new URL(request.url);
                const page = Number(url.searchParams.get('page') ?? 0);
                const estado = url.searchParams.get('estado') as 'PENDIENTE' | null;
                const base = getDynamicOrdersAdminPage(0, 10, estado || undefined);
                return HttpResponse.json({
                    ...base,
                    number: page,
                    totalPages: 2,
                    totalElements: 15,
                });
            })
        );

        const { result } = renderHook(() => useAdminOrdersLogic(), {
            wrapper: createWrapper(),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.totalPages).toBe(2);

        // Páginas fuera de rango no alteran el estado
        act(() => {
            result.current.irAPagina(-1);
            result.current.irAPagina(2);
        });
        expect(result.current.page).toBe(0);

        // Página válida avanza correctamente
        act(() => {
            result.current.irAPagina(1);
        });
        await waitFor(() => expect(result.current.page).toBe(1));

        // Filtrar reinicia a página 0
        act(() => {
            result.current.setEstadoFiltro('PENDIENTE');
        });
        await waitFor(() =>
            expect(result.current.ordenes.every((o) => o.estado === 'PENDIENTE')).toBe(true)
        );
        expect(result.current.page).toBe(0);
    });

    it('actualiza estado de un pedido pendiente y sincroniza el detalle si está abierto', async () => {
        seedAdminToken();

        const { result } = renderHook(() => useAdminOrdersLogic(), {
            wrapper: createWrapper(),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));

        let detailResult: Awaited<ReturnType<typeof result.current.abrirDetalle>> | undefined;
        await act(async () => {
            detailResult = await result.current.abrirDetalle(MOCK_ORDER_PENDING_ID);
        });
        expect(detailResult?.success).toBe(true);
        expect(result.current.detailModalOpen).toBe(true);
        expect(result.current.ordenDetalle?.id).toBe(MOCK_ORDER_PENDING_ID);

        let updateResult: Awaited<
            ReturnType<typeof result.current.updateEstadoOrden>
        > | undefined;

        await act(async () => {
            updateResult = await result.current.updateEstadoOrden(
                MOCK_ORDER_PENDING_ID,
                'CONFIRMADA'
            );
        });

        expect(updateResult?.success).toBe(true);
        if (updateResult?.success) {
            expect(updateResult.data?.estado).toBe('CONFIRMADA');
        }
        expect(result.current.ordenDetalle?.estado).toBe('CONFIRMADA');

        act(() => {
            result.current.cerrarDetalle();
        });
        expect(result.current.detailModalOpen).toBe(false);
        expect(result.current.ordenDetalle).toBeNull();
    });

    it('maneja errores HTTP en listado, actualización de estado y apertura de detalle', async () => {
        seedAdminToken();
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        server.use(
            http.get('*/api/ordenes/admin', () =>
                HttpResponse.json({ error: 'Fallo de servidor' }, { status: 500 })
            ),
            http.patch('*/api/ordenes/admin/:id/estado', () =>
                HttpResponse.json({ error: 'Transición inválida' }, { status: 400 })
            ),
            http.get('*/api/ordenes/admin/:id', () =>
                HttpResponse.json({ error: 'Sesión expirada' }, { status: 401 })
            )
        );

        const { result } = renderHook(() => useAdminOrdersLogic(), {
            wrapper: createWrapper(),
        });

        await waitFor(() => expect(result.current.error).toBeTruthy());
        expect(result.current.ordenes).toEqual([]);

        let updateRes: Awaited<ReturnType<typeof result.current.updateEstadoOrden>> | undefined;
        await act(async () => {
            updateRes = await result.current.updateEstadoOrden(MOCK_ORDER_PENDING_ID, 'ENTREGADA');
        });
        expect(updateRes?.success).toBe(false);

        let detailRes: Awaited<ReturnType<typeof result.current.abrirDetalle>> | undefined;
        await act(async () => {
            detailRes = await result.current.abrirDetalle(MOCK_ORDER_PENDING_ID);
        });
        expect(detailRes).toEqual({ success: false, error: 'Sesión expirada' });
        expect(result.current.detailModalOpen).toBe(false);

        errorSpy.mockRestore();
    });

    it('no consulta órdenes cuando no hay token de acceso', () => {
        clearAuthTokens();
        const { result } = renderHook(() => useAdminOrdersLogic(), {
            wrapper: createWrapper(),
        });

        expect(result.current.ordenes).toEqual([]);
        expect(result.current.loading).toBe(false);
    });
});
