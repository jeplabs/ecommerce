import { expect, type Locator, type Page } from '@playwright/test';
import {
    MOCK_ADMIN_EMAIL,
    MOCK_LOGIN_EMAIL,
    MOCK_LOGIN_PASSWORD,
} from '../../src/test/msw/fixtures/auth';

/**
 * Page Object Model (POM) para la vista de Inicio de Sesión (`/login`) y acciones de sesión en Navbar.
 * Utiliza exclusivamente locators semánticos (`getByRole`, `getByLabel`) sin selectores CSS frágiles.
 */
export class LoginPage {
    readonly heading: Locator;
    readonly emailInput: Locator;
    readonly passwordInput: Locator;
    readonly submitButton: Locator;
    readonly logoutButton: Locator;
    readonly navbarLoginButton: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { name: 'Iniciar sesión', level: 1 });
        this.emailInput = page.getByLabel('Correo electrónico', { exact: true });
        this.passwordInput = page.getByLabel('Contraseña', { exact: true });
        this.submitButton = page
            .getByRole('region', { name: 'Iniciar sesión' })
            .getByRole('button', { name: 'Iniciar sesión' });
        this.logoutButton = page.getByRole('button', { name: 'Cerrar sesión' });
        this.navbarLoginButton = page
            .getByRole('navigation')
            .getByRole('button', { name: 'Iniciar sesión' });
    }

    async goto() {
        await this.page.goto('/login');
        await expect(this.heading).toBeVisible();
    }

    async fillForm(email: string, password: string) {
        await this.emailInput.fill(email);
        await this.passwordInput.fill(password);
    }

    async submit() {
        await this.submitButton.click();
    }

    async login(email: string, password: string) {
        await this.goto();
        await this.fillForm(email, password);
        await this.submit();
    }

    async loginAsCustomer() {
        await this.login(MOCK_LOGIN_EMAIL, MOCK_LOGIN_PASSWORD);
        await expect(this.page).toHaveURL(/\/profile/);
    }

    async loginAsAdmin() {
        await this.login(MOCK_ADMIN_EMAIL, MOCK_LOGIN_PASSWORD);
        await expect(this.page).toHaveURL(/\/admin/);
    }

    async logout() {
        await this.logoutButton.click();
        await expect(this.navbarLoginButton).toBeVisible();
    }
}
