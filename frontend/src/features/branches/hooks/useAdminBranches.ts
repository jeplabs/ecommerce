import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { branchApi } from '../api/branchApi';
import type { BranchApi, CreateBranchRequest, UpdateBranchRequest } from '../types';
import { redirectUnauthorized } from '@/lib/http-session';
import { ApiError, queryClient, queryKeys } from '@/lib';
import { getAccessToken } from '@/lib/auth-token-store';

const EMPTY_BRANCHES: BranchApi[] = [];

const getToken = () => getAccessToken();

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

function toErrorStatus(error: unknown): number | undefined {
    return error instanceof ApiError ? error.status : undefined;
}

export function useAdminBranches() {
    const navigate = useNavigate();
    const tokenPresent = Boolean(getToken());
    const adminKey = queryKeys.branches.admin();

    const handleAuthError = useCallback(
        (status: number | undefined) => redirectUnauthorized(status, navigate),
        [navigate]
    );

    useEffect(() => {
        if (!tokenPresent) navigate('/login', { replace: true });
    }, [tokenPresent, navigate]);

    const query = useQuery(
        {
            queryKey: adminKey,
            queryFn: async () => {
                try {
                    return await branchApi.listarAdmin();
                } catch (err) {
                    handleAuthError(toErrorStatus(err));
                    console.error('Error al cargar sucursales (admin):', err);
                    throw err;
                }
            },
            enabled: tokenPresent,
        },
        queryClient
    );

    /** Actualiza la caché admin e invalida el listado público usado en el checkout. */
    const updateCache = useCallback(
        (updater: (prev: BranchApi[]) => BranchApi[]) => {
            queryClient.setQueryData<BranchApi[]>(adminKey, (old) =>
                updater(old ?? EMPTY_BRANCHES)
            );
            void queryClient.invalidateQueries({ queryKey: queryKeys.branches.public() });
        },
        [adminKey]
    );

    const fail = useCallback(
        (err: unknown, fallback: string) => {
            if (handleAuthError(toErrorStatus(err))) {
                return { success: false as const, error: 'Sesión expirada' };
            }
            return { success: false as const, error: toErrorMessage(err) || fallback };
        },
        [handleAuthError]
    );

    const createMutation = useMutation(
        {
            mutationFn: (datos: CreateBranchRequest) => branchApi.crearAdmin(datos),
            onSuccess: (created) => {
                updateCache((prev) => [...prev, created]);
            },
        },
        queryClient
    );

    const updateMutation = useMutation(
        {
            mutationFn: ({ id, datos }: { id: number; datos: UpdateBranchRequest }) =>
                branchApi.actualizarAdmin(id, datos),
            onSuccess: (updated) => {
                updateCache((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
            },
        },
        queryClient
    );

    const activateMutation = useMutation(
        {
            mutationFn: async (id: number) => {
                await branchApi.activarAdmin(id);
                return id;
            },
            onSuccess: (id) => {
                updateCache((prev) =>
                    prev.map((b) => (b.id === id ? { ...b, activo: true } : b))
                );
            },
        },
        queryClient
    );

    const deactivateMutation = useMutation(
        {
            mutationFn: async (id: number) => {
                await branchApi.desactivarAdmin(id);
                return id;
            },
            onSuccess: (id) => {
                updateCache((prev) =>
                    prev.map((b) => (b.id === id ? { ...b, activo: false } : b))
                );
            },
        },
        queryClient
    );

    const crearSucursal = async (datos: CreateBranchRequest) => {
        try {
            const created = await createMutation.mutateAsync(datos);
            return { success: true as const, branch: created };
        } catch (err) {
            return fail(err, 'Error al crear la sucursal');
        }
    };

    const actualizarSucursal = async (id: number, datos: UpdateBranchRequest) => {
        try {
            const updated = await updateMutation.mutateAsync({ id, datos });
            return { success: true as const, branch: updated };
        } catch (err) {
            return fail(err, 'Error al actualizar la sucursal');
        }
    };

    const activarSucursal = async (id: number) => {
        try {
            await activateMutation.mutateAsync(id);
            return { success: true as const };
        } catch (err) {
            return fail(err, 'Error al activar la sucursal');
        }
    };

    const desactivarSucursal = async (id: number) => {
        try {
            await deactivateMutation.mutateAsync(id);
            return { success: true as const };
        } catch (err) {
            return fail(err, 'Error al desactivar la sucursal');
        }
    };

    const { refetch } = query;
    const recargar = useCallback(async () => {
        await refetch();
    }, [refetch]);

    return {
        branches: query.data ?? EMPTY_BRANCHES,
        loading: query.isLoading,
        error: query.error ? toErrorMessage(query.error) : null,
        crearSucursal,
        actualizarSucursal,
        activarSucursal,
        desactivarSucursal,
        recargar,
    };
}

export default useAdminBranches;
