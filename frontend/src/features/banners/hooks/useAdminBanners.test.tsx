import { renderHook, act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createQueryWrapper } from '@/test/utils/createQueryWrapper';
import { useAdminBanners } from './useAdminBanners';
import * as bannerApi from '../api/bannerApi';
import type { BannerApi } from '../types';

const mockShowSuccess = vi.fn();
const mockShowError = vi.fn();

vi.mock('@/stores', () => ({
    useToast: () => ({
        showSuccess: mockShowSuccess,
        showError: mockShowError,
    }),
}));

const mockBanners: BannerApi[] = [
    {
        id: 1,
        seccion: 'HERO_CAROUSEL',
        titulo: 'Banner 1',
        desktopUrl: 'https://test/1.png',
        mobileUrl: null,
        linkUrl: null,
        orden: 1,
        activo: true,
        fechaInicio: null,
        fechaFin: null,
        createdAt: '2026-11-01T10:00:00',
        updatedAt: '2026-11-01T10:00:00',
    },
    {
        id: 2,
        seccion: 'HERO_CAROUSEL',
        titulo: 'Banner 2',
        desktopUrl: 'https://test/2.png',
        mobileUrl: null,
        linkUrl: null,
        orden: 2,
        activo: false,
        fechaInicio: null,
        fechaFin: null,
        createdAt: '2026-11-02T10:00:00',
        updatedAt: '2026-11-02T10:00:00',
    },
];

