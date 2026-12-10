import { useCallback, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/app/providers/useAuth';
import { queryKeys } from '@/lib';
import type { ProductApi } from '@/features/catalog';
import {
    addFavorite as addFavoriteApi,
    fetchFavoriteIds,
    fetchFavorites,
    removeFavorite as removeFavoriteApi,
} from '../api/favoritesApi';
import type { FavoritePage, FavoriteProduct, ToggleFavoriteResult } from '../types';

export const FAVORITES_DEFAULT_PAGE_SIZE = 12;

const EMPTY_IDS: number[] = [];
const EMPTY_FAVORITES: FavoriteProduct[] = [];

function useCanUseFavorites(): boolean {
    const { isAuthenticated, userRol } = useAuth();
    return isAuthenticated && userRol === 'ROLE_CUSTOMER';
}

/**
 * Selector atómico vía TanStack Query `select`: el componente consumidor solo
 * re-renderiza cuando el booleano de este `productId` cambia entre true y false.
 */
export function useIsProductFavorite(productId: number): boolean {
    const canUseFavorites = useCanUseFavorites();

    const { data = false } = useQuery({
        queryKey: queryKeys.favorites.ids(),
        queryFn: fetchFavoriteIds,
        enabled: canUseFavorites,
        select: (ids) => ids.includes(productId),
    });

    return canUseFavorites ? data : false;
}

/**
 * Mutación optimista para agregar o quitar un producto de favoritos.
 * Actualiza inmediatamente `queryKeys.favorites.ids()`, revierte si el servidor falla
 * e invalida `queryKeys.favorites.all` al finalizar.
 */
export function useToggleFavorite() {
    const queryClient = useQueryClient();
    const canUseFavorites = useCanUseFavorites();

    const mutation = useMutation({
        mutationFn: async ({ productId, wasFavorite }: { productId: number; wasFavorite: boolean }) => {
            if (wasFavorite) {
                await removeFavoriteApi(productId);
                return { added: false };
            }
            await addFavoriteApi(productId);
            return { added: true };
        },
        onMutate: async ({ productId, wasFavorite }) => {
            await queryClient.cancelQueries({ queryKey: queryKeys.favorites.ids() });
            const previousIds = queryClient.getQueryData<number[]>(queryKeys.favorites.ids());

            queryClient.setQueryData<number[]>(queryKeys.favorites.ids(), (old = EMPTY_IDS) =>
                wasFavorite
                    ? old.filter((id) => id !== productId)
                    : old.includes(productId)
                      ? old
                      : [...old, productId]
            );

            return { previousIds };
        },
        onError: (_err, _vars, context) => {
            if (context?.previousIds !== undefined) {
                queryClient.setQueryData(queryKeys.favorites.ids(), context.previousIds);
            }
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.favorites.all });
        },
    });

    return useCallback(
        async (product: ProductApi): Promise<ToggleFavoriteResult> => {
            if (!canUseFavorites) {
                return { success: false, requiresAuth: true };
            }

            const currentIds = queryClient.getQueryData<number[]>(queryKeys.favorites.ids()) ?? EMPTY_IDS;
            const wasFavorite = currentIds.includes(product.id);

            try {
                const { added } = await mutation.mutateAsync({ productId: product.id, wasFavorite });
                return { success: true, added };
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : 'No se pudo actualizar favoritos';
                return { success: false, error: message };
            }
        },
        [canUseFavorites, queryClient, mutation]
    );
}

/**
 * Mutación optimista para eliminar un favorito por ID, actualizando tanto los IDs
 * como las páginas cacheadas de la lista de favoritos.
 */
