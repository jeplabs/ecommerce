import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib';
import { useToast } from '@/stores';
import { paymentPromotionsApi } from '../api/paymentPromotionsApi';
import type {
    CreatePaymentPromotionRequest,
    PaymentPromotionApi,
    PromotionStatus,
    UpdatePaymentPromotionRequest,
} from '../types';

const EMPTY_PAYMENT_PROMOS: PaymentPromotionApi[] = [];

export function useAdminPaymentPromotions(estado?: PromotionStatus) {
    const queryClient = useQueryClient();
    const { showSuccess, showError } = useToast();
    const adminQueryKey = queryKeys.paymentPromotions.admin(estado);

    const {
        data,
        isLoading: loading,
        error: queryError,
        refetch: queryRefetch,
    } = useQuery({
        queryKey: adminQueryKey,
        queryFn: async () => {
            try {
                return await paymentPromotionsApi.listarAdmin(estado);
            } catch (err) {
                const msg =
                    err instanceof Error ? err.message : 'Error al cargar promociones de pago';
                showError(msg);
                throw err;
            }
        },
    });

    const invalidateCaches = useCallback(() => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.paymentPromotions.all });
        void queryClient.invalidateQueries({ queryKey: ['cart', 'checkout-preview'] });
    }, [queryClient]);

    const createMutation = useMutation({
        mutationFn: (datos: CreatePaymentPromotionRequest) =>
            paymentPromotionsApi.crearAdmin(datos),
        onSuccess: () => {
            invalidateCaches();
            showSuccess('Promoción de medio de pago creada exitosamente');
        },
        onError: (err) => {
            showError(
                err instanceof Error ? err.message : 'No se pudo crear la promoción de pago'
            );
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, datos }: { id: number; datos: UpdatePaymentPromotionRequest }) =>
            paymentPromotionsApi.actualizarAdmin(id, datos),
        onSuccess: () => {
            invalidateCaches();
            showSuccess('Promoción de medio de pago actualizada exitosamente');
        },
        onError: (err) => {
            showError(
                err instanceof Error ? err.message : 'No se pudo actualizar la promoción de pago'
            );
        },
    });

    const toggleMutation = useMutation({
        mutationFn: (id: number) => paymentPromotionsApi.toggleEstadoAdmin(id),
        onSuccess: (updated) => {
            invalidateCaches();
            showSuccess(
                updated.activo ? 'Promoción de pago activada' : 'Promoción de pago pausada'
            );
        },
        onError: (err) => {
            showError(
                err instanceof Error
                    ? err.message
                    : 'No se pudo cambiar el estado de la promoción de pago'
            );
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => paymentPromotionsApi.eliminarAdmin(id),
        onSuccess: () => {
            invalidateCaches();
            showSuccess('Promoción de pago eliminada definitivamente');
        },
        onError: (err) => {
            showError(
                err instanceof Error ? err.message : 'No se pudo eliminar la promoción de pago'
            );
        },
    });

    const createPaymentPromotion = useCallback(
        async (datos: CreatePaymentPromotionRequest): Promise<boolean> => {
            try {
                await createMutation.mutateAsync(datos);
                return true;
            } catch {
                return false;
            }
        },
        [createMutation]
    );

    const updatePaymentPromotion = useCallback(
        async (id: number, datos: UpdatePaymentPromotionRequest): Promise<boolean> => {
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

    const deletePaymentPromotion = useCallback(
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
        paymentPromotions: data ?? EMPTY_PAYMENT_PROMOS,
        loading,
        error: queryError
            ? queryError instanceof Error
                ? queryError.message
                : 'Error al cargar promociones de pago'
            : null,
        saving,
        refetch,
        createPaymentPromotion,
        updatePaymentPromotion,
        toggleEstado,
        deletePaymentPromotion,
    };
}
