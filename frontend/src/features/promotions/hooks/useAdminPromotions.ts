import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib';
import { useToast } from '@/stores';
import * as promotionApi from '../api/promotionApi';
import type {
    CreatePromotionRequest,
    PromotionApi,
    PromotionStatus,
    UpdatePromotionRequest,
} from '../types';

const EMPTY_PROMOTIONS: PromotionApi[] = [];

export interface UseAdminPromotionsReturn {
    promotions: PromotionApi[];
    loading: boolean;
    error: string | null;
    saving: boolean;
    refetch: () => Promise<void>;
    createPromotion: (datos: CreatePromotionRequest) => Promise<boolean>;
    updatePromotion: (id: number, datos: UpdatePromotionRequest) => Promise<boolean>;
    toggleEstado: (id: number) => Promise<boolean>;
    deletePromotion: (id: number) => Promise<boolean>;
}

export function useAdminPromotions(estado?: PromotionStatus): UseAdminPromotionsReturn {
    const queryClient = useQueryClient();
    const { showSuccess, showError } = useToast();
    const adminQueryKey = queryKeys.promotions.admin(estado);

    const {
        data,
        isLoading: loading,
        error: queryError,
        refetch: queryRefetch,
    } = useQuery({
        queryKey: adminQueryKey,
        queryFn: async () => {
            try {
                return await promotionApi.listarAdmin(estado);
            } catch (err) {
                const msg = err instanceof Error ? err.message : 'Error al cargar promociones';
                showError(msg);
                throw err;
            }
        },
    });

    const invalidateRelatedCaches = useCallback(() => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.promotions.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.products.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.favorites.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.cart.all });
    }, [queryClient]);

    const createMutation = useMutation({
        mutationFn: (datos: CreatePromotionRequest) => promotionApi.crearAdmin(datos),
        onSuccess: () => {
            invalidateRelatedCaches();
            showSuccess('Promoción creada exitosamente');
        },
        onError: (err) => {
            const msg = err instanceof Error ? err.message : 'No se pudo crear la promoción';
            showError(msg);
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, datos }: { id: number; datos: UpdatePromotionRequest }) =>
            promotionApi.actualizarAdmin(id, datos),
        onSuccess: () => {
            invalidateRelatedCaches();
            showSuccess('Promoción actualizada exitosamente');
        },
        onError: (err) => {
            const msg = err instanceof Error ? err.message : 'No se pudo actualizar la promoción';
            showError(msg);
        },
    });

    const toggleMutation = useMutation({
        mutationFn: (id: number) => promotionApi.toggleEstadoAdmin(id),
        onMutate: async (id: number) => {
            await queryClient.cancelQueries({ queryKey: adminQueryKey });
            const previous = queryClient.getQueryData<PromotionApi[]>(adminQueryKey);
            queryClient.setQueryData<PromotionApi[]>(adminQueryKey, (old = EMPTY_PROMOTIONS) =>
                old.map((p) => (p.id === id ? { ...p, activo: !p.activo } : p))
            );
            return { previous };
        },
        onSuccess: (updated) => {
            invalidateRelatedCaches();
            showSuccess(
                updated.activo
                    ? 'Promoción activada correctamente'
                    : 'Promoción pausada correctamente'
            );
        },
        onError: (err, _id, context) => {
            if (context?.previous !== undefined) {
                queryClient.setQueryData(adminQueryKey, context.previous);
            }
            const msg =
                err instanceof Error ? err.message : 'No se pudo cambiar el estado de la promoción';
            showError(msg);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => promotionApi.eliminarAdmin(id),
        onSuccess: () => {
            invalidateRelatedCaches();
            showSuccess('Promoción eliminada definitivamente');
        },
        onError: (err) => {
            const msg = err instanceof Error ? err.message : 'No se pudo eliminar la promoción';
            showError(msg);
        },
    });

    const createPromotion = useCallback(
        async (datos: CreatePromotionRequest): Promise<boolean> => {
            try {
                await createMutation.mutateAsync(datos);
                return true;
            } catch {
                return false;
            }
        },
        [createMutation]
    );

    const updatePromotion = useCallback(
        async (id: number, datos: UpdatePromotionRequest): Promise<boolean> => {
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

    const deletePromotion = useCallback(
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
        promotions: data ?? EMPTY_PROMOTIONS,
        loading,
        error: queryError
            ? queryError instanceof Error
                ? queryError.message
                : 'Error al cargar promociones'
            : null,
        saving,
        refetch,
        createPromotion,
        updatePromotion,
        toggleEstado,
        deletePromotion,
    };
}
