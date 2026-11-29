import { test, expect } from '../../fixtures/test';
import { mockProduct } from '../../../src/test/msw/fixtures/products';

test.describe('Historia de Usuario: Protección de Carrito y Checkout para Invitados', () => {
    test('redirige a /login cuando un visitante no autenticado intenta agregar al carrito', async ({
        page,
        catalogPage,
        loginPage,
    }) => {
        await catalogPage.goto();
        await expect(page.getByText(mockProduct.nombre)).toBeVisible();

        await catalogPage.addProductToCart(mockProduct.nombre);

        await expect(page).toHaveURL(/\/login/);
        await expect(loginPage.heading).toBeVisible();
    });

    test('redirige a /login cuando un visitante no autenticado navega a /cart', async ({
        page,
        cartPage,
        loginPage,
    }) => {
        await cartPage.goto();

        await expect(page).toHaveURL(/\/login/);
        await expect(loginPage.heading).toBeVisible();
    });
});
