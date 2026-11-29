import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryClient, queryKeys } from '@/lib';
import { categoryApi } from '../api';
import type { CategoryApi } from '../types';

const EMPTY_CATEGORIES: CategoryApi[] = [];

/**
 * Hook público de lectura del árbol de categorías con TanStack Query.
 * Las mutaciones administrativas viven en `useAdminCategorias`.
 */
export function useCategorias() {
    const { data, isLoading, refetch } = useQuery(
        {
            queryKey: queryKeys.categories.tree(),
            queryFn: () => categoryApi.getAll(),
        },
        queryClient
    );

    const arbolCategorias = data ?? EMPTY_CATEGORIES;

    const reloadCategorias = useCallback(async () => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
        const result = await refetch();
        return result.data ?? EMPTY_CATEGORIES;
    }, [refetch]);

    return {
        arbolCategorias,
        loading: isLoading,
        reloadCategorias,
    };
}
