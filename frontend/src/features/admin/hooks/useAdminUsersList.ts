import { useEffect, useCallback, type SetStateAction } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi, type UserApi } from '@/features/auth';
import { ApiError, getAccessToken, queryKeys, redirectUnauthorized } from '@/lib';
import type { UseAdminUsersListResult } from '../types';

const EMPTY_USERS: UserApi[] = [];

const getToken = () =>
    getAccessToken() ?? (typeof window !== 'undefined' ? localStorage.getItem('token') : null);

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

function toErrorStatus(error: unknown): number | undefined {
    return error instanceof ApiError ? error.status : undefined;
}

/**
 * Carga el listado de usuarios para el panel admin con TanStack Query.
 * Maneja 401 (sesión) de forma uniforme con el resto de hooks de datos.
 */
export function useAdminUsersList(): UseAdminUsersListResult {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const tokenPresent = Boolean(getToken());

    const handleAuthError = useCallback(
        (status: number | undefined) => redirectUnauthorized(status, navigate),
        [navigate]
    );

    useEffect(() => {
        if (!tokenPresent) {
            navigate('/login', { replace: true });
        }
    }, [tokenPresent, navigate]);

    const query = useQuery<UserApi[]>({
        queryKey: queryKeys.users.adminList(),
        queryFn: async () => {
            try {
                return await authApi.listUsuarios();
            } catch (err) {
                handleAuthError(toErrorStatus(err));
                console.error('Error al obtener usuarios', err);
                throw err;
            }
        },
        enabled: tokenPresent,
    });

    const setUsers = useCallback(
        (updater: SetStateAction<UserApi[]>) => {
            queryClient.setQueryData<UserApi[]>(queryKeys.users.adminList(), (prev = EMPTY_USERS) =>
                typeof updater === 'function' ? updater(prev) : updater
            );
        },
        [queryClient]
    );

    const { refetch: queryRefetch } = query;
    const refetch = useCallback(async () => {
        if (!getToken()) {
            navigate('/login', { replace: true });
            return;
        }
        await queryRefetch();
    }, [navigate, queryRefetch]);

    return {
        users: query.error ? EMPTY_USERS : (query.data ?? EMPTY_USERS),
        setUsers,
        loading: tokenPresent && query.isLoading,
        error: query.error ? toErrorMessage(query.error) : null,
        refetch,
    };
}
