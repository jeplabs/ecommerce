import { test, expect } from '../../fixtures/test';
import { MOCK_ORDER_PENDING_ID } from '../../../src/test/msw/fixtures/orders-registry';

test.describe('Historia de Usuario: Administración de Pedidos', () => {
    test('lista los pedidos de clientes y confirma un pedido pendiente', async ({
        page,
        loginPage,
        adminOrdersPage,
    }) => {
        await loginPage.loginAsAdmin();
        await adminOrdersPage.goto();

        await expect(page.getByText(`#${MOCK_ORDER_PENDING_ID}`)).toBeVisible();

        await adminOrdersPage.changeOrderStatus(MOCK_ORDER_PENDING_ID, 'CONFIRMADA');

        await expect(
            page.getByRole('combobox', {
                name: `Cambiar estado del pedido ${MOCK_ORDER_PENDING_ID}`,
            })
        ).toHaveValue('CONFIRMADA');
        await expect(page.getByText('Estado del pedido actualizado')).toBeVisible();
    });

    test('filtra el historial administrativo por estado ENVIADA', async ({
        page,
        loginPage,
        adminOrdersPage,
    }) => {
        await loginPage.loginAsAdmin();
        await adminOrdersPage.goto();

        await adminOrdersPage.filterByStatus('ENVIADA');

        await expect(page.getByText('#503')).toBeVisible();
        await expect(page.getByText('#501')).toHaveCount(0);
    });
});
