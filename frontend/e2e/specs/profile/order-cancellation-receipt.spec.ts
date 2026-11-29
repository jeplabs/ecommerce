import { test, expect } from '../../fixtures/test';
import {
    MOCK_ORDER_PENDING_ID,
    MOCK_ORDER_TRANSFER_ID,
} from '../../../src/test/msw/fixtures/orders-registry';

test.describe('Historia de Usuario: Gestión de Pedidos y Comprobantes en Perfil', () => {
    test('abre el detalle de un pedido pendiente y lo cancela', async ({
        page,
        loginPage,
        profilePage,
    }) => {
        await loginPage.loginAsCustomer();
        await profilePage.goto('ordenes');

        await page.getByRole('button', { name: 'Ver detalle' }).first().click();
        await expect(page).toHaveURL(new RegExp(`/profile/ordenes/${MOCK_ORDER_PENDING_ID}`));
        await expect(
            page.getByRole('heading', { name: `Pedido #${MOCK_ORDER_PENDING_ID}`, level: 3 })
        ).toBeVisible();

        await page.getByRole('button', { name: 'Cancelar pedido' }).click();
        await expect(page.getByText('Cancelada').first()).toBeVisible();
    });

    test('sube un comprobante PDF en un pedido por transferencia bancaria', async ({
        page,
        loginPage,
        profilePage,
    }) => {
        await loginPage.loginAsCustomer();
        await profilePage.goto(`ordenes/${MOCK_ORDER_TRANSFER_ID}`);

        await expect(page.getByText('Pago por transferencia bancaria')).toBeVisible();
        await page.getByLabel('Comprobante de transferencia').setInputFiles({
            name: 'comprobante.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.from('%PDF-1.4 mock'),
        });

        await page.getByRole('button', { name: 'Enviar comprobante' }).click();
        await expect(page.getByText('Comprobante guardado')).toBeVisible();
    });
});
