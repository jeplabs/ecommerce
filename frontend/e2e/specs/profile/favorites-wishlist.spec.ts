import { test, expect } from '../../fixtures/test';
import { mockProduct } from '../../../src/test/msw/fixtures/products';

test.describe('Historia de Usuario: Lista de Deseos (Favoritos)', () => {
    test('marca un producto como favorito desde su ficha y lo elimina desde el perfil', async ({
        page,
        loginPage,
        productDetailPage,
        profilePage,
    }) => {
        await loginPage.loginAsCustomer();
        await productDetailPage.goto(mockProduct.slug);

        await productDetailPage.addToFavorites();

        await profilePage.goto('favoritos');
        await expect(page.getByRole('heading', { name: 'Mis favoritos', level: 2 })).toBeVisible();
        await expect(page.getByText(mockProduct.nombre)).toBeVisible();

        await page.getByRole('button', { name: 'Quitar', exact: true }).click();
        await expect(page.getByText('Aún no tienes favoritos')).toBeVisible();
    });
});