describe('useAdminBanners', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(bannerApi, 'listarAdmin').mockResolvedValue([...mockBanners]);
    });

    it('carga los banners al inicializar', async () => {
        const { result } = renderHook(() => useAdminBanners('HERO_CAROUSEL'), {
            wrapper: createQueryWrapper(),
        });

        expect(result.current.loading).toBe(true);

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(result.current.banners).toHaveLength(2);
        expect(result.current.error).toBeNull();
    });

    it('crea un banner y lo agrega a la lista', async () => {
        const nuevo: BannerApi = {
            id: 3,
            seccion: 'HERO_CAROUSEL',
            titulo: 'Nuevo Banner',
            desktopUrl: 'https://test/3.png',
            mobileUrl: null,
            linkUrl: null,
            orden: 3,
            activo: true,
            fechaInicio: null,
            fechaFin: null,
            createdAt: '2026-11-03T10:00:00',
            updatedAt: '2026-11-03T10:00:00',
        };

        vi.spyOn(bannerApi, 'crearAdmin').mockResolvedValue(nuevo);

        const { result } = renderHook(() => useAdminBanners('HERO_CAROUSEL'), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        let success: boolean = false;
        await act(async () => {
            success = await result.current.createBanner({
                titulo: 'Nuevo Banner',
                desktopUrl: 'https://test/3.png',
            });
        });

        expect(success).toBe(true);
        await waitFor(() => {
            expect(result.current.banners).toHaveLength(3);
        });
        expect(mockShowSuccess).toHaveBeenCalledWith('Banner creado exitosamente');
    });

    it('alterna el estado activo de un banner', async () => {
        const bannerActualizado: BannerApi = {
            ...mockBanners[0]!,
            activo: false,
        };

        vi.spyOn(bannerApi, 'toggleEstadoAdmin').mockResolvedValue(bannerActualizado);

        const { result } = renderHook(() => useAdminBanners('HERO_CAROUSEL'), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        let success = false;
        await act(async () => {
            success = await result.current.toggleEstado(1);
        });

        expect(success).toBe(true);
        await waitFor(() => {
            expect(result.current.banners.find((b) => b.id === 1)?.activo).toBe(false);
        });
        expect(mockShowSuccess).toHaveBeenCalledWith('Campaña pausada correctamente');
    });

    it('reordena hacia arriba (moveUp) con actualización optimista', async () => {
        vi.spyOn(bannerApi, 'reordenarAdmin').mockResolvedValue([
            { ...mockBanners[1]!, orden: 1 },
            { ...mockBanners[0]!, orden: 2 },
        ]);

        const { result } = renderHook(() => useAdminBanners('HERO_CAROUSEL'), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        let success = false;
        await act(async () => {
            // Mover el segundo elemento (index 1) a la primera posición
            success = await result.current.moveUp(1);
        });

        expect(success).toBe(true);
        await waitFor(() => {
            expect(result.current.banners[0]!.id).toBe(2);
            expect(result.current.banners[1]!.id).toBe(1);
        });
        expect(mockShowSuccess).toHaveBeenCalledWith('Orden actualizado');
    });

    it('elimina un banner de la lista', async () => {
        vi.spyOn(bannerApi, 'eliminarAdmin').mockResolvedValue();

        const { result } = renderHook(() => useAdminBanners('HERO_CAROUSEL'), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        let success = false;
        await act(async () => {
            success = await result.current.deleteBanner(1);
        });

        expect(success).toBe(true);
        await waitFor(() => {
            expect(result.current.banners).toHaveLength(1);
            expect(result.current.banners.some((b) => b.id === 1)).toBe(false);
        });
        expect(mockShowSuccess).toHaveBeenCalledWith('Banner eliminado definitivamente');
    });

    it('actualiza un banner, reordena hacia abajo (moveDown) y revierte si falla toggle/reorder', async () => {
        vi.spyOn(bannerApi, 'actualizarAdmin').mockResolvedValue({
            ...mockBanners[0]!,
            titulo: 'Banner 1 Editado',
        });
        vi.spyOn(bannerApi, 'reordenarAdmin')
            .mockResolvedValueOnce([
                { ...mockBanners[1]!, orden: 1 },
                { ...mockBanners[0]!, titulo: 'Banner 1 Editado', orden: 2 },
            ])
            .mockRejectedValueOnce(new Error('Fallo al reordenar'));
        vi.spyOn(bannerApi, 'toggleEstadoAdmin').mockRejectedValueOnce(
            new Error('Fallo al cambiar estado')
        );

        const { result } = renderHook(() => useAdminBanners('HERO_CAROUSEL'), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));

        let updatedOk = false;
        await act(async () => {
            updatedOk = await result.current.updateBanner(1, {
                titulo: 'Banner 1 Editado',
                desktopUrl: 'https://test/1.png',
            });
        });
        expect(updatedOk).toBe(true);
        await waitFor(() =>
            expect(result.current.banners.find((b) => b.id === 1)?.titulo).toBe('Banner 1 Editado')
        );

        let movedDown = false;
        await act(async () => {
            movedDown = await result.current.moveDown(0);
        });
        expect(movedDown).toBe(true);
        await waitFor(() => expect(result.current.banners[0]?.id).toBe(2));

        // Rollback en error de toggleEstado
        let toggleOk = true;
        await act(async () => {
            toggleOk = await result.current.toggleEstado(2);
        });
        expect(toggleOk).toBe(false);
        expect(mockShowError).toHaveBeenCalledWith('Fallo al cambiar estado');

        // Rollback en error de reordenamiento
        let reorderOk = true;
        await act(async () => {
            reorderOk = await result.current.moveDown(0);
        });
        expect(reorderOk).toBe(false);
        expect(mockShowError).toHaveBeenCalledWith('Fallo al reordenar');
    });

    it('retorna false y muestra toast de error si fallan create, update o delete', async () => {
        vi.spyOn(bannerApi, 'crearAdmin').mockRejectedValueOnce(new Error('Error creando'));
        vi.spyOn(bannerApi, 'actualizarAdmin').mockRejectedValueOnce(new Error('Error editando'));
        vi.spyOn(bannerApi, 'eliminarAdmin').mockRejectedValueOnce(new Error('Error eliminando'));

        const { result } = renderHook(() => useAdminBanners('HERO_CAROUSEL'), {
            wrapper: createQueryWrapper(),
        });

        await waitFor(() => expect(result.current.loading).toBe(false));

        await act(async () => {
            expect(
                await result.current.createBanner({
                    titulo: 'Bad',
                    desktopUrl: 'https://test/x.png',
                })
            ).toBe(false);
            expect(
                await result.current.updateBanner(1, {
                    titulo: 'Bad',
                    desktopUrl: 'https://test/x.png',
                })
            ).toBe(false);
            expect(await result.current.deleteBanner(1)).toBe(false);
        });

        expect(mockShowError).toHaveBeenCalledWith('Error creando');
        expect(mockShowError).toHaveBeenCalledWith('Error editando');
        expect(mockShowError).toHaveBeenCalledWith('Error eliminando');
    });
});
