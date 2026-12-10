import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAccessToken } from '@/lib/auth-token-store';
import {
    getPerfil,
    updatePerfil,
    updatePassword as updatePasswordApi,
} from '../api/profileApi';
import type {
    UserApi,
    UpdatePasswordFormValues,
    UpdateProfileRequest,
    ProfileActionResult,
} from '../types';
import { redirectUnauthorized } from '@/lib/http-session';
import { ApiError, queryKeys } from '@/lib';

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

export function useProfileLogic() {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const tokenPresent = hasToken();

    const handleAuthError = useCallback(
        (status: number | undefined) => redirectUnauthorized(status, navigate),
        [navigate]
    );

    useEffect(() => {
        if (!tokenPresent) {
            navigate('/login', { replace: true });
        }
    }, [tokenPresent, navigate]);

    const profileQuery = useQuery<UserApi>({
        queryKey: queryKeys.profile.me(),
        queryFn: async () => {
            try {
                return await getPerfil();
            } catch (err) {
                handleAuthError(toErrorStatus(err));
                throw err;
            }
        },
        enabled: tokenPresent,
    });

    const updatePerfilMutation = useMutation({
        mutationFn: (datos: UpdateProfileRequest) => updatePerfil(datos),
        onSuccess: (actualizado) => {
            queryClient.setQueryData<UserApi>(queryKeys.profile.me(), actualizado);
        },
    });

    const updatePasswordMutation = useMutation({
        mutationFn: (datos: UpdatePasswordFormValues) => updatePasswordApi(datos),
    });

    const { refetch } = profileQuery;
    const fetchPerfil = useCallback(async () => {
        if (!hasToken()) {
            navigate('/login', { replace: true });
            return;
        }
        await refetch();
    }, [navigate, refetch]);

    const updatePerfilHandler = useCallback(
        async (datos: UpdateProfileRequest): Promise<ProfileActionResult> => {
            try {
                const actualizado = await updatePerfilMutation.mutateAsync(datos);
                return { success: true, data: actualizado };
            } catch (err) {
                if (handleAuthError(toErrorStatus(err))) {
                    throw new Error('Sesión expirada');
                }
                return { success: false, error: toErrorMessage(err) };
            }
        },
        [updatePerfilMutation, handleAuthError]
    );

    const updatePassword = useCallback(
        async (
            datos: UpdatePasswordFormValues
        ): Promise<ProfileActionResult<{ mensaje: string }>> => {
            try {
                const result = await updatePasswordMutation.mutateAsync(datos);
                return { success: true, data: result };
            } catch (err) {
                if (handleAuthError(toErrorStatus(err))) {
                    throw new Error('Sesión expirada');
                }
                return { success: false, error: toErrorMessage(err) };
            }
        },
        [updatePasswordMutation, handleAuthError]
    );

    const saving = updatePerfilMutation.isPending || updatePasswordMutation.isPending;

    return {
        usuario: profileQuery.data ?? null,
        loading: tokenPresent && profileQuery.isLoading,
        saving,
        error: profileQuery.error ? toErrorMessage(profileQuery.error) : null,
        fetchPerfil,
        updatePerfil: updatePerfilHandler,
        updatePassword,
    };
}
