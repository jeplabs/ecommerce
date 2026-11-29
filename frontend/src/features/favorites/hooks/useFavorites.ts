import { useCallback } from 'react';
import type { useFavoritesLogic } from './useFavoritesLogic';
import { useFavoritesStore } from '../store/favorites-store';

export type FavoritesContextValue = ReturnType<typeof useFavoritesLogic>;

/**
 * Hook de dominio para la vista completa de Favoritos (/profile).
 * Para botones individuales en tarjetas de catálogo, usar los selectores atómicos
 * `useIsProductFavorite(productId)` y `useToggleFavorite()`.
 */
export function useFavorites(): FavoritesContextValue {
    const favorites = useFavoritesStore((state) => state.favorites);
    const favoriteIds = useFavoritesStore((state) => state.favoriteIds);
    const loading = useFavoritesStore((state) => state.loading);
    const page = useFavoritesStore((state) => state.page);
    const totalPages = useFavoritesStore((state) => state.totalPages);
    const totalElements = useFavoritesStore((state) => state.totalElements);
    const pageSize = useFavoritesStore((state) => state.pageSize);
    const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite);
    const removeFavorite = useFavoritesStore((state) => state.removeFavorite);
    const reloadFavorites = useFavoritesStore((state) => state.reloadFavorites);
    const setPage = useFavoritesStore((state) => state.setPage);

    const isFavorite = useCallback(
        (id: number) => favoriteIds.has(id),
        [favoriteIds]
    );

    return {
        favorites,
        favoriteIds,
        loading,
        page,
        setPage,
        totalPages,
        totalElements,
        pageSize,
        isFavorite,
        toggleFavorite,
        removeFavorite,
        reloadFavorites,
    };
}
