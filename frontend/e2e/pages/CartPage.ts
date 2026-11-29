import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Page Object Model (POM) para la vista de Carrito (`/cart`).
 */
export class CartPage {
    readonly heading: Locator;
    readonly itemsContainer: Locator;
    readonly proceedToCheckoutButton: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { name: 'Mi Carrito', level: 1 });
        this.itemsContainer = page.getByLabel('Productos en el carrito');
        this.proceedToCheckoutButton = page.getByRole('button', { name: 'Proceder al pago' });
    }

    async goto() {
        await this.page.goto('/cart');
    }

    async increaseQuantity() {
        await this.itemsContainer.getByRole('button', { name: 'Aumentar cantidad' }).click();
    }

    async removeItem() {
        await this.itemsContainer.getByRole('button', { name: 'Eliminar' }).click();
    }

    async proceedToCheckout() {
        await expect(this.proceedToCheckoutButton).toBeVisible();
        await this.proceedToCheckoutButton.click();
    }
}
