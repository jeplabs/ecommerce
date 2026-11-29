import { test, expect } from '../../fixtures/test';

test.describe('Historia de Usuario: Administración de Productos', () => {
    test('lista el catálogo administrativo y da de alta un nuevo producto con imagen', async ({
        page,
        loginPage,
        adminProductsPage,
    }) => {
        await loginPage.loginAsAdmin();
        await adminProductsPage.goto();

        await expect(page.getByText('Producto de prueba').first()).toBeVisible();

        await adminProductsPage.openCreateProductModal();
        await adminProductsPage.fillAndSubmitNewProduct({
            nombre: 'Teclado E2E',
            sku: 'E2E-KB-001',
            descripcion: 'Teclado inalámbrico para pruebas E2E',
            precio: '89.99',
            stock: '12',
            categoriaId: '1',
            subcategoriaId: '2',
            imagenUrl: 'https://placehold.co/400x400/png',
        });

        await expect(page).toHaveURL(/\/admin\/products$/);
        await expect(page.getByText('Teclado E2E').first()).toBeVisible();
    });
});
