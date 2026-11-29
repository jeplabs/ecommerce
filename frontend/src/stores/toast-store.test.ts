import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetToastStore, useToastStore } from './toast-store';
import {
    resetFavoritesStore,
    useFavoritesStore,
    useIsProductFavorite,
} from '@/features/favorites/store/favorites-store';

describe('Zustand Stores — useToastStore y useFavoritesStore', () => {
    beforeEach(() => {
        resetToastStore();
        resetFavoritesStore();
    });

    it('useToastStore permite agregar, filtrar y limpiar toasts incluso fuera de React', () => {
        useToastStore.getState().showSuccess('Operación exitosa');
        useToastStore.getState().showError('Error de red');

        const toasts = useToastStore.getState().toasts;
        expect(toasts).toHaveLength(2);
        expect(toasts[0]?.type).toBe('success');
        expect(toasts[1]?.type).toBe('error');

        useToastStore.getState().removeToast(toasts[0]!.id);
        expect(useToastStore.getState().toasts).toHaveLength(1);

        resetToastStore();
        expect(useToastStore.getState().toasts).toHaveLength(0);
    });

    it('useIsProductFavorite solo cambia para el productId afectado (selector atómico O(1))', () => {
        let rendersProd1 = 0;
        let rendersProd2 = 0;

        const hookProd1 = renderHook(() => {
            rendersProd1 += 1;
            return useIsProductFavorite(1);
        });

        const hookProd2 = renderHook(() => {
            rendersProd2 += 1;
            return useIsProductFavorite(2);
        });

        expect(hookProd1.result.current).toBe(false);
        expect(hookProd2.result.current).toBe(false);
        expect(rendersProd1).toBe(1);
        expect(rendersProd2).toBe(1);

        // Marcar solo el producto 1 como favorito
        act(() => {
            useFavoritesStore.setState({ favoriteIds: new Set([1]) });
        });

        expect(hookProd1.result.current).toBe(true);
        expect(hookProd2.result.current).toBe(false);
        // El producto 1 se re-renderizó (1 -> 2), pero el producto 2 NO se re-renderizó (sigue en 1)
        expect(rendersProd1).toBe(2);
        expect(rendersProd2).toBe(1);
    });
});