export function useRemoveFavorite() {
    const queryClient = useQueryClient();

    const mutation = useMutation({
        mutationFn: (productId: number) => removeFavoriteApi(productId),
        onMutate: async (productId: number) => {
            await queryClient.cancelQueries({ queryKey: queryKeys.favorites.all });
            const previousIds = queryClient.getQueryData<number[]>(queryKeys.favorites.ids());
            const previousPages = queryClient.getQueriesData<FavoritePage>({
                queryKey: [...queryKeys.favorites.all, 'page'],
            });

            queryClient.setQueryData<number[]>(queryKeys.favorites.ids(), (old = EMPTY_IDS) =>
                old.filter((id) => id !== productId)
            );

            queryClient.setQueriesData<FavoritePage>(
                { queryKey: [...queryKeys.favorites.all, 'page'] },
                (old) => {
                    if (!old) return old;
                    const nextContent = old.content.filter((item) => item.productId !== productId);
                    const nextTotal = Math.max(0, old.totalElements - (old.content.length - nextContent.length));
                    return {
                        ...old,
                        content: nextContent,
                        totalElements: nextTotal,
                        totalPages: Math.max(1, Math.ceil(nextTotal / (old.size || FAVORITES_DEFAULT_PAGE_SIZE))),
                    };
                }
            );

            return { previousIds, previousPages };
        },
        onError: (_err, _productId, context) => {
            if (context?.previousIds !== undefined) {
                queryClient.setQueryData(queryKeys.favorites.ids(), context.previousIds);
            }
            context?.previousPages?.forEach(([key, data]) => {
                queryClient.setQueryData(key, data);
            });
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.favorites.all });
        },
    });

    return useCallback(
        (productId: number) => mutation.mutateAsync(productId),
        [mutation]
    );
}

/**
 * Hook de la vista de favoritos (lista paginada + acciones CRUD).
 * Para botones de favorito en grillas/tarjetas usar `useIsProductFavorite` y `useToggleFavorite`.
 */
export function useFavorites(initialPage = 1) {
    const queryClient = useQueryClient();
    const canUseFavorites = useCanUseFavorites();
    const [page, setPage] = useState(initialPage);

    const idsQuery = useQuery({
        queryKey: queryKeys.favorites.ids(),
        queryFn: fetchFavoriteIds,
        enabled: canUseFavorites,
    });

    const pageQuery = useQuery({
        queryKey: queryKeys.favorites.page(page - 1, FAVORITES_DEFAULT_PAGE_SIZE),
        queryFn: () => fetchFavorites(page - 1, FAVORITES_DEFAULT_PAGE_SIZE),
        enabled: canUseFavorites,
        placeholderData: keepPreviousData,
    });

    const toggleFavorite = useToggleFavorite();
    const removeFavorite = useRemoveFavorite();

    const favoriteIds = useMemo(
        () => new Set<number>(canUseFavorites ? (idsQuery.data ?? EMPTY_IDS) : EMPTY_IDS),
        [canUseFavorites, idsQuery.data]
    );

    const favorites = canUseFavorites ? (pageQuery.data?.content ?? EMPTY_FAVORITES) : EMPTY_FAVORITES;
    const totalElements = canUseFavorites
        ? (pageQuery.data?.totalElements ?? favoriteIds.size)
        : 0;
    const totalPages = canUseFavorites ? Math.max(1, pageQuery.data?.totalPages ?? 1) : 1;
    const loading = canUseFavorites && (idsQuery.isLoading || pageQuery.isLoading);

    const isFavorite = useCallback(
        (productId: number) => favoriteIds.has(productId),
        [favoriteIds]
    );

    const reloadFavorites = useCallback(async () => {
        if (!canUseFavorites) return;
        await queryClient.invalidateQueries({ queryKey: queryKeys.favorites.all });
    }, [canUseFavorites, queryClient]);

    return {
        favorites,
        favoriteIds,
        loading,
        page,
        setPage,
        totalPages,
        totalElements,
        pageSize: FAVORITES_DEFAULT_PAGE_SIZE,
        isFavorite,
        toggleFavorite,
        removeFavorite,
        reloadFavorites,
    };
}

export type UseFavoritesResult = ReturnType<typeof useFavorites>;
