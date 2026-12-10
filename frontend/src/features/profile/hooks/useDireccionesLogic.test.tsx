import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { API_URL } from '@/config';
import { createAppQueryClient } from '@/lib/react-query';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { resetDynamicAddresses } from '@/test/msw/fixtures/address-registry';
import { server } from '@/test/msw/server';
import { useDireccionesLogic } from './useDireccionesLogic';

function createWrapper() {
    const queryClient = createAppQueryClient();
    return function Wrapper({ children }: { children: ReactNode }) {
        return (
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/profile/direcciones']}>
                    <Routes>
                        <Route path="/profile/direcciones" element={<>{children}</>} />
                        <Route path="/login" element={<div>LOGIN_PAGE</div>} />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        );
    };
}

describe('useDireccionesLogic', () => {
    beforeEach(() => {
        resetDynamicAddresses();
        setAccessToken(mockAuthTokenResponse.token);
    });

    it('carga direcciones, crea, actualiza, cambia principal y elimina', async () => {
        const { result } = renderHook(() => useDireccionesLogic(true), {
            wrapper: createWrapper(),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));
        const initialCount = result.current.direcciones.length;
        expect(initialCount).toBeGreaterThanOrEqual(1);

        let createdId = 0;
        await act(async () => {
            const res = await result.current.crearDireccion({
                alias: 'Oficina Central',
                direccion: 'Av. Reforma 10-20',
                ciudad: 'Guatemala',
                estado: 'Guatemala',
                codigoPostal: '01010',
                pais: 'GT',
                telefono: '55554444',
                referencias: 'Torre B',
                principal: false,
            });
            expect(res.success).toBe(true);
            if (res.success && res.data) {
                createdId = res.data.id;
            }
        });

        await waitFor(() => expect(result.current.direcciones.length).toBe(initialCount + 1));

        await act(async () => {
            const upd = await result.current.actualizarDireccion(createdId, {
                alias: 'Oficina Renovada',
            });
            expect(upd.success).toBe(true);
        });
        await waitFor(() =>
            expect(result.current.direcciones.some((d) => d.alias === 'Oficina Renovada')).toBe(true)
        );

        await act(async () => {
            const prin = await result.current.cambiarPrincipal(createdId);
            expect(prin.success).toBe(true);
        });
        await waitFor(() =>
            expect(result.current.direcciones.find((d) => d.id === createdId)?.principal).toBe(true)
        );

        await act(async () => {
            const del = await result.current.eliminarDireccion(createdId);
            expect(del.success).toBe(true);
        });
        await waitFor(() => expect(result.current.direcciones.length).toBe(initialCount));
    });

    it('maneja errores HTTP y sesión expirada (401)', async () => {
        server.use(
            http.get(`${API_URL}/api/direcciones`, () =>
                HttpResponse.json({ mensaje: 'Error interno' }, { status: 500 })
            )
        );

        const { result } = renderHook(() => useDireccionesLogic(true), {
            wrapper: createWrapper(),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.error).toBe('Error interno');

        server.use(
            http.post(`${API_URL}/api/direcciones`, () =>
                HttpResponse.json({ mensaje: 'No autorizado' }, { status: 401 })
            )
        );

        await act(async () => {
            const res = await result.current.crearDireccion({
                alias: 'Casa',
                direccion: 'Calle 1',
                ciudad: 'GT',
                estado: 'GT',
                codigoPostal: '01001',
                pais: 'GT',
                telefono: '12345678',
                principal: false,
            });
            expect(res.success).toBe(false);
            if (!res.success) {
                expect(res.error).toBe('Sesión expirada');
            }
        });
    });
});
