import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib';
import { packsApi } from '../api/packsApi';
import type { PackApi } from '../types';

const EMPTY_PACKS: PackApi[] = [];

export function usePublicPacks(options?: { enabled?: boolean }) {
    const { data, isLoading, error: queryError, refetch: queryRefetch } = useQuery({
        queryKey: queryKeys.packs.public(),
        queryFn: () => packsApi.listarVigentes(),
        enabled: options?.enabled ?? true,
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
                : 'Error al cargar packs promocionales'
            : null,
        refetch,
    };
}
