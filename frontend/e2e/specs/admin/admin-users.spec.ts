import { test, expect } from '../../fixtures/test';
import { mockUserProfile } from '../../../src/test/msw/fixtures/auth';

test.describe('Historia de Usuario: Administración de Usuarios y Roles', () => {
    test('lista usuarios registrados y actualiza el rol de un cliente a Administrador', async ({
        page,
        loginPage,
        adminUsersPage,
    }) => {
        await loginPage.loginAsAdmin();
        await adminUsersPage.goto();

        await expect(page.getByText(mockUserProfile.email)).toBeVisible();
        await expect(page.getByText('Cliente').first()).toBeVisible();

        await adminUsersPage.openFirstUserEdit(mockUserProfile.id);
        await adminUsersPage.changeUserRole('ROLE_ADMIN');

        await expect(adminUsersPage.roleSelect).toHaveValue('ROLE_ADMIN');
    });
});
