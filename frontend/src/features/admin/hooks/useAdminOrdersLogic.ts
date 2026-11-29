import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useToast } from '@/stores';
import { orderApi, type OrderApi, type OrderStatus } from '@/features/checkout';
import { ApiError, getAccessToken, queryClient, queryKeys, redirectUnauthorized } from '@/lib';
import type {
    AdminActionResult,
    AdminOrderStatusFilter,
    UseAdminOrdersLogicResult,
} from '../types';

const PAGE_SIZE = 10;

type OrdersPage = Awaited<ReturnType<typeof orderApi.listarOrdenesAdmin>>;

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

function toErrorStatus(error: unknown): number | undefined {
    return error instanceof ApiError ? error.status : undefined;
}

const hasToken = () => Boolean(getAccessToken());

/**
 * Listado paginado de órdenes (admin) con `useQuery` + `useMutation` de TanStack Query.
 */
export function useAdminOrdersLogic(): UseAdminOrdersLogicResult {
    const navigate = useNavigate();
    const { showSuccess, showError } = useToast();
    const tokenPresent = hasToken();

    const [page, setPage] = useState(0);
    const [estadoFiltro, setEstadoFiltroState] = useState<AdminOrderStatusFilter>('');
    const [updatingId, setUpdatingId] = useState<number | null>(null);

    const [detailModalOpen, setDetailModalOpen] = useState(false);
    const [ordenDetalle, setOrdenDetalle] = useState<OrderApi | null>(null);

    const handleAuthError = useCallback(
        (status: number | undefined) => redirectUnauthorized(status, navigate),
        [navigate]
    );

    useEffect(() => {
        if (!tokenPresent) navigate('/login', { replace: true });
    }, [tokenPresent, navigate]);

    const listKey = queryKeys.orders.adminList({ page, size: PAGE_SIZE, estado: estadoFiltro });

    const query = useQuery(
        {
            queryKey: listKey,
            queryFn: async () => {
                try {
                    return await orderApi.listarOrdenesAdmin({
                        page,
                        size: PAGE_SIZE,
                        estado: estadoFiltro || undefined,
                    });
                } catch (err) {
                    handleAuthError(toErrorStatus(err));
                    console.error('Error al listar órdenes (admin)', err);
                    throw err;
                }
            },
            enabled: tokenPresent,
            placeholderData: keepPreviousData,
        },
        queryClient
    );

    const updateStatusMutation = useMutation(
        {
            mutationFn: ({
                ordenId,
                nuevoEstado,
            }: {
                ordenId: number;
                nuevoEstado: OrderStatus;
            }) => orderApi.actualizarEstadoOrdenAdmin(ordenId, nuevoEstado),
            onMutate: ({ ordenId }) => {
                setUpdatingId(ordenId);
            },
            onSuccess: (updated, { ordenId }) => {
                queryClient.setQueryData<OrdersPage>(listKey, (old) =>
                    old
                        ? {
                              ...old,
                              content: old.content.map((o) => (o.id === ordenId ? updated : o)),
                          }
                        : old
                );
                void queryClient.invalidateQueries({
                    queryKey: queryKeys.orders.all,
                    refetchType: 'none',
                });
                setOrdenDetalle((prev) => (prev?.id === ordenId ? updated : prev));
                showSuccess('Estado del pedido actualizado');
            },
            onSettled: () => {
                setUpdatingId(null);
            },
        },
        queryClient
    );

    const detailMutation = useMutation(
        {
            mutationFn: (ordenId: number) => orderApi.obtenerOrdenAdmin(ordenId),
            onMutate: () => {
                setDetailModalOpen(true);
                setOrdenDetalle(null);
            },
            onSuccess: (data) => {
                setOrdenDetalle(data);
            },
            onError: () => {
                setDetailModalOpen(false);
            },
        },
        queryClient
    );

    const ordenes = query.error ? [] : (query.data?.content ?? []);
    const totalPages = query.data?.totalPages ?? 0;
    const totalElements = query.data?.totalElements ?? 0;

    const setEstadoFiltro = useCallback((valor: AdminOrderStatusFilter) => {
        setEstadoFiltroState(valor);
        setPage(0);
    }, []);

    const irAPagina = useCallback(
        (nuevaPagina: number) => {
            if (nuevaPagina < 0 || nuevaPagina >= totalPages) return;
            setPage(nuevaPagina);
        },
        [totalPages]
    );

    const updateEstadoOrden = useCallback(
        async (ordenId: number, nuevoEstado: OrderStatus): Promise<AdminActionResult<OrderApi>> => {
            try {
                const updated = await updateStatusMutation.mutateAsync({ ordenId, nuevoEstado });
                return { success: true, data: updated };
            } catch (err) {
                if (handleAuthError(toErrorStatus(err))) {
                    return { success: false, error: 'Sesión expirada' };
                }
                const message = toErrorMessage(err);
                showError(message);
                return { success: false, error: message };
            }
        },
        [handleAuthError, showError, updateStatusMutation]
    );

    const abrirDetalle = useCallback(
        async (ordenId: number): Promise<AdminActionResult<OrderApi>> => {
            try {
                const data = await detailMutation.mutateAsync(ordenId);
                return { success: true, data };
            } catch (err) {
                if (handleAuthError(toErrorStatus(err))) {
                    return { success: false, error: 'Sesión expirada' };
                }
                const message = toErrorMessage(err);
                showError(message);
                return { success: false, error: message };
            }
        },
        [detailMutation, handleAuthError, showError]
    );

    const cerrarDetalle = useCallback(() => {
        setDetailModalOpen(false);
        setOrdenDetalle(null);
    }, []);

    const { refetch: queryRefetch } = query;
    const refetch = useCallback(async () => {
        await queryRefetch();
    }, [queryRefetch]);

    return {
        ordenes,
        page,
        totalPages,
        totalElements,
        loading: query.isLoading || (query.isFetching && query.isPlaceholderData),
        estadoFiltro,
        setEstadoFiltro,
        error: query.error ? toErrorMessage(query.error) : null,
        updatingId,
        irAPagina,
        updateEstadoOrden,
        refetch,
        detailModalOpen,
        ordenDetalle,
        detailLoading: detailMutation.isPending,
        abrirDetalle,
        cerrarDetalle,
    };
}
