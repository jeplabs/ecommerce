import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { authApi } from '@/features/auth';
import { productApi } from '@/features/catalog';
import { orderApi, type OrderApi, type OrderStatus } from '@/features/checkout';
import { ApiError, getAccessToken, queryKeys, redirectUnauthorized } from '@/lib';
import type { DashboardStats } from '../types';

type DashboardMetrics = Omit<DashboardStats, 'loading' | 'error'>;

const EMPTY_ORDENES_POR_ESTADO: Record<OrderStatus, number> = {
    PENDIENTE: 0,
    CONFIRMADA: 0,
    EN_PROCESO: 0,
    ENVIADA: 0,
    ENTREGADA: 0,
    CANCELADA: 0,
};

const EMPTY_METRICS: DashboardMetrics = {
    totalUsuarios: 0,
    usuariosActivos: 0,
    productosDisponibles: 0,
    productosOcultos: 0,
    totalOrdenes: 0,
    ordenesPorEstado: EMPTY_ORDENES_POR_ESTADO,
    revenueTotal: 0,
    ticketPromedio: 0,
    ultimasOrdenes: [],
};

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

function toErrorStatus(error: unknown): number | undefined {
    return error instanceof ApiError ? error.status : undefined;
}

const hasToken = () =>
    Boolean(
        getAccessToken() || (typeof window !== 'undefined' ? localStorage.getItem('token') : null)
    );

async function fetchDashboardMetrics(): Promise<DashboardMetrics> {
    const [
        usuarios,
        ordenesPage,
        estadoPendiente,
        estadoConfirmada,
        estadoEnProceso,
        estadoEnviada,
        estadoEntregada,
        estadoCancelada,
        prodsDisponibles,
        prodsOcultos,
    ] = await Promise.all([
        authApi.listUsuarios(),
        orderApi.listarOrdenesAdmin({ page: 0, size: 100 }),
        orderApi.listarOrdenesAdmin({ page: 0, size: 1, estado: 'PENDIENTE' }),
        orderApi.listarOrdenesAdmin({ page: 0, size: 1, estado: 'CONFIRMADA' }),
        orderApi.listarOrdenesAdmin({ page: 0, size: 1, estado: 'EN_PROCESO' }),
        orderApi.listarOrdenesAdmin({ page: 0, size: 1, estado: 'ENVIADA' }),
        orderApi.listarOrdenesAdmin({ page: 0, size: 1, estado: 'ENTREGADA' }),
        orderApi.listarOrdenesAdmin({ page: 0, size: 1, estado: 'CANCELADA' }),
        productApi.getAdminPage({ estado: 'DISPONIBLE', page: 0, size: 1 }),
        productApi.getAdminPage({ estado: 'OCULTO', page: 0, size: 1 }),
    ]);

    const todasLasOrdenes: OrderApi[] = ordenesPage.content || [];
    const revenueTotal = todasLasOrdenes.reduce((sum, o) => sum + (o.total || 0), 0);

    return {
        totalUsuarios: usuarios.length,
        usuariosActivos: usuarios.filter((u) => u.activo).length,
        productosDisponibles: prodsDisponibles?.totalElements ?? 0,
        productosOcultos: prodsOcultos?.totalElements ?? 0,
        totalOrdenes: ordenesPage.totalElements ?? 0,
        ordenesPorEstado: {
            PENDIENTE: estadoPendiente?.totalElements ?? 0,
            CONFIRMADA: estadoConfirmada?.totalElements ?? 0,
            EN_PROCESO: estadoEnProceso?.totalElements ?? 0,
            ENVIADA: estadoEnviada?.totalElements ?? 0,
            ENTREGADA: estadoEntregada?.totalElements ?? 0,
            CANCELADA: estadoCancelada?.totalElements ?? 0,
        },
        revenueTotal,
        ticketPromedio: todasLasOrdenes.length > 0 ? revenueTotal / todasLasOrdenes.length : 0,
        ultimasOrdenes: todasLasOrdenes.slice(0, 5),
    };
}

export function useDashboardStats(): DashboardStats {
    const navigate = useNavigate();
    const tokenPresent = hasToken();

    useEffect(() => {
        if (!tokenPresent) {
            navigate('/login', { replace: true });
        }
    }, [tokenPresent, navigate]);

    const query = useQuery<DashboardMetrics>({
        queryKey: queryKeys.dashboard.stats(),
        queryFn: async () => {
            try {
                return await fetchDashboardMetrics();
            } catch (err) {
                if (!redirectUnauthorized(toErrorStatus(err), navigate)) {
                    console.error('Error al cargar estadísticas del dashboard', err);
                }
                throw err;
            }
        },
        enabled: tokenPresent,
    });

    const metrics = query.data ?? EMPTY_METRICS;

    return {
        ...metrics,
        loading: tokenPresent && query.isLoading,
        error: query.error ? toErrorMessage(query.error) : null,
    };
}
