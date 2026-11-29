import { test, expect } from '../../fixtures/test';
import { mockProduct } from '../../../src/test/msw/fixtures/products';

test.describe('Historia de Usuario: Configuración Multipaís Chile (CLP — 0 decimales)', () => {
    test('formatea precios en CLP con símbolo $ y 0 decimales en el catálogo', async ({
        page,
        apiMock,
        catalogPage,
    }) => {
        apiMock.setCountryConfig('CL');
        await catalogPage.goto();

        await expect(page.getByText(mockProduct.nombre)).toBeVisible();
        // En CLP (decimales: 0), el precio de mockProduct (1200) se formatea con $ y sin decimales (.00 / ,00)
        await expect(catalogPage.catalogGrid).toContainText('$');
        await expect(catalogPage.catalogGrid).not.toContainText('1.200,00');
        await expect(catalogPage.catalogGrid).not.toContainText('1,200.00');
    });
});
