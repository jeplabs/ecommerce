import { useCallback } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { queryClient, queryKeys } from '@/lib';
import { useToast } from '@/stores';
import * as bannerApi from '../api/bannerApi';
import type {
    BannerApi,
    BannerSection,
    CreateBannerRequest,
    UpdateBannerRequest,
} from '../types';

const EMPTY_BANNERS: BannerApi[] = [];

export interface UseAdminBannersReturn {
    banners: BannerApi[];
    loading: boolean;
    error: string | null;
    saving: boolean;
    reordering: boolean;
    refetch: () => Promise<void>;
    createBanner: (datos: CreateBannerRequest) => Promise<boolean>;
    updateBanner: (id: number, datos: UpdateBannerRequest) => Promise<boolean>;
    toggleEstado: (id: number) => Promise<boolean>;
    moveUp: (index: number) => Promise<boolean>;
    moveDown: (index: number) => Promise<boolean>;
    deleteBanner: (id: number) => Promise<boolean>;
}

export function useAdminBanners(
    seccion: BannerSection = 'HERO_CAROUSEL'
): UseAdminBannersReturn {
    const { showSuccess, showError } = useToast();
    const adminQueryKey = queryKeys.banners.admin(seccion);

    const {
        data,
        isLoading: loading,
        error: queryError,
        refetch: queryRefetch,
    } = useQuery(
        {
            queryKey: adminQueryKey,
            queryFn: async () => {
                try {
                    return await bannerApi.listarAdmin(seccion);
                } catch (err) {
                    const msg = err instanceof Error ? err.message : 'Error al cargar banners';
                    showError(msg);
                    throw err;
                }
            },
        },
        queryClient
    );

    const banners = data ?? EMPTY_BANNERS;
    const error = queryError
        ? queryError instanceof Error
            ? queryError.message
            : 'Error al cargar banners'
        : null;

    const refetch = useCallback(async () => {
        await queryRefetch();
    }, [queryRefetch]);

    const setBannersCache = useCallback(
        (updater: (prev: BannerApi[]) => BannerApi[]) => {
            queryClient.setQueryData<BannerApi[]>(adminQueryKey, (old) =>
                updater(old ?? EMPTY_BANNERS)
            );
            void queryClient.invalidateQueries({ queryKey: queryKeys.banners.public(seccion) });
        },
        [adminQueryKey, seccion]
    );

    const createMutation = useMutation(
        {
            mutationFn: (datos: CreateBannerRequest) => bannerApi.crearAdmin({ ...datos, seccion }),
            onSuccess: (created) => {
                setBannersCache((prev) =>
                    [...prev, created].sort((a, b) => a.orden - b.orden || a.id - b.id)
                );
                showSuccess('Banner creado exitosamente');
            },
            onError: (err) => {
                const msg = err instanceof Error ? err.message : 'No se pudo crear el banner';
                showError(msg);
            },
        },
        queryClient
    );

    const updateMutation = useMutation(
        {
            mutationFn: ({ id, datos }: { id: number; datos: UpdateBannerRequest }) =>
                bannerApi.actualizarAdmin(id, { ...datos, seccion }),
            onSuccess: (updated) => {
                setBannersCache((prev) =>
                    prev
                        .map((b) => (b.id === updated.id ? updated : b))
                        .sort((a, b) => a.orden - b.orden || a.id - b.id)
                );
                showSuccess('Banner actualizado exitosamente');
            },
            onError: (err) => {
                const msg = err instanceof Error ? err.message : 'No se pudo actualizar el banner';
                showError(msg);
            },
        },
        queryClient
    );

    const toggleMutation = useMutation(
        {
            mutationFn: (id: number) => bannerApi.toggleEstadoAdmin(id),
            onMutate: (id: number) => {
                const previousBanners = [...banners];
                setBannersCache((prev) =>
                    prev.map((b) => (b.id === id ? { ...b, activo: !b.activo } : b))
                );
                return { previousBanners };
            },
            onSuccess: (updated) => {
                setBannersCache((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
                showSuccess(
                    updated.activo
                        ? 'Campaña activada correctamente'
                        : 'Campaña pausada correctamente'
                );
            },
            onError: (err, _id, context) => {
                if (context?.previousBanners) {
                    setBannersCache(() => context.previousBanners);
                }
                const msg =
                    err instanceof Error ? err.message : 'No se pudo cambiar el estado del banner';
                showError(msg);
            },
        },
        queryClient
    );

    const reorderMutation = useMutation(
        {
            mutationFn: (nuevosBanners: BannerApi[]) =>
                bannerApi.reordenarAdmin(nuevosBanners.map((b) => b.id)),
            onMutate: (nuevosBanners: BannerApi[]) => {
                const previousBanners = [...banners];
                setBannersCache(() => nuevosBanners);
                return { previousBanners };
            },
            onSuccess: (reordered) => {
                setBannersCache(() => reordered);
                showSuccess('Orden actualizado');
            },
            onError: (err, _vars, context) => {
                if (context?.previousBanners) {
                    setBannersCache(() => context.previousBanners);
                }
                const msg = err instanceof Error ? err.message : 'No se pudo actualizar el orden';
                showError(msg);
            },
        },
        queryClient
    );

    const deleteMutation = useMutation(
        {
            mutationFn: async (id: number) => {
                await bannerApi.eliminarAdmin(id);
                return id;
            },
            onSuccess: (deletedId) => {
                setBannersCache((prev) => prev.filter((b) => b.id !== deletedId));
                showSuccess('Banner eliminado definitivamente');
            },
            onError: (err) => {
                const msg = err instanceof Error ? err.message : 'No se pudo eliminar el banner';
                showError(msg);
            },
        },
        queryClient
    );

    const createBanner = async (datos: CreateBannerRequest): Promise<boolean> => {
        try {
            await createMutation.mutateAsync(datos);
            return true;
        } catch {
            return false;
        }
    };

    const updateBanner = async (id: number, datos: UpdateBannerRequest): Promise<boolean> => {
        try {
            await updateMutation.mutateAsync({ id, datos });
            return true;
        } catch {
            return false;
        }
    };

    const toggleEstado = async (id: number): Promise<boolean> => {
        try {
            await toggleMutation.mutateAsync(id);
            return true;
        } catch {
            return false;
        }
    };

    const reordenarLista = async (nuevosBanners: BannerApi[]): Promise<boolean> => {
        try {
            await reorderMutation.mutateAsync(nuevosBanners);
            return true;
        } catch {
            return false;
        }
    };

    const reordering = reorderMutation.isPending;
    const saving =
        createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

    const moveUp = async (index: number): Promise<boolean> => {
        if (index <= 0 || index >= banners.length || reordering) return false;
        const copy = [...banners];
        const temp = copy[index]!;
        copy[index] = copy[index - 1]!;
        copy[index - 1] = temp;

        return reordenarLista(copy);
    };

    const moveDown = async (index: number): Promise<boolean> => {
        if (index < 0 || index >= banners.length - 1 || reordering) return false;
        const copy = [...banners];
        const temp = copy[index]!;
        copy[index] = copy[index + 1]!;
        copy[index + 1] = temp;

        return reordenarLista(copy);
    };

    const deleteBanner = async (id: number): Promise<boolean> => {
        try {
            await deleteMutation.mutateAsync(id);
            return true;
        } catch {
            return false;
        }
    };

    return {
        banners,
        loading,
        error,
        saving,
        reordering,
        refetch,
        createBanner,
        updateBanner,
        toggleEstado,
        moveUp,
        moveDown,
        deleteBanner,
    };
}
