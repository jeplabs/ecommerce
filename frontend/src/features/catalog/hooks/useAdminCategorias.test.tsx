import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { useAdminCategorias } from './useAdminCategorias';

function Wrapper({ children }: { children: ReactNode }) {
    return <AppProviders>{children}</AppProviders>;
}

describe('useAdminCategorias', () => {
    beforeEach(() => {
        setAccessToken(mockAdminAuthTokenResponse.token);
    });

    it('carga el árbol y ejecuta createCategory, updateCategory y deleteCategory', async () => {
        const { result } = renderHook(() => useAdminCategorias(), { wrapper: Wrapper });

        await waitFor(() => expect(result.current.arbolCategorias.length).toBeGreaterThan(0));

        await act(async () => {
            const created = await result.current.createCategory({ nombre: 'Gaming', parentId: null });
            expect(created.nombre).toBe('Gaming');
        });

        await act(async () => {
            const updated = await result.current.updateCategory(99, {
                nombre: 'Gaming Pro',
                parentId: null,
            });
            expect(updated.nombre).toBe('Gaming Pro');
        });

        await act(async () => {
            await result.current.deleteCategory(999);
        });
    });
});
