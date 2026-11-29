import { test, expect } from '../../fixtures/test';

test.describe('Historia de Usuario: Exploración, Búsqueda y Filtros del Catálogo', () => {
    test('muestra el listado público de productos y badge de agotado', async ({
        page,
        catalogPage,
    }) => {
        await catalogPage.goto();

        await expect(catalogPage.heading).toBeVisible();
        await expect(page.getByText('Producto de prueba')).toBeVisible();
        await expect(page.getByText('Producto agotado')).toBeVisible();
        await expect(page.getByText('Auriculares Alpha')).toBeVisible();
        await expect(page.getByText('Agotado').first()).toBeVisible();
    });

    test('filtra productos por término de búsqueda en query params (?search=)', async ({
        page,
        catalogPage,
    }) => {
        await catalogPage.goto('search=Alpha');

        await expect(page.getByText('Auriculares Alpha')).toBeVisible();
        await expect(page.getByText('Producto de prueba')).toHaveCount(0);
        await expect(page.getByRole('heading', { name: 'Productos (1)', level: 2 })).toBeVisible();
    });

    test('ordena productos por precio descendente desde la URL (?sort=price-desc)', async ({
        catalogPage,
    }) => {
        await catalogPage.goto('sort=price-desc');

        await expect(
            catalogPage.catalogGrid
                .getByRole('article')
                .first()
                .getByRole('heading', { level: 3 })
        ).toContainText('Parlante Zebra');
    });

    test('filtra productos por precio máximo desde la URL (?precioMax=)', async ({
        page,
        catalogPage,
    }) => {
        await catalogPage.goto('precioMax=55');

        await expect(page.getByText('Auriculares Alpha')).toBeVisible();
        await expect(page.getByText('Parlante Zebra')).toHaveCount(0);
        await expect(page.getByRole('heading', { name: 'Productos (1)', level: 2 })).toBeVisible();
    });
});
