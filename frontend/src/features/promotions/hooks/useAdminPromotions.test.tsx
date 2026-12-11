import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '@/config';
import { createAppQueryClient, queryKeys } from '@/lib';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { server } from '@/test/msw/server';
import { createQueryWrapper } from '@/test/utils/createQueryWrapper';
import { useAdminPromotions } from './useAdminPromotions';

const mockShowSuccess = vi.fn();
const mockShowError = vi.fn();

vi.mock('@/stores', () => ({
    useToast: () => ({
        showSuccess: mockShowSuccess,
        showError: mockShowError,
    }),
}));

describe('useAdminPromotions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setAccessToken(mockAdminAuthTokenResponse.token);
    });

    it('carga el listado de promociones y soporta filtro por estadoVigencia', async () => {
        const { result } = renderHook(() => useAdminPromotions(), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.promotions).toHaveLength(2);
        expect(result.current.error).toBeNull();

        const { result: filtered } = renderHook(() => useAdminPromotions('VIGENTE'), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => expect(filtered.current.loading).toBe(false));
        expect(filtered.current.promotions).toHaveLength(1);
        expect(filtered.current.promotions[0]?.nombre).toBe('Black Friday 2026');
    });

    it('crea, pausa y elimina una promoción invalidando caché relacionada', async () => {
        const queryClient = createAppQueryClient();
        const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

        const { result } = renderHook(() => useAdminPromotions(), {
            wrapper: createQueryWrapper(queryClient),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));

        let created = false;
        await act(async () => {
            created = await result.current.createPromotion({
                nombre: 'Oferta Flash',
                descripcion: '24 horas',
                porcentajeDescuento: 25,
                fechaInicio: '2026-01-01T00:00:00',
                fechaFin: '2026-12-31T23:59:59',
                activo: true,
                productoIds: [1],
                categoriaIds: [],
            });
        });

        expect(created).toBe(true);
        await waitFor(() => expect(result.current.promotions).toHaveLength(3));
        expect(mockShowSuccess).toHaveBeenCalledWith('Promoción creada exitosamente');
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.products.all });
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.cart.all });

        const createdId = result.current.promotions.find((p) => p.nombre === 'Oferta Flash')!.id;

        let updated = false;
        await act(async () => {
            updated = await result.current.updatePromotion(createdId, {
                nombre: 'Oferta Flash 48h',
                descripcion: 'Extendida',
                porcentajeDescuento: 30,
                fechaInicio: '2026-01-01T00:00:00',
                fechaFin: '2026-12-31T23:59:59',
                activo: true,
                productoIds: [1],
                categoriaIds: [],
            });
        });
        expect(updated).toBe(true);
        await waitFor(() =>
            expect(
                result.current.promotions.find((p) => p.id === createdId)?.nombre
            ).toBe('Oferta Flash 48h')
        );

        await act(async () => {
            await result.current.toggleEstado(createdId);
        });
        await waitFor(() =>
            expect(result.current.promotions.find((p) => p.id === createdId)?.activo).toBe(false)
        );

        await act(async () => {
            await result.current.refetch();
        });

        await act(async () => {
            await result.current.deletePromotion(createdId);
        });
        await waitFor(() => expect(result.current.promotions).toHaveLength(2));
    });

    it('retorna false y muestra toast de error si fallan create, update o delete', async () => {
        server.use(
            http.post(`${API_URL}/api/promociones`, () =>
                HttpResponse.json({ message: 'Error creando' }, { status: 400 })
            ),
            http.put(`${API_URL}/api/promociones/1`, () =>
                HttpResponse.json({ message: 'Error editando' }, { status: 400 })
            ),
            http.delete(`${API_URL}/api/promociones/1`, () =>
                HttpResponse.json({ message: 'Error eliminando' }, { status: 500 })
            )
        );

        const { result } = renderHook(() => useAdminPromotions(), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));

        const payload = {
            nombre: 'Test Error',
            porcentajeDescuento: 10,
            fechaInicio: '2026-01-01T00:00:00',
            fechaFin: '2026-12-31T23:59:59',
            activo: true,
            productoIds: [1],
            categoriaIds: [],
        };

        await act(async () => {
            expect(await result.current.createPromotion(payload)).toBe(false);
            expect(await result.current.updatePromotion(1, payload)).toBe(false);
            expect(await result.current.deletePromotion(1)).toBe(false);
        });

        expect(mockShowError).toHaveBeenCalledTimes(3);
    });

    it('revierte el toggle optimista si PATCH /api/promociones/:id/estado falla', async () => {
        server.use(
            http.patch(`${API_URL}/api/promociones/1/estado`, () =>
                HttpResponse.json({ message: 'Error de servidor' }, { status: 500 })
            )
        );

        const { result } = renderHook(() => useAdminPromotions(), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.promotions.find((p) => p.id === 1)?.activo).toBe(true);

        let ok = true;
        await act(async () => {
            ok = await result.current.toggleEstado(1);
        });

        expect(ok).toBe(false);
        await waitFor(() =>
            expect(result.current.promotions.find((p) => p.id === 1)?.activo).toBe(true)
        );
        expect(mockShowError).toHaveBeenCalled();
    });
});
