import { describe, expect, it, beforeEach, vi } from 'vitest';
import { getCatalogo, invalidateCatalogoCache } from './catalogApi';
import { queryClient, queryKeys } from '@/lib';
import { mockProduct } from '@/test/msw/fixtures/products';

describe('catalogApi', () => {
    beforeEach(() => {
        invalidateCatalogoCache();
    });

    it('getCatalogo devuelve la página con productos y facetas', async () => {
        const page = await getCatalogo();

        expect(page.content.length).toBeGreaterThan(0);
        expect(page.totalElements).toBeGreaterThan(0);
        expect(page.content.some((p) => p.slug === mockProduct.slug)).toBe(true);
    });

    it('getCatalogo consulta con query string y soporta forceFresh', async () => {
        const first = await getCatalogo('page=0&size=10');
        const fresh = await getCatalogo('page=0&size=10', { forceFresh: true });

        expect(fresh).not.toBe(first);
        expect(fresh.content.length).toBe(first.content.length);
    });

    it('invalidateCatalogoCache delega la invalidación en TanStack Query', () => {
        const spy = vi.spyOn(queryClient, 'invalidateQueries');
        invalidateCatalogoCache();
        expect(spy).toHaveBeenCalledWith({ queryKey: queryKeys.products.all });
        spy.mockRestore();
    });
});
