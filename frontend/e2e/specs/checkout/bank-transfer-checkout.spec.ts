import { test, expect } from '../../fixtures/test';
import { mockProduct } from '../../../src/test/msw/fixtures/products';

test.describe('Historia de Usuario: Compra Completa por Transferencia Bancaria', () => {
    test('completa el flujo de checkout desde el catálogo hasta la confirmación de orden', async ({
        page,
        loginPage,
        catalogPage,
        cartPage,
        checkoutPage,
    }) => {
        await loginPage.loginAsCustomer();
        await catalogPage.goto();
        await catalogPage.addProductToCart(mockProduct.nombre);

        await cartPage.goto();
        await expect(page.getByText(mockProduct.nombre)).toBeVisible();
        await cartPage.proceedToCheckout();

        await expect(page).toHaveURL(/\/checkout/);
        await expect(checkoutPage.heading).toBeVisible();
        await expect(checkoutPage.continueToPaymentButton).toBeDisabled();

        await checkoutPage.selectShippingOption('Envío estándar');
        await checkoutPage.continueToPayment();

        await expect(
            page.getByRole('heading', { name: 'Método de pago', level: 2 })
        ).toBeVisible();
        await checkoutPage.selectPaymentMethod('Transferencia bancaria');
        await checkoutPage.confirmOrder();

        await expect(page).toHaveURL(/\/checkout\/success/);
        await expect(
            page.getByRole('heading', { name: 'Pedido registrado — pago pendiente', level: 1 })
        ).toBeVisible();
    });
});
