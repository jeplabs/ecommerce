import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_URL } from '@/config';
import { createAppQueryClient } from '@/lib/react-query';
import { server } from '@/test/msw/server';
import { useOrdenesLogic } from './useOrdenesLogic';
import { mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import {
    MOCK_ORDER_PENDING_ID,
    MOCK_ORDER_SHIPPED_ID,
} from '@/test/msw/fixtures/orders-registry';

function createWrapper() {
    const queryClient = createAppQueryClient();
    return function Wrapper({ children }: { children: ReactNode }) {
        return (
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/profile/ordenes']}>{children}</MemoryRouter>
            </QueryClientProvider>
        );
    };
}

function seedAuth() {
    localStorage.setItem('token', mockAuthTokenResponse.token);
    localStorage.setItem('rol', 'ROLE_CUSTOMER');
}

describe('useOrdenesLogic', () => {
    it('carga la lista de pedidos', async () => {
        seedAuth();

        const { result } = renderHook(() => useOrdenesLogic(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.ordenes.length).toBeGreaterThanOrEqual(3);
        expect(result.current.obtenerDetalleLocal(MOCK_ORDER_PENDING_ID)?.estado).toBe('PENDIENTE');
    });

    it('obtiene detalle desde la lista sin llamada extra', async () => {
        seedAuth();

        const { result } = renderHook(() => useOrdenesLogic(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.loading).toBe(false));

        let detailResult: Awaited<ReturnType<typeof result.current.cargarDetalle>> | undefined;

        await act(async () => {
            detailResult = await result.current.cargarDetalle(MOCK_ORDER_PENDING_ID);
        });

        expect(detailResult?.success).toBe(true);
        if (detailResult?.success) {
            expect(detailResult.data?.id).toBe(MOCK_ORDER_PENDING_ID);
        }
    });

    it('cancela un pedido pendiente', async () => {
        seedAuth();

        const { result } = renderHook(() => useOrdenesLogic(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.loading).toBe(false));

        let cancelResult: Awaited<ReturnType<typeof result.current.cancelarOrden>> | undefined;

        await act(async () => {
            cancelResult = await result.current.cancelarOrden(MOCK_ORDER_PENDING_ID);
        });

        expect(cancelResult?.success).toBe(true);
        if (cancelResult?.success) {
            expect(cancelResult.data?.estado).toBe('CANCELADA');
        }
    });

    it('no cancela pedidos enviados', async () => {
        seedAuth();

        const { result } = renderHook(() => useOrdenesLogic(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.loading).toBe(false));

        let cancelResult: Awaited<ReturnType<typeof result.current.cancelarOrden>> | undefined;

        await act(async () => {
            cancelResult = await result.current.cancelarOrden(MOCK_ORDER_SHIPPED_ID);
        });

        expect(cancelResult?.success).toBe(false);
    });

    it('consulta detalle remoto cuando la orden no está en la página actual, permite cerrarDetalle y maneja errores', async () => {
        seedAuth();
        server.use(
            http.get(`${API_URL}/api/ordenes/9999`, () =>
                HttpResponse.json({ message: 'Orden no encontrada' }, { status: 404 })
            )
        );

        const { result } = renderHook(() => useOrdenesLogic(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.loading).toBe(false));

        // Cargar detalle local y luego cerrarDetalle
        await act(async () => {
            await result.current.cargarDetalle(MOCK_ORDER_PENDING_ID);
        });
        expect(result.current.ordenSeleccionada?.id).toBe(MOCK_ORDER_PENDING_ID);

        act(() => {
            result.current.cerrarDetalle();
        });
        expect(result.current.ordenSeleccionada).toBeNull();

        // Orden inexistente fuera de lista -> llamada remota y error controlado
        let missingResult: Awaited<ReturnType<typeof result.current.cargarDetalle>> | undefined;
        await act(async () => {
            missingResult = await result.current.cargarDetalle(9999);
        });
        expect(missingResult?.success).toBe(false);
        expect(result.current.error).toBeTruthy();

        // Refetch de página 0
        await act(async () => {
            await result.current.fetchOrdenes(0);
        });
        expect(result.current.page).toBe(0);
    });
});
