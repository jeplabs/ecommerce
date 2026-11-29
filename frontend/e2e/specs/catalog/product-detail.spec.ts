import { test, expect } from '../../fixtures/test';
import { mockProduct, mockSoldOutProduct } from '../../../src/test/msw/fixtures/products';

test.describe('Historia de Usuario: Ficha de Detalle de Producto', () => {
    test('navega a la ficha del producto desde una tarjeta del catálogo', async ({
        page,
        catalogPage,
    }) => {
        await catalogPage.goto();
        await expect(page.getByText(mockProduct.nombre)).toBeVisible();

        await catalogPage.openProductDetailFromCard(mockProduct.nombre);

        await expect(page).toHaveURL(`/producto/${mockProduct.slug}`);
        await expect(page.getByRole('heading', { name: mockProduct.nombre })).toBeVisible();
    });

    test('bloquea la compra cuando el producto se encuentra sin stock', async ({
        page,
        productDetailPage,
    }) => {
        await productDetailPage.goto(mockSoldOutProduct.slug);

        await expect(
            page.getByRole('heading', { name: mockSoldOutProduct.nombre, level: 1 })
        ).toBeVisible();
        await expect(page.getByText('✕ Sin stock')).toBeVisible();
        await expect(productDetailPage.outOfStockButton).toBeDisabled();
    });

    test('renderiza la descripción completa del producto de forma segura', async ({
        page,
        productDetailPage,
    }) => {
        await productDetailPage.goto(mockProduct.slug);

        await expect(page.getByText(mockProduct.descripcion)).toBeVisible();
    });
});
