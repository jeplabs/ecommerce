import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { useAuth } from '@/app/providers';
import { API_URL } from '@/config';
import { createAppQueryClient, queryKeys } from '@/lib';
import { useFavorites, useIsProductFavorite } from './useFavorites';
import { mockAdminAuthTokenResponse, mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { mockProduct } from '@/test/msw/fixtures/products';
import { resetDynamicFavorites } from '@/test/msw/fixtures/favorites-registry';
import { clearAuthTokens, setAccessToken } from '@/lib/auth-token-store';
import { server } from '@/test/msw/server';

function createWrapper(queryClient = createAppQueryClient()) {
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
    localStorage.setItem('token', mockAuthTokenResponse.token);
    localStorage.setItem('rol', 'ROLE_CUSTOMER');
}

describe('useFavorites (TanStack Query)', () => {
    beforeEach(() => {
        resetDynamicFavorites();
        clearAuthTokens();
        localStorage.clear();
    });

    it('toggleFavorite agrega y removeFavorite elimina productos sincronizando caché con el servidor', async () => {
        seedCustomerSession();

        const { result } = renderHook(() => useFavorites(), { wrapper: createWrapper() });

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
            expect(result.current.favorites).toHaveLength(0);
        });

        await act(async () => {
            const added = await result.current.toggleFavorite(mockProduct);
            expect(added.success).toBe(true);
            if (added.success) {
                expect(added.added).toBe(true);
            }
        });

        await waitFor(() => expect(result.current.isFavorite(mockProduct.id)).toBe(true));

        await act(async () => {
            await result.current.removeFavorite(mockProduct.id);
        });

        await waitFor(() => expect(result.current.isFavorite(mockProduct.id)).toBe(false));
    });

    it('revierte la actualización optimista si POST /api/favoritos/{id} falla', async () => {
        seedCustomerSession();
        server.use(
            http.post(`${API_URL}/api/favoritos/${mockProduct.id}`, () =>
                HttpResponse.json({ message: 'Error interno' }, { status: 500 })
            )
        );

        const { result } = renderHook(() => useFavorites(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.isFavorite(mockProduct.id)).toBe(false);

        await act(async () => {
            const res = await result.current.toggleFavorite(mockProduct);
            expect(res.success).toBe(false);
        });

        await waitFor(() => expect(result.current.isFavorite(mockProduct.id)).toBe(false));
    });

    it('requiere autenticación para alternar favoritos', async () => {
        const { result } = renderHook(() => useFavorites(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.loading).toBe(false));

        await act(async () => {
            const added = await result.current.toggleFavorite(mockProduct);
            expect(added.success).toBe(false);
            if (!added.success && 'requiresAuth' in added) {
                expect(added.requiresAuth).toBe(true);
            }
        });
    });

    it('no dispara GET /api/favoritos/ids ni GET /api/favoritos con sesión ROLE_ADMIN', async () => {
        const idsSpy = vi.fn();
        const listSpy = vi.fn();

        server.use(
            http.get(`${API_URL}/api/favoritos/ids`, () => {
                idsSpy();
                return HttpResponse.json([]);
            }),
            http.get(`${API_URL}/api/favoritos`, () => {
                listSpy();
                return HttpResponse.json({
                    content: [],
                    totalElements: 0,
                    totalPages: 0,
                    size: 12,
                    number: 0,
                    first: true,
                    last: true,
                    empty: true,
                    numberOfElements: 0,
                });
            })
        );

        setAccessToken(mockAdminAuthTokenResponse.token);

        const { result } = renderHook(
            () => ({
                auth: useAuth(),
                favorites: useFavorites(),
            }),
            { wrapper: createWrapper() }
        );

        await waitFor(() => {
            expect(result.current.auth.loading).toBe(false);
            expect(result.current.favorites.loading).toBe(false);
        });

        expect(result.current.auth.userRol).toBe('ROLE_ADMIN');
        expect(idsSpy).not.toHaveBeenCalled();
        expect(listSpy).not.toHaveBeenCalled();
    });

    it('useIsProductFavorite solo re-renderiza el productId afectado vía selector select', async () => {
        seedCustomerSession();
        const queryClient = createAppQueryClient();
        queryClient.setQueryData(queryKeys.favorites.ids(), []);

        const Wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={queryClient}>
                <MemoryRouter>
                    <AppProviders queryClient={queryClient}>{children}</AppProviders>
                </MemoryRouter>
            </QueryClientProvider>
        );

        let rendersProd1 = 0;
        let rendersProd2 = 0;

        const hookProd1 = renderHook(
            () => {
                rendersProd1 += 1;
                return useIsProductFavorite(1);
            },
            { wrapper: Wrapper }
        );

        const hookProd2 = renderHook(
            () => {
                rendersProd2 += 1;
                return useIsProductFavorite(2);
            },
            { wrapper: Wrapper }
        );

        await waitFor(() => {
            expect(hookProd1.result.current).toBe(false);
            expect(hookProd2.result.current).toBe(false);
        });

        const baselineProd1 = rendersProd1;
        const baselineProd2 = rendersProd2;

        act(() => {
            queryClient.setQueryData(queryKeys.favorites.ids(), [1]);
        });

        await waitFor(() => expect(hookProd1.result.current).toBe(true));
        expect(hookProd2.result.current).toBe(false);
        expect(rendersProd1).toBe(baselineProd1 + 1);
        expect(rendersProd2).toBe(baselineProd2);
    });
});
