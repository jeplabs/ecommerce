import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib';
import { useToast } from '@/stores';
import { couponsApi } from '../api/couponsApi';
import type {
    CouponApi,
    CreateCouponRequest,
    PromotionStatus,
    UpdateCouponRequest,
} from '../types';

const EMPTY_COUPONS: CouponApi[] = [];

export function useAdminCoupons(estado?: PromotionStatus) {
    const queryClient = useQueryClient();
    const { showSuccess, showError } = useToast();
    const adminQueryKey = queryKeys.coupons.admin(estado);

    const {
        data,
        isLoading: loading,
        error: queryError,
        refetch: queryRefetch,
    } = useQuery({
        queryKey: adminQueryKey,
        queryFn: async () => {
            try {
                return await couponsApi.listarAdmin(estado);
            } catch (err) {
                const msg = err instanceof Error ? err.message : 'Error al cargar cupones';
                showError(msg);
                throw err;
            }
        },
    });

    const invalidateCaches = useCallback(() => {
        void queryClient.invalidateQueries({ queryKey: queryKeys.coupons.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.cart.all });
        void queryClient.invalidateQueries({ queryKey: queryKeys.shipping.all });
    }, [queryClient]);

    const createMutation = useMutation({
        mutationFn: (datos: CreateCouponRequest) => couponsApi.crearAdmin(datos),
        onSuccess: () => {
            invalidateCaches();
            showSuccess('Cupón / regla creado exitosamente');
        },
        onError: (err) => {
            showError(err instanceof Error ? err.message : 'No se pudo crear el cupón');
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, datos }: { id: number; datos: UpdateCouponRequest }) =>
            couponsApi.actualizarAdmin(id, datos),
        onSuccess: () => {
            invalidateCaches();
            showSuccess('Cupón / regla actualizado exitosamente');
        },
        onError: (err) => {
            showError(err instanceof Error ? err.message : 'No se pudo actualizar el cupón');
        },
    });

    const toggleMutation = useMutation({
        mutationFn: (id: number) => couponsApi.toggleEstadoAdmin(id),
        onSuccess: (updated) => {
            invalidateCaches();
            showSuccess(updated.activo ? 'Cupón activado' : 'Cupón pausado');
        },
        onError: (err) => {
            showError(
                err instanceof Error ? err.message : 'No se pudo cambiar el estado del cupón'
            );
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => couponsApi.eliminarAdmin(id),
        onSuccess: () => {
            invalidateCaches();
            showSuccess('Cupón eliminado definitivamente');
        },
        onError: (err) => {
            showError(err instanceof Error ? err.message : 'No se pudo eliminar el cupón');
        },
    });

    const createCoupon = useCallback(
        async (datos: CreateCouponRequest): Promise<boolean> => {
            try {
                await createMutation.mutateAsync(datos);
                return true;
            } catch {
                return false;
            }
        },
        [createMutation]
    );

    const updateCoupon = useCallback(
        async (id: number, datos: UpdateCouponRequest): Promise<boolean> => {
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

    const deleteCoupon = useCallback(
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
        coupons: data ?? EMPTY_COUPONS,
        loading,
        error: queryError
            ? queryError instanceof Error
                ? queryError.message
                : 'Error al cargar cupones'
            : null,
        saving,
        refetch,
        createCoupon,
        updateCoupon,
        toggleEstado,
        deleteCoupon,
    };
}
