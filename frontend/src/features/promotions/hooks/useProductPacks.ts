import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib';
import { packsApi } from '../api/packsApi';
import type { PackApi } from '../types';

const EMPTY_PACKS: PackApi[] = [];

export function useProductPacks(productoId: number | null | undefined) {
    const enabled = typeof productoId === 'number' && productoId > 0;

    const { data, isLoading, error: queryError, refetch: queryRefetch } = useQuery({
        queryKey: queryKeys.packs.byProduct(enabled ? productoId : 0),
        queryFn: () => packsApi.listarPorProducto(productoId!),
        enabled,
        staleTime: 2 * 60_000,
    });

    const refetch = useCallback(async () => {
        await queryRefetch();
    }, [queryRefetch]);

    return {
        packs: data ?? EMPTY_PACKS,
        isLoading,
        error: queryError
            ? queryError instanceof Error
                ? queryError.message
                : 'Error al cargar packs del producto'
            : null,
        refetch,
    };
}
