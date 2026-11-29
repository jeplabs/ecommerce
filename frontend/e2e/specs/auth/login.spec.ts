import { test, expect } from '../../fixtures/test';

test.describe('Historia de Usuario: Inicio de sesión (Login)', () => {
    test('redirige a /login al visitar el perfil sin sesión activa', async ({
        page,
        loginPage,
    }) => {
        await page.goto('/profile');
        await expect(page).toHaveURL(/\/login/);
        await expect(loginPage.heading).toBeVisible();
    });

    test('inicia sesión como cliente y redirige a Mi cuenta (/profile)', async ({
        loginPage,
        profilePage,
    }) => {
        await loginPage.loginAsCustomer();
        await expect(profilePage.heading).toBeVisible();
    });

    test('inicia sesión como administrador y redirige al panel (/admin)', async ({
        page,
        loginPage,
    }) => {
        await loginPage.loginAsAdmin();
        await expect(page.getByRole('heading', { name: /admin/i, level: 1 })).toBeVisible();
    });

    test('muestra mensaje de error al ingresar credenciales inválidas', async ({
        page,
        loginPage,
    }) => {
        await loginPage.login('wrong@example.com', 'bad');

        await expect(page).toHaveURL(/\/login/);
        await expect(page.getByText('Credenciales inválidas')).toBeVisible();
    });
});
