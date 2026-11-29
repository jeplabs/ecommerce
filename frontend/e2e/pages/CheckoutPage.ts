import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Page Object Model (POM) para el flujo de Checkout (`/checkout` y `/checkout/success`).
 */
export class CheckoutPage {
    readonly heading: Locator;
    readonly continueToPaymentButton: Locator;
    readonly confirmOrderButton: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { name: 'Checkout', level: 1 });
        this.continueToPaymentButton = page.getByRole('button', { name: 'Continuar al pago' });
        this.confirmOrderButton = page.getByRole('button', { name: 'Confirmar pedido' });
    }

    async selectShippingOption(label: string, addressAlias = 'Casa') {
        await this.page.locator('label').filter({ hasText: label }).click();
        const dialog = this.page.getByRole('dialog');
        if (await dialog.isVisible()) {
            await dialog.locator('label').filter({ hasText: addressAlias }).click();
            await dialog.getByRole('button', { name: 'Confirmar' }).click();
        }
    }

    async continueToPayment() {
        await expect(this.continueToPaymentButton).toBeEnabled();
        await this.continueToPaymentButton.click();
    }

    async selectPaymentMethod(name: string) {
        await this.page.getByRole('button', { name }).click();
    }

    async confirmOrder() {
        await expect(this.confirmOrderButton).toBeEnabled();
        await this.confirmOrderButton.click();
    }
}
