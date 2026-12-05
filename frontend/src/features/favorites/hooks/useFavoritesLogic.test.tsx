import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { useAuth } from '@/app/providers';
import { API_URL } from '@/config';
import { useFavoritesLogic } from './useFavoritesLogic';
import { mockAdminAuthTokenResponse, mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { mockProduct } from '@/test/msw/fixtures/products';
import { resetDynamicFavorites } from '@/test/msw/fixtures/favorites-registry';
import { clearAuthTokens, setAccessToken } from '@/lib/auth-token-store';
import { server } from '@/test/msw/server';

function createWrapper() {
    return function Wrapper({ children }: { children: ReactNode }) {
        return (
            <MemoryRouter>
                <AppProviders>{children}</AppProviders>
            </MemoryRouter>
        );
    };
}

function seedCustomerSession() {
    setAccessToken(mockAuthTokenResponse.token);
    localStorage.setItem('token', mockAuthTokenResponse.token);
    localStorage.setItem('rol', 'ROLE_CUSTOMER');
}

describe('useFavoritesLogic', () => {
    beforeEach(() => {
        resetDynamicFavorites();
        clearAuthTokens();
        localStorage.clear();
    });
    it('toggleFavorite agrega y quita productos', async () => {
        seedCustomerSession();

        const { result } = renderHook(() => useFavoritesLogic(), { wrapper: createWrapper() });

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

    it('requiere autenticación para alternar favoritos', async () => {
        const { result } = renderHook(() => useFavoritesLogic(), { wrapper: createWrapper() });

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
                favorites: useFavoritesLogic(),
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
});

