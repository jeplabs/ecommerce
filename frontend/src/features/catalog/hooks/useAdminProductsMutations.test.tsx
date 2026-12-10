import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { mockProduct } from '@/test/msw/fixtures/products';
import { resetDynamicProducts } from '@/test/msw/fixtures/products-registry';
import { useAdminProductsMutations } from './useAdminProductsMutations';

function Wrapper({ children }: { children: ReactNode }) {
    return <AppProviders>{children}</AppProviders>;
}

describe('useAdminProductsMutations', () => {
    beforeEach(() => {
        resetDynamicProducts();
        setAccessToken(mockAdminAuthTokenResponse.token);
    });

    it('crea, actualiza, cambia estado y elimina un producto', async () => {
        const { result } = renderHook(() => useAdminProductsMutations(), { wrapper: Wrapper });

        let createdId = 0;
        await act(async () => {
            const created = await result.current.createProduct({
                sku: 'MUT-001',
                nombre: 'Producto Mutación',
                descripcion: 'Desc',
                stock: 10,
                precio: { precioVenta: 150, precioCosto: 100, moneda: 'GTQ' },
                categoriaIds: [1],
                imagenesUrl: ['https://cdn.example.com/mut.webp'],
            });
            createdId = created.id;
            expect(created.sku).toBe('MUT-001');
        });

        await act(async () => {
            const upd = await result.current.updateProduct(createdId, {
                nombre: 'Producto Mutación Editado',
            });
            expect(upd.success).toBe(true);
        });

        await act(async () => {
            const st = await result.current.updateProductStatus(createdId, 'OCULTO');
            expect(st.success).toBe(true);
        });

        await act(async () => {
            await result.current.deleteProduct(mockProduct.id);
        });
    });
});
