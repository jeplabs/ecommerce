import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib';
import { useToast } from '@/stores';
import { packsApi } from '../api/packsApi';
import type {
    CreatePackRequest,
    PackApi,
    PromotionStatus,
    UpdatePackRequest,
} from '../types';

const EMPTY_PACKS: PackApi[] = [];

export function useAdminPacks(estado?: PromotionStatus) {
    const queryClient = useQueryClient();
    const { showSuccess, showError } = useToast();
    const adminQueryKey = queryKeys.packs.admin(estado);

    const {
        data,
        isLoading: loading,
        error: queryError,
        refetch: queryRefetch,
    } = useQuery({
        queryKey: adminQueryKey,
        queryFn: async () => {
            try {
                return await packsApi.listarAdmin(estado);
            } catch (err) {
                const msg = err instanceof Error ? err.message : 'Error al cargar packs';
                showError(msg);
                throw err;
            }
        },
    });

    const invalidateCaches = useCallback(() => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.packs.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.cart.all });
    }, [queryClient]);

    const createMutation = useMutation({
        mutationFn: (datos: CreatePackRequest) => packsApi.crearAdmin(datos),
        onSuccess: () => {
            invalidateCaches();
            showSuccess('Pack creado exitosamente');
        },
        onError: (err) => {
            showError(err instanceof Error ? err.message : 'No se pudo crear el pack');
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, datos }: { id: number; datos: UpdatePackRequest }) =>
            packsApi.actualizarAdmin(id, datos),
        onSuccess: () => {
            invalidateCaches();
            showSuccess('Pack actualizado exitosamente');
        },
        onError: (err) => {
            showError(err instanceof Error ? err.message : 'No se pudo actualizar el pack');
        },
    });

    const toggleMutation = useMutation({
        mutationFn: (id: number) => packsApi.toggleEstadoAdmin(id),
        onSuccess: (updated) => {
            invalidateCaches();
            showSuccess(updated.activo ? 'Pack activado' : 'Pack pausado');
        },
        onError: (err) => {
            showError(err instanceof Error ? err.message : 'No se pudo cambiar el estado del pack');
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => packsApi.eliminarAdmin(id),
        onSuccess: () => {
            invalidateCaches();
            showSuccess('Pack eliminado definitivamente');
        },
        onError: (err) => {
            showError(err instanceof Error ? err.message : 'No se pudo eliminar el pack');
        },
    });

    const createPack = useCallback(
        async (datos: CreatePackRequest): Promise<boolean> => {
            try {
                await createMutation.mutateAsync(datos);
                return true;
            } catch {
                return false;
            }
        },
        [createMutation]
    );

    const updatePack = useCallback(
        async (id: number, datos: UpdatePackRequest): Promise<boolean> => {
            try {
                await updateMutation.mutateAsync({ id, datos });
                return true;
            } catch {
                return false;
            }
        },
        [updateMutation]
    );

    const toggleEstado = useCallback(
        async (id: number): Promise<boolean> => {
            try {
                await toggleMutation.mutateAsync(id);
                return true;
            } catch {
                return false;
            }
        },
        [toggleMutation]
    );

    const deletePack = useCallback(
        async (id: number): Promise<boolean> => {
            try {
                await deleteMutation.mutateAsync(id);
                return true;
            } catch {
                return false;
            }
        },
        [deleteMutation]
    );

    const refetch = useCallback(async () => {
        await queryRefetch();
    }, [queryRefetch]);

    const saving =
        createMutation.isPending ||
        updateMutation.isPending ||
        toggleMutation.isPending ||
        deleteMutation.isPending;

    return {
        packs: data ?? EMPTY_PACKS,
        loading,
        error: queryError
            ? queryError instanceof Error
                ? queryError.message
                : 'Error al cargar packs'
            : null,
        saving,
        refetch,
        createPack,
        updatePack,
        toggleEstado,
        deletePack,
    };
}
