import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryClient, queryKeys } from '@/lib';
import { useProducts } from './useProducts';
import { getBySlug, getById } from '../api/productsApi';
import type { ProductApi } from '../types';

export async function fetchProductBySlug(slug: string): Promise<ProductApi> {
    try {
        return await getBySlug(slug);
    } catch {
        const numericId = Number.parseInt(slug, 10);
        if (Number.isFinite(numericId) && String(numericId) === slug) {
            return getById(numericId);
        }
        throw new Error('Producto no encontrado');
    }
}

export function useProductDetail(slug: string) {
    const { upsertProduct } = useProducts();

    const { data, isLoading, error, refetch } = useQuery(
        {
            queryKey: queryKeys.products.detailSlug(slug),
            queryFn: async () => {
                const product = await fetchProductBySlug(slug);
                upsertProduct(product);
                return product;
            },
            enabled: Boolean(slug),
            retry: false,
        },
        queryClient
    );

    const reload = useCallback(
        async (_options?: { silent?: boolean }) => {
            if (!slug) return;
            await refetch();
        },
        [slug, refetch]
    );

    return {
        producto: error || !slug ? null : (data ?? null),
        loading: Boolean(slug) && isLoading,
        reload,
    };
}
