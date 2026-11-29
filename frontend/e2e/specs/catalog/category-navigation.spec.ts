import { test, expect } from '../../fixtures/test';

test.describe('Historia de Usuario: Navegación por Árbol de Categorías', () => {
    test('muestra exclusivamente los productos pertenecientes a la subcategoría Audio', async ({
        page,
        catalogPage,
    }) => {
        await catalogPage.gotoCategory('electronica/audio');

        await expect(page.getByRole('heading', { name: 'Audio', level: 1 })).toBeVisible();
        await expect(page.getByText('Auriculares Alpha')).toBeVisible();
        await expect(page.getByText('Parlante Zebra')).toBeVisible();
        await expect(page.getByText('Producto de prueba')).toHaveCount(0);
    });
});
