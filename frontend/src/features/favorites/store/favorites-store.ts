import { create } from 'zustand';
import type { ProductApi } from '@/features/catalog';
import {
    addFavorite as addFavoriteApi,
    fetchFavoriteIds,
    fetchFavorites,
    removeFavorite as removeFavoriteApi,
} from '../api/favoritesApi';
import type { FavoriteProduct, ToggleFavoriteResult } from '../types';

export const FAVORITES_DEFAULT_PAGE_SIZE = 12;

export interface FavoritesStoreState {
    favorites: FavoriteProduct[];
    favoriteIds: Set<number>;
    loading: boolean;
    page: number;
    totalPages: number;
    totalElements: number;
    pageSize: number;
    isAuthenticated: boolean;
    setPage: (page: number) => void;
    setAuthenticated: (isAuthenticated: boolean) => void;
    reloadFavorites: () => Promise<void>;
    isFavorite: (productId: number) => boolean;
    toggleFavorite: (product: ProductApi) => Promise<ToggleFavoriteResult>;
    removeFavorite: (productId: number) => Promise<void>;
    reset: () => void;
}

const initialState = {
    favorites: [] as FavoriteProduct[],
    favoriteIds: new Set<number>(),
    loading: true,
    page: 1,
    totalPages: 1,
    totalElements: 0,
    pageSize: FAVORITES_DEFAULT_PAGE_SIZE,
    isAuthenticated: false,
};

export const useFavoritesStore = create<FavoritesStoreState>((set, get) => ({
    ...initialState,

    setPage: (nextPage: number) => {
        set({ page: nextPage });
        void get().reloadFavorites();
    },

    setAuthenticated: (isAuthenticated: boolean) => {
        const prevAuth = get().isAuthenticated;
        set({ isAuthenticated });
        if (prevAuth !== isAuthenticated || get().loading) {
            void get().reloadFavorites();
        }
    },

    reloadFavorites: async () => {
        const { isAuthenticated, page } = get();
        if (!isAuthenticated) {
            set({
                favorites: [],
                favoriteIds: new Set(),
                totalElements: 0,
                totalPages: 1,
                loading: false,
            });
            return;
        }

        set({ loading: true });
        try {
            const [ids, pageData] = await Promise.all([
                fetchFavoriteIds().catch(() => []),
                fetchFavorites(page - 1, FAVORITES_DEFAULT_PAGE_SIZE).catch(() => ({
                    content: [],
                    totalElements: 0,
                    totalPages: 1,
                    size: FAVORITES_DEFAULT_PAGE_SIZE,
                    number: 0,
                })),
            ]);

            set({
                favoriteIds: new Set(ids),
                favorites: pageData.content,
                totalElements: pageData.totalElements ?? ids.length,
                totalPages: Math.max(1, pageData.totalPages ?? 1),
                loading: false,
            });
        } catch {
            set({
                favorites: [],
                favoriteIds: new Set(),
                totalElements: 0,
                totalPages: 1,
                loading: false,
            });
        }
    },

    isFavorite: (productId: number) => get().favoriteIds.has(productId),

    toggleFavorite: async (product: ProductApi): Promise<ToggleFavoriteResult> => {
        const { isAuthenticated, favoriteIds, favorites, totalElements } = get();
        if (!isAuthenticated) {
            return { success: false, requiresAuth: true };
        }

        const wasFavorite = favoriteIds.has(product.id);
        const prevIds = new Set(favoriteIds);
        const prevFavorites = [...favorites];
        const prevTotal = totalElements;

        try {
            if (wasFavorite) {
                const nextIds = new Set(favoriteIds);
                nextIds.delete(product.id);
                const nextTotal = Math.max(0, totalElements - 1);
                set({
                    favoriteIds: nextIds,
                    favorites: favorites.filter((item) => item.productId !== product.id),
                    totalElements: nextTotal,
                    totalPages: Math.max(1, Math.ceil(nextTotal / FAVORITES_DEFAULT_PAGE_SIZE)),
                });

                await removeFavoriteApi(product.id);
                return { success: true, added: false };
            }

            const nextIds = new Set(favoriteIds);
            nextIds.add(product.id);
            set({ favoriteIds: nextIds });

            const nuevo = await addFavoriteApi(product.id);
            const nextTotal = totalElements + 1;
            set((state) => ({
                favorites: [nuevo, ...state.favorites],
                totalElements: nextTotal,
                totalPages: Math.max(1, Math.ceil(nextTotal / FAVORITES_DEFAULT_PAGE_SIZE)),
            }));

            return { success: true, added: true };
        } catch (error) {
            set({
                favoriteIds: prevIds,
                favorites: prevFavorites,
                totalElements: prevTotal,
            });

            const message =
                error instanceof Error ? error.message : 'No se pudo actualizar favoritos';
            return { success: false, error: message };
        }
    },

    removeFavorite: async (productId: number) => {
        const { favoriteIds, favorites, totalElements } = get();
        const prevIds = new Set(favoriteIds);
        const prevFavorites = [...favorites];
        const prevTotal = totalElements;

        try {
            const nextIds = new Set(favoriteIds);
            nextIds.delete(productId);
            const nextTotal = Math.max(0, totalElements - 1);
            set({
                favoriteIds: nextIds,
                favorites: favorites.filter((item) => item.productId !== productId),
                totalElements: nextTotal,
                totalPages: Math.max(1, Math.ceil(nextTotal / FAVORITES_DEFAULT_PAGE_SIZE)),
            });

            await removeFavoriteApi(productId);
        } catch (err) {
            set({
                favoriteIds: prevIds,
                favorites: prevFavorites,
                totalElements: prevTotal,
            });
            throw err;
        }
    },

    reset: () =>
        set({
            ...initialState,
            favoriteIds: new Set<number>(),
        }),
}));

/**
 * Selector atómico O(1): solo re-renderiza el componente si el estado de favorito
 * de este productId específico cambia entre true y false.
 */
export function useIsProductFavorite(productId: number): boolean {
    return useFavoritesStore((state) => state.favoriteIds.has(productId));
}

/**
 * Selector atómico para la acción de alternar favorito (referencia estable).
 */
export function useToggleFavorite() {
    return useFavoritesStore((state) => state.toggleFavorite);
}

export function resetFavoritesStore(): void {
    useFavoritesStore.getState().reset();
}
