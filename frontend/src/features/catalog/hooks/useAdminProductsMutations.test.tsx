import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { clearAuthTokens, setAccessToken } from '@/lib/auth-token-store';
import { createAppQueryClient } from '@/lib/react-query';
import { server } from '@/test/msw/server';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { mockProduct } from '@/test/msw/fixtures/products';
import { resetDynamicProducts } from '@/test/msw/fixtures/products-registry';
import { useAdminProductsMutations } from './useAdminProductsMutations';

function createWrapper() {
    const queryClient = createAppQueryClient();
    return function Wrapper({ children }: { children: ReactNode }) {
        return <AppProviders queryClient={queryClient}>{children}</AppProviders>;
    };
}

describe('useAdminProductsMutations', () => {
    beforeEach(() => {
        resetDynamicProducts();
        setAccessToken(mockAdminAuthTokenResponse.token);
    });

    afterEach(() => {
        clearAuthTokens();
    });

    it('crea, consulta admin, actualiza, gestiona imágenes, cambia estado y elimina un producto', async () => {
        const { result } = renderHook(() => useAdminProductsMutations(), {
            wrapper: createWrapper(),
        });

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
            const adminDetail = await result.current.getProductByIdAdmin(createdId);
            expect(adminDetail.id).toBe(createdId);
        });

        await act(async () => {
            const upd = await result.current.updateProduct(createdId, {
                nombre: 'Producto Mutación Editado',
            });
            expect(upd.success).toBe(true);
        });

        let addedImageId = 0;
        await act(async () => {
            const imgRes = await result.current.addProductImages(createdId, [
                'https://cdn.example.com/mut-2.webp',
            ]);
            expect(imgRes.success).toBe(true);
            if (imgRes.success && imgRes.data?.length) {
                addedImageId = imgRes.data[0]!.id;
            }
        });

        if (addedImageId > 0) {
            await act(async () => {
                const mainRes = await result.current.changeMainImage(createdId, addedImageId);
                expect(mainRes.success).toBe(true);
            });

            await act(async () => {
                const delImgRes = await result.current.deleteProductImage(createdId, addedImageId);
                expect(delImgRes.success).toBe(true);
            });
        }

        await act(async () => {
            const st = await result.current.updateProductStatus(createdId, 'OCULTO');
            expect(st.success).toBe(true);
        });

        await act(async () => {
            const delRes = await result.current.deleteProduct(mockProduct.id);
            expect(delRes.success).toBe(true);
        });
    });

    it('retorna { success: false, message } cuando fallan las mutaciones HTTP', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        server.use(
            http.patch('*/api/productos/:id', () =>
                HttpResponse.json({ error: 'Error actualizando' }, { status: 500 })
            ),
            http.delete('*/api/productos/:id', () =>
                HttpResponse.json({ error: 'No se puede eliminar' }, { status: 409 })
            ),
            http.patch('*/api/productos/:id/estado', () =>
                HttpResponse.json({ error: 'Estado inválido' }, { status: 400 })
            ),
            http.post('*/api/productos/:id/imagenes', () =>
                HttpResponse.json({ error: 'Error subiendo' }, { status: 500 })
            ),
            http.delete('*/api/productos/:productId/imagenes/:imageId', () =>
                HttpResponse.json({ error: 'Imagen no encontrada' }, { status: 404 })
            ),
            http.patch('*/api/productos/:productId/imagenes/:imageId/principal', () =>
                HttpResponse.json({ error: 'Imagen no encontrada' }, { status: 404 })
            )
        );

        const { result } = renderHook(() => useAdminProductsMutations(), {
            wrapper: createWrapper(),
        });

        await act(async () => {
            expect((await result.current.updateProduct(1, { nombre: 'X' })).success).toBe(false);
            expect((await result.current.deleteProduct(1)).success).toBe(false);
            expect((await result.current.updateProductStatus(1, 'OCULTO')).success).toBe(false);
            expect(
                (await result.current.addProductImages(1, ['https://cdn.example.com/a.webp']))
                    .success
            ).toBe(false);
            expect((await result.current.deleteProductImage(1, 999)).success).toBe(false);
            expect((await result.current.changeMainImage(1, 999)).success).toBe(false);
        });

        errorSpy.mockRestore();
    });
});
