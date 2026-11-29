import { expect, type Locator, type Page } from '@playwright/test';

export interface NewAdminProductFormData {
    nombre: string;
    sku: string;
    descripcion: string;
    precio: string;
    stock: string;
    categoriaId: string;
    subcategoriaId: string;
    imagenUrl: string;
}

/**
 * Page Object Model (POM) para Gestión de Productos en Admin (`/admin/products` y `/admin/products/new`).
 * Utiliza `getByRole`, `getByLabel` y `getByPlaceholder`.
 */
export class AdminProductsPage {
    readonly heading: Locator;
    readonly createModalHeading: Locator;
    readonly openNewProductButton: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { name: 'Productos', level: 1 });
        this.createModalHeading = page.getByRole('heading', { name: 'Crear Producto', level: 1 });
        this.openNewProductButton = page.getByRole('button', { name: 'Agregar Producto' });
    }

    async goto() {
        await this.page.goto('/admin/products');
        await expect(this.heading).toBeVisible();
    }

    async openCreateProductModal() {
        await this.openNewProductButton.click();
        await expect(this.page).toHaveURL(/\/admin\/products\/new/);
        await expect(this.createModalHeading).toBeVisible();
    }

    async fillAndSubmitNewProduct(data: NewAdminProductFormData) {
        await this.page.getByLabel('Nombre', { exact: true }).fill(data.nombre);
        await this.page.getByLabel('SKU', { exact: true }).fill(data.sku);
        await this.page.getByLabel('Descripción').fill(data.descripcion);
        await this.page.getByLabel('Precio').fill(data.precio);
        await this.page.getByLabel('Stock').fill(data.stock);
        await this.page.getByLabel('Categoria', { exact: true }).selectOption(data.categoriaId);
        await this.page
            .getByLabel('Subcategoria', { exact: true })
            .selectOption(data.subcategoriaId);

        await this.page
            .getByPlaceholder('https://ejemplo.com/imagen.jpg')
            .fill(data.imagenUrl);
        await this.page.getByRole('button', { name: 'Agregar URL' }).click();

        await this.page.getByRole('button', { name: 'Agregar Producto' }).last().click();
    }
}
