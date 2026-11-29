import { useCallback, useEffect } from 'react';import { useAuth } from '@/app/providers';
import { useFavoritesStore } from '../store/favorites-store';

export function useFavoritesLogic() {
    const { isAuthenticated } = useAuth();

    const favorites = useFavoritesStore((state) => state.favorites);
    const favoriteIds = useFavoritesStore((state) => state.favoriteIds);
    const loading = useFavoritesStore((state) => state.loading);
    const page = useFavoritesStore((state) => state.page);
    const setPage = useFavoritesStore((state) => state.setPage);
    const totalPages = useFavoritesStore((state) => state.totalPages);
    const totalElements = useFavoritesStore((state) => state.totalElements);
    const pageSize = useFavoritesStore((state) => state.pageSize);
    const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite);
    const removeFavorite = useFavoritesStore((state) => state.removeFavorite);
    const reloadFavorites = useFavoritesStore((state) => state.reloadFavorites);
    const setAuthenticated = useFavoritesStore((state) => state.setAuthenticated);

    useEffect(() => {
        setAuthenticated(isAuthenticated);
    }, [isAuthenticated, setAuthenticated]);

    const isFavorite = useCallback(
        (productId: number) => favoriteIds.has(productId),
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
