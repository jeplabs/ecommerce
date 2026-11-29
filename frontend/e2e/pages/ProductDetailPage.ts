import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Page Object Model (POM) para la vista de Detalle de Producto (`/producto/:slug`).
 */
export class ProductDetailPage {
    readonly addFavoriteButton: Locator;
    readonly removeFavoriteButton: Locator;
    readonly outOfStockButton: Locator;

    constructor(readonly page: Page) {
        this.addFavoriteButton = page.getByRole('button', { name: 'Añadir a favoritos' });
        this.removeFavoriteButton = page.getByRole('button', { name: 'Quitar de favoritos' });
        this.outOfStockButton = page.getByRole('button', { name: 'Sin Stock' });
    }

    async goto(slug: string) {
        await this.page.goto(`/producto/${slug}`);
    }

    async addToFavorites() {
        await this.addFavoriteButton.click();
        await expect(this.removeFavoriteButton).toHaveAttribute('aria-pressed', 'true');
    }
}
