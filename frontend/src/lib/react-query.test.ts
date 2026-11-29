import { describe, expect, it } from 'vitest';
import { ApiError } from './api/api-error';
import { queryKeys } from './query-keys';
import { queryClient, resetQueryClientCache } from './react-query';

describe('react-query infrastructure', () => {
    it('construye queryKeys jerárquicas consistentes para invalidación por prefijo', () => {
        expect(queryKeys.categories.tree()).toEqual(['categories', 'tree']);
        expect(queryKeys.products.byCategory(83, 24)).toEqual([
            'products',
            'by-category',
            83,
            24,
        ]);
        expect(queryKeys.banners.public('HERO_CAROUSEL')).toEqual([
            'banners',
            'public',
            'HERO_CAROUSEL',
        ]);
        expect(queryKeys.favorites.ids()).toEqual(['favorites', 'ids']);
    });

    it('resetQueryClientCache limpia las entradas almacenadas en el QueryClient', () => {
        queryClient.setQueryData(queryKeys.categories.tree(), [{ id: 1, nombre: 'Test' }]);
        expect(queryClient.getQueryData(queryKeys.categories.tree())).toBeDefined();

        resetQueryClientCache();
        expect(queryClient.getQueryData(queryKeys.categories.tree())).toBeUndefined();
    });

    it('ApiError preserva status para decisiones de no-reintento (401, 409, 410)', () => {
        const err410 = new ApiError('Carrito expirado', 410, { codigo: 'CARRITO_EXPIRADO' });
        expect(err410.status).toBe(410);
    });
});
