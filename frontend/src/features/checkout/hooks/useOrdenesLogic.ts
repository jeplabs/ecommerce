import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orderApi } from '../api/orderApi';
import type { OrderApi } from '../types';
import { redirectUnauthorized } from '@/lib/http-session';
import { ApiError, queryKeys } from '@/lib';

const PAGE_SIZE = 10;
const EMPTY_ORDERS: OrderApi[] = [];

export type OrderActionResult<T = void> =
    | { success: true; data?: T }
    | { success: false; error: string };

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

function toErrorStatus(error: unknown): number | undefined {
    return error instanceof ApiError ? error.status : undefined;
}

export function useOrdenesLogic() {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const [page, setPage] = useState(0);
    const [detailLoading, setDetailLoading] = useState(false);
    const [ordenSeleccionada, setOrdenSeleccionada] = useState<OrderApi | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    const handleAuthError = useCallback(
        (status: number | undefined) => redirectUnauthorized(status, navigate),
        [navigate]
    );

    const listQuery = useQuery({
        queryKey: queryKeys.orders.myList(page, PAGE_SIZE),
        queryFn: async () => {
            try {
                const data = await orderApi.listarMisOrdenes(page, PAGE_SIZE);
                const content = data.content ?? [];
                for (const orden of content) {
                    queryClient.setQueryData<OrderApi>(queryKeys.orders.myDetail(orden.id), orden);
                }
                return data;
            } catch (err) {
                handleAuthError(toErrorStatus(err));
                throw err;
            }
        },
        placeholderData: keepPreviousData,
    });

    const ordenes = listQuery.error ? EMPTY_ORDERS : (listQuery.data?.content ?? EMPTY_ORDERS);
    const totalPages = listQuery.data?.totalPages ?? 0;
    const totalElements = listQuery.data?.totalElements ?? 0;

    const rememberDetalle = useCallback(
        (orden: OrderApi) => {
            setOrdenSeleccionada(orden);
            queryClient.setQueryData<OrderApi>(queryKeys.orders.myDetail(orden.id), orden);
        },
        [queryClient]
    );

    const obtenerDetalleLocal = useCallback(
        (ordenId: number): OrderApi | null => {
            const fromList = ordenes.find((orden) => orden.id === ordenId);
            if (fromList) return fromList;
            if (ordenSeleccionada?.id === ordenId) return ordenSeleccionada;
            return queryClient.getQueryData<OrderApi>(queryKeys.orders.myDetail(ordenId)) ?? null;
        },
        [ordenes, ordenSeleccionada, queryClient]
    );

    const { refetch } = listQuery;
    const fetchOrdenes = useCallback(
        async (pageNum = 0) => {
            setActionError(null);
            if (pageNum !== page) {
                setPage(pageNum);
                return;
            }
            await refetch();
        },
        [page, refetch]
    );

    const cargarDetalle = useCallback(
        async (ordenId: number): Promise<OrderActionResult<OrderApi>> => {
            const local = obtenerDetalleLocal(ordenId);
            if (local) {
                rememberDetalle(local);
                return { success: true, data: local };
            }

            setDetailLoading(true);
            setActionError(null);
            try {
                const data = await queryClient.fetchQuery({
                    queryKey: queryKeys.orders.myDetail(ordenId),
                    queryFn: () => orderApi.obtenerOrden(ordenId),
                });
                rememberDetalle(data);
                return { success: true, data };
            } catch (err) {
                if (handleAuthError(toErrorStatus(err))) {
                    return { success: false, error: 'Sesión expirada' };
                }
                const message = toErrorMessage(err);
                setActionError(message);
                return { success: false, error: message };
            } finally {
                setDetailLoading(false);
            }
        },
        [handleAuthError, obtenerDetalleLocal, rememberDetalle, queryClient]
    );

    const cerrarDetalle = useCallback(() => {
        setOrdenSeleccionada(null);
    }, []);

    const cancelMutation = useMutation({
        mutationFn: (ordenId: number) => orderApi.cancelarOrden(ordenId),
        onSuccess: async (data) => {
            rememberDetalle(data);
            await queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
        },
    });

    const cancelarOrden = useCallback(
        async (ordenId: number): Promise<OrderActionResult<OrderApi>> => {
            try {
                const data = await cancelMutation.mutateAsync(ordenId);
                return { success: true, data };
            } catch (err) {
                if (handleAuthError(toErrorStatus(err))) {
                    return { success: false, error: 'Sesión expirada' };
                }
                return { success: false, error: toErrorMessage(err) };
            }
        },
        [cancelMutation, handleAuthError]
    );

    const irAPagina = useCallback(
        (nuevaPagina: number) => {
            if (nuevaPagina < 0 || nuevaPagina >= totalPages) return;
            setPage(nuevaPagina);
        },
        [totalPages]
    );

    const error = actionError ?? (listQuery.error ? toErrorMessage(listQuery.error) : null);

    return {
        ordenes,
        page,
        totalPages,
        totalElements,
        loading: listQuery.isLoading,
        detailLoading,
        ordenSeleccionada,
        error,
        fetchOrdenes,
        cargarDetalle,
        cerrarDetalle,
        cancelarOrden,
        irAPagina,
        obtenerDetalleLocal,
        rememberDetalle,
    };
}

export default useOrdenesLogic;
