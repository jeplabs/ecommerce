import { test, expect } from '../../fixtures/test';
import {
    MOCK_LOGIN_EMAIL,
    MOCK_LOGIN_PASSWORD,
} from '../../../src/test/msw/fixtures/auth';

test.describe('Historia de Usuario: Registro de cliente', () => {
    test('registra un nuevo cliente exitosamente y redirige a /login', async ({
        page,
        registerPage,
    }) => {
        const email = `cliente-${Date.now()}@example.com`;

        await registerPage.registerCustomer({
            nombre: 'María',
            apellido: 'García',
            pais: 'Argentina',
            email,
            password: MOCK_LOGIN_PASSWORD,
            confirmarPassword: MOCK_LOGIN_PASSWORD,
        });

        await expect(page).toHaveURL(/\/login/);
    });

    test('registra un cliente y permite iniciar sesión inmediatamente con sus credenciales', async ({
        page,
        registerPage,
        loginPage,
        profilePage,
    }) => {
        const email = `cliente-${Date.now()}@example.com`;

        await registerPage.registerCustomer({
            nombre: 'Lucía',
            apellido: 'Pérez',
            pais: 'Argentina',
            email,
            password: MOCK_LOGIN_PASSWORD,
            confirmarPassword: MOCK_LOGIN_PASSWORD,
        });

        await expect(page).toHaveURL(/\/login/);
        await expect(loginPage.heading).toBeVisible();
        await loginPage.fillForm(email, MOCK_LOGIN_PASSWORD);
        await loginPage.submit();

        await expect(page).toHaveURL(/\/profile/);
        await expect(profilePage.heading).toBeVisible();
    });

    test('rechaza el registro con HTTP 409 si el correo ya está registrado', async ({
        page,
        registerPage,
    }) => {
        await registerPage.registerCustomer({
            nombre: 'Test',
            apellido: 'Usuario',
            pais: 'Argentina',
            email: MOCK_LOGIN_EMAIL,
            password: MOCK_LOGIN_PASSWORD,
            confirmarPassword: MOCK_LOGIN_PASSWORD,
        });

        await expect(page).toHaveURL(/\/register/);
        await expect(page.getByText('El email ya está registrado')).toBeVisible();
    });
});
