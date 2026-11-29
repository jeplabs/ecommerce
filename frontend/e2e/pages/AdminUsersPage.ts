import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Page Object Model (POM) para Gestión y Edición de Usuarios en Admin (`/admin/users`).
 * Utiliza `getByRole` y `getByLabel`.
 */
export class AdminUsersPage {
    readonly listHeading: Locator;
    readonly editHeading: Locator;
    readonly roleSelect: Locator;
    readonly saveRoleButton: Locator;

    constructor(readonly page: Page) {
        this.listHeading = page.getByRole('heading', { name: 'Gestión de usuarios', level: 1 });
        this.editHeading = page.getByRole('heading', { name: 'Editar usuario', level: 1 });
        this.roleSelect = page.getByRole('combobox', { name: 'Rol en el sistema' });
        this.saveRoleButton = page.getByRole('button', { name: 'Guardar rol' });
    }

    async goto() {
        await this.page.goto('/admin/users');
        await expect(this.listHeading).toBeVisible();
    }

    async openFirstUserEdit(expectedUserId: number) {
        await this.page.getByRole('button', { name: 'Editar' }).first().click();
        await expect(this.page).toHaveURL(new RegExp(`/admin/users/${expectedUserId}/edit`));
        await expect(this.editHeading).toBeVisible();
    }

    async changeUserRole(newRole: 'ROLE_CUSTOMER' | 'ROLE_ADMIN') {
        await this.roleSelect.selectOption(newRole);
        await this.saveRoleButton.click();
    }
}
