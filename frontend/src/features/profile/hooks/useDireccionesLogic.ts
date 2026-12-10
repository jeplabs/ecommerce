import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addressApi } from '../api/addressApi';
import type {
    AddressApi,
    CreateAddressRequest,
    UpdateAddressRequest,
    AddressActionResult,
} from '../types/address';
import { redirectUnauthorized } from '@/lib/http-session';
import { ApiError, queryKeys } from '@/lib';

const EMPTY_ADDRESSES: AddressApi[] = [];

function toErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Error desconocido';
}

function toErrorStatus(error: unknown): number | undefined {
    return error instanceof ApiError ? error.status : undefined;
}

function toErrorFields(error: unknown): unknown {
    return error instanceof ApiError ? error.data : undefined;
}

export function useDireccionesLogic(enabled = true) {
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const handleAuthError = useCallback(
        (status: number | undefined) => redirectUnauthorized(status, navigate),
        [navigate]
    );

    const addressesQuery = useQuery<AddressApi[]>({
        queryKey: queryKeys.profile.addresses(),
        queryFn: async () => {
            try {
                const data = await addressApi.listar();
                return Array.isArray(data) ? data : [];
            } catch (err) {
                handleAuthError(toErrorStatus(err));
                throw err;
            }
        },
        enabled,
    });

    const invalidateAddresses = useCallback(async () => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.profile.addresses() });
    }, [queryClient]);

    const crearMutation = useMutation({
        mutationFn: (datos: CreateAddressRequest) => addressApi.crear(datos),
        onSuccess: invalidateAddresses,
    });

    const actualizarMutation = useMutation({
        mutationFn: ({ id, datos }: { id: number; datos: UpdateAddressRequest }) =>
            addressApi.actualizar(id, datos),
        onSuccess: invalidateAddresses,
    });

    const cambiarPrincipalMutation = useMutation({
        mutationFn: (id: number) => addressApi.cambiarPrincipal(id),
        onSuccess: invalidateAddresses,
    });

    const eliminarMutation = useMutation({
        mutationFn: (id: number) => addressApi.eliminar(id),
        onSuccess: invalidateAddresses,
    });

    const { refetch } = addressesQuery;
    const fetchDirecciones = useCallback(async () => {
        if (!enabled) return;
        await refetch();
    }, [enabled, refetch]);

    const crearDireccion = useCallback(
        async (datos: CreateAddressRequest): Promise<AddressActionResult<AddressApi>> => {
            try {
                const nueva = await crearMutation.mutateAsync(datos);
                return { success: true, data: nueva };
            } catch (err) {
                if (handleAuthError(toErrorStatus(err))) {
                    return { success: false, error: 'Sesión expirada' };
                }
                return {
                    success: false,
                    error: toErrorMessage(err),
                    fields: toErrorFields(err),
                };
            }
        },
        [crearMutation, handleAuthError]
    );

    const actualizarDireccion = useCallback(
        async (
            id: number,
            datos: UpdateAddressRequest
        ): Promise<AddressActionResult> => {
            try {
                await actualizarMutation.mutateAsync({ id, datos });
                return { success: true };
            } catch (err) {
                if (handleAuthError(toErrorStatus(err))) {
                    return { success: false, error: 'Sesión expirada' };
                }
                return {
                    success: false,
                    error: toErrorMessage(err),
                    fields: toErrorFields(err),
                };
            }
        },
        [actualizarMutation, handleAuthError]
    );

    const cambiarPrincipal = useCallback(
        async (id: number): Promise<AddressActionResult> => {
            try {
                await cambiarPrincipalMutation.mutateAsync(id);
                return { success: true };
            } catch (err) {
                if (handleAuthError(toErrorStatus(err))) {
                    return { success: false, error: 'Sesión expirada' };
                }
                return { success: false, error: toErrorMessage(err) };
            }
        },
        [cambiarPrincipalMutation, handleAuthError]
    );

    const eliminarDireccion = useCallback(
        async (id: number): Promise<AddressActionResult> => {
            try {
                await eliminarMutation.mutateAsync(id);
                return { success: true };
            } catch (err) {
                if (handleAuthError(toErrorStatus(err))) {
                    return { success: false, error: 'Sesión expirada' };
                }
                return { success: false, error: toErrorMessage(err) };
            }
        },
        [eliminarMutation, handleAuthError]
    );

    const saving =
        crearMutation.isPending ||
        actualizarMutation.isPending ||
        cambiarPrincipalMutation.isPending ||
        eliminarMutation.isPending;

    return {
        direcciones: addressesQuery.error ? EMPTY_ADDRESSES : (addressesQuery.data ?? EMPTY_ADDRESSES),
        loading: enabled && addressesQuery.isLoading,
        saving,
        error: addressesQuery.error ? toErrorMessage(addressesQuery.error) : null,
        fetchDirecciones,
        crearDireccion,
        actualizarDireccion,
        cambiarPrincipal,
        eliminarDireccion,
    };
}
