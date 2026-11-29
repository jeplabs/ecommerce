import { test, expect } from '../../fixtures/test';
import { mockProduct } from '../../../src/test/msw/fixtures/products';

test.describe('Historia de Usuario: Ciclo de Vida del Carrito de Compras', () => {
    test('agrega un producto, incrementa su cantidad y lo elimina dejando el carrito vacío', async ({
        page,
        loginPage,
        catalogPage,
        cartPage,
    }) => {
        await loginPage.loginAsCustomer();
        await catalogPage.goto();
        await catalogPage.addProductToCart(mockProduct.nombre);

        await cartPage.goto();
        await expect(cartPage.heading).toBeVisible();
        await expect(cartPage.itemsContainer.getByText(mockProduct.nombre)).toBeVisible();

        await cartPage.increaseQuantity();
        await expect(cartPage.itemsContainer.getByText('2', { exact: true })).toBeVisible();

        await cartPage.removeItem();
        await expect(page.getByText('Tu carrito está vacío')).toBeVisible();
    });
});
