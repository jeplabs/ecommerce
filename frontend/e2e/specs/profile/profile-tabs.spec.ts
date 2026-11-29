import { test, expect } from '../../fixtures/test';

test.describe('Historia de Usuario: Navegación por Secciones del Perfil', () => {
    test('navega entre las pestañas accesibles de Mi cuenta (Mis datos, Direcciones, Mis pedidos, Favoritos)', async ({
        page,
        loginPage,
        profilePage,
    }) => {
        await loginPage.loginAsCustomer();
        await profilePage.goto();

        await expect(profilePage.heading).toBeVisible();
        await expect(profilePage.tablist).toBeAttached();

        await profilePage.expectActiveTab('Mis datos');
        await expect(profilePage.personalDataSection).toBeVisible();

        await profilePage.selectTab('Direcciones');
        await expect(page).toHaveURL(/\/profile\/direcciones/);
        await expect(
            page.getByRole('heading', { name: 'Mis direcciones', level: 2 })
        ).toBeVisible();
        await expect(page.getByText('Casa')).toBeVisible();

        await profilePage.selectTab('Mis pedidos');
        await expect(page).toHaveURL(/\/profile\/ordenes/);
        await expect(
            page.getByRole('heading', { name: 'Mis pedidos', level: 2 })
        ).toBeVisible();

        await profilePage.selectTab('Favoritos');
        await expect(page).toHaveURL(/\/profile\/favoritos/);
        await expect(
            page.getByRole('heading', { name: 'Mis favoritos', level: 2 })
        ).toBeVisible();
    });
});
