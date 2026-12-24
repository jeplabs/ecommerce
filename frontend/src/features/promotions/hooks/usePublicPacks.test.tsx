import type { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createAppQueryClient } from '@/lib/react-query';
import { usePublicPacks } from './usePublicPacks';
import { useProductPacks } from './useProductPacks';

function createWrapper() {
    const queryClient = createAppQueryClient();
    return function Wrapper({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    };
}

describe('usePublicPacks & useProductPacks', () => {
    it('carga los packs públicos vigentes con usePublicPacks', async () => {
        const { result } = renderHook(() => usePublicPacks(), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.error).toBeNull();
        expect(result.current.packs.length).toBeGreaterThan(0);
        expect(result.current.packs[0]?.nombre).toBe('Pack Pro Gamer');
    });

    it('carga packs asociados a un producto con useProductPacks y omite llamada si productoId es inválido', async () => {
        const { result: disabledResult } = renderHook(() => useProductPacks(undefined), {
            wrapper: createWrapper(),
        });
        expect(disabledResult.current.packs).toEqual([]);

        const { result } = renderHook(() => useProductPacks(1), { wrapper: createWrapper() });

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.packs.length).toBeGreaterThan(0);
        expect(result.current.packs[0]?.items.some((item) => item.productoId === 1)).toBe(true);
    });
});
