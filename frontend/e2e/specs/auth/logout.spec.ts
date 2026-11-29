import { test, expect } from '../../fixtures/test';

test.describe('Historia de Usuario: Cierre de sesión (Logout)', () => {
    test('cierra sesión como cliente desde la barra de navegación', async ({
        page,
        loginPage,
    }) => {
        await loginPage.loginAsCustomer();
        await loginPage.logout();

        const storedToken = await page.evaluate(() => window.localStorage.getItem('token'));
        expect(storedToken).toBeNull();
    });

    test('cierra sesión como administrador y abandona la ruta protegida /admin', async ({
        page,
        loginPage,
    }) => {
        await loginPage.loginAsAdmin();
        await loginPage.logout();

        await expect(page).not.toHaveURL(/\/admin/);
        const storedToken = await page.evaluate(() => window.localStorage.getItem('token'));
        expect(storedToken).toBeNull();
    });
});
