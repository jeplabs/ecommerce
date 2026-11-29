import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Page Object Model (POM) para Historial de Pedidos en Admin (`/admin/orders`).
 * Utiliza `getByRole` y `getByLabel` asociados a las etiquetas accesibles de la tabla.
 */
export class AdminOrdersPage {
    readonly heading: Locator;
    readonly statusFilterSelect: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { name: 'Historial de pedidos', level: 1 });
        this.statusFilterSelect = page.getByRole('combobox', { name: 'Filtrar por estado' });
    }

    async goto() {
        await this.page.goto('/admin/orders');
        await expect(this.heading).toBeVisible();
    }

    async changeOrderStatus(orderId: number, statusValue: string) {
        await this.page
            .getByRole('combobox', { name: `Cambiar estado del pedido ${orderId}` })
            .selectOption(statusValue);
        await this.page.getByRole('button', { name: 'Guardar' }).first().click();
    }

    async filterByStatus(statusValue: string) {
        await this.statusFilterSelect.selectOption(statusValue);
    }
}
