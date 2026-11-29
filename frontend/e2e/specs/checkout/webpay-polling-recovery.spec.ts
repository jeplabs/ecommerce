import { test, expect } from '../../fixtures/test';
import { mockProduct } from '../../../src/test/msw/fixtures/products';
import { MOCK_ORDER_PENDING_ID } from '../../../src/test/msw/fixtures/orders-registry';

test.describe('Historia de Usuario: Recuperación de Orden Webpay Aprobada (Polling)', () => {
    test('completa automáticamente una orden aprobada cuando el cliente vuelve al checkout', async ({
        page,
        apiMock,
        loginPage,
        cartPage,
    }) => {
        await loginPage.loginAsCustomer();

        // El cliente ya pagó y el backend confirmó la orden mientras estaba fuera.
        apiMock.addCartItemDirect(mockProduct.id);
        apiMock.setOrderEstado(MOCK_ORDER_PENDING_ID, 'CONFIRMADA');

        // El retorno desde WebPay se perdió: la app guardó el id de la orden pendiente.
        await page.evaluate((pendingId) => {
            window.sessionStorage.setItem('webpay:ordenPendienteId', String(pendingId));
        }, MOCK_ORDER_PENDING_ID);

        await cartPage.goto();
        await expect(page.getByText(mockProduct.nombre)).toBeVisible();
        await cartPage.proceedToCheckout();

        await expect(page).toHaveURL(/\/checkout\/success/);
        await expect(
            page.getByRole('heading', { name: '¡Compra realizada con éxito!', level: 1 })
        ).toBeVisible();

        const storedPendingId = await page.evaluate(() =>
            window.sessionStorage.getItem('webpay:ordenPendienteId')
        );
        expect(storedPendingId).toBeNull();
    });
});
