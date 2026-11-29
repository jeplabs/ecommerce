import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Page Object Model (POM) para Catálogo (`/catalogo`) y Categorías (`/categoria/*`).
 */
export class CatalogPage {
    readonly heading: Locator;
    readonly catalogGrid: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { name: /cat[aá]logo/i, level: 1 });
        this.catalogGrid = page.getByLabel('Catálogo de productos');
    }

    async goto(query = '') {
        await this.page.goto(query ? `/catalogo?${query}` : '/catalogo');
    }

    async gotoCategory(path: string) {
        await this.page.goto(`/categoria/${path}`);
    }

    async addProductToCart(productName: string) {
        await this.page
            .getByRole('button', { name: `Agregar ${productName} al carrito` })
            .click();
    }

    async openProductDetailFromCard(productName: string) {
        await this.page
            .getByRole('button', { name: `Ver detalles de ${productName}` })
            .click();
        await expect(this.page).toHaveURL(/\/producto\//);
    }
}
