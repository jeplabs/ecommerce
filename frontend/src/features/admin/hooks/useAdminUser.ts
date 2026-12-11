import { useState, useEffect, useCallback, type SetStateAction } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/stores';
import { authApi, type UserApi, type UserRole } from '@/features/auth';
import { ApiError, getAccessToken, queryKeys, redirectUnauthorized } from '@/lib';
import type { AdminActionResult, UseAdminUserResult } from '../types';

const getToken = () =>
    getAccessToken() ?? (typeof window !== 'undefined' ? localStorage.getItem('token') : null);

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

function toErrorStatus(error: unknown): number | undefined {
    return error instanceof ApiError ? error.status : undefined;
}

function parseUserId(userId: string | number | undefined): number | null {
    if (userId == null || userId === '') return null;
    const parsed = typeof userId === 'number' ? userId : Number(userId);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Detalle y actualización de rol de un usuario (admin) gestionado con TanStack Query.
 */
export function useAdminUser(userId: string | number | undefined): UseAdminUserResult {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const { showSuccess, showError } = useToast();
    const numericId = parseUserId(userId);
    const tokenPresent = Boolean(getToken());
    const [draft, setDraft] = useState<{ userId: number | null; rol: UserRole | '' } | null>(null);

    const handleAuthError = useCallback(
        (status: number | undefined) => redirectUnauthorized(status, navigate),
        [navigate]
    );

    useEffect(() => {
        if (numericId != null && !tokenPresent) {
            navigate('/login', { replace: true });
        }
    }, [numericId, tokenPresent, navigate]);

    const enabled = numericId != null && tokenPresent;

    const userQuery = useQuery<UserApi>({
        queryKey: queryKeys.users.adminDetail(numericId ?? 0),
        queryFn: async () => {
            try {
                return await authApi.getUsuarioById(numericId!);
            } catch (err) {
                if (!handleAuthError(toErrorStatus(err))) {
                    showError(toErrorMessage(err));
                    navigate('/admin/users', { replace: true });
                }
                throw err;
            }
        },
        enabled,
    });

    const user = enabled ? (userQuery.data ?? null) : null;
    const rol: UserRole | '' =
        draft && draft.userId === numericId ? draft.rol : (user?.rol || '');

    const setRol = useCallback(
        (action: SetStateAction<UserRole | ''>) => {
            setDraft((prev) => {
                const currentRol: UserRole | '' =
                    prev && prev.userId === numericId ? prev.rol : (user?.rol || '');
                const nextRol = typeof action === 'function' ? action(currentRol) : action;
                return { userId: numericId, rol: nextRol };
            });
        },
        [numericId, user]
    );

    const updateRolMutation = useMutation({
        mutationFn: ({ id, nextRol }: { id: number; nextRol: UserRole }) =>
            authApi.updateUsuarioRol(id, nextRol),
        onSuccess: (updated) => {
            queryClient.setQueryData<UserApi>(queryKeys.users.adminDetail(updated.id), updated);
            void queryClient.invalidateQueries({ queryKey: queryKeys.users.adminList() });
            setDraft(null);
            showSuccess('Rol actualizado');
        },
    });

    const updateRol = useCallback(
        async (nextRol: UserRole): Promise<AdminActionResult<UserApi>> => {
            if (!user) {
                return { success: false, error: 'Sin datos de usuario' };
            }

            try {
                const updated = await updateRolMutation.mutateAsync({ id: user.id, nextRol });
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
        [user, updateRolMutation, handleAuthError, showError]
    );

    return {
        user,
        rol,
        setRol,
        loading: enabled && userQuery.isLoading,
        saving: updateRolMutation.isPending,
        updateRol,
    };
}
