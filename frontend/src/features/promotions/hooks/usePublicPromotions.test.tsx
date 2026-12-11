import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { API_URL } from '@/config';
import { server } from '@/test/msw/server';
import { createQueryWrapper } from '@/test/utils/createQueryWrapper';
import { usePublicPromotions } from './usePublicPromotions';

describe('usePublicPromotions', () => {
    it('carga las promociones públicas vigentes y permite refetch', async () => {
        const { result } = renderHook(() => usePublicPromotions(), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.error).toBeNull();
        expect(result.current.promotions).toHaveLength(1);
        expect(result.current.promotions[0]?.nombre).toBe('Black Friday 2026');

        await act(async () => {
            await result.current.refetch();
        });

        expect(result.current.promotions).toHaveLength(1);
    });

    it('expone mensaje de error cuando GET /api/promociones falla', async () => {
        server.use(
            http.get(`${API_URL}/api/promociones`, () =>
                HttpResponse.json({ message: 'Servicio no disponible' }, { status: 503 })
            )
        );

        const { result } = renderHook(() => usePublicPromotions(), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.promotions).toEqual([]);
        expect(result.current.error).toBe('Servicio no disponible');
    });
});
