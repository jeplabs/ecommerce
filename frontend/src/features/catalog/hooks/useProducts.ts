import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib';
import { productApi } from '../api';
import type { ProductApi, ProductImageApi } from '../types';

const EMPTY_PRODUCTS: ProductApi[] = [];
const PUBLIC_ALL_KEY = queryKeys.products.publicList('page=0&size=100');

export interface UseProductsOptions {
    enabled?: boolean;
}

/**
 * Hook público de lectura de productos con TanStack Query.
 * Las mutaciones administrativas viven en `useAdminProductsMutations`.
 */
export function useProducts(options?: UseProductsOptions) {
    const queryClient = useQueryClient();
    const enabled = options?.enabled ?? true;

    const { data: productos = EMPTY_PRODUCTS, isLoading: loading } = useQuery({
        queryKey: PUBLIC_ALL_KEY,
        queryFn: () => productApi.getAll(),
        enabled,
    });

    const reloadProducts = useCallback(async (_forceFresh = false) => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.products.all });
    }, [queryClient]);

    const getProductImages = useCallback(async (productId: number): Promise<ProductImageApi[]> => {
        return productApi.getImages(productId);
    }, []);

    const getProductById = useCallback(async (id: number): Promise<ProductApi> => {
        return productApi.getById(id);
    }, []);

    const upsertProduct = useCallback((product: ProductApi) => {
        queryClient.setQueryData<ProductApi[]>(PUBLIC_ALL_KEY, (prev = EMPTY_PRODUCTS) => {
            const index = prev.findIndex((item) => item.id === product.id);
            if (index === -1) {
                return [...prev, product];
            }
            const next = [...prev];
            next[index] = product;
            return next;
        });
    }, [queryClient]);

    return {
        productos,
        loading,
        getProductImages,
        getProductById,
        reloadProducts,
        upsertProduct,
    };
}
