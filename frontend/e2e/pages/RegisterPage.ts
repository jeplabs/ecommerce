import { expect, type Locator, type Page } from '@playwright/test';

export interface RegisterCustomerData {
    nombre: string;
    apellido: string;
    pais: string;
    email: string;
    password: string;
    confirmarPassword: string;
}

/**
 * Page Object Model (POM) para la vista de Registro de Cliente (`/register`).
 * Usa locators orientados al usuario (`getByRole`, `getByLabel`).
 */
export class RegisterPage {
    readonly heading: Locator;
    readonly nombreInput: Locator;
    readonly apellidoInput: Locator;
    readonly paisInput: Locator;
    readonly emailInput: Locator;
    readonly passwordInput: Locator;
    readonly confirmarPasswordInput: Locator;
    readonly submitButton: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { name: 'Registrarse', level: 1 });
        this.nombreInput = page.getByLabel('Nombre', { exact: true });
        this.apellidoInput = page.getByLabel('Apellido', { exact: true });
        this.paisInput = page.getByLabel('País', { exact: true });
        this.emailInput = page.getByLabel('Correo electrónico', { exact: true });
        this.passwordInput = page.getByLabel('Contraseña', { exact: true });
        this.confirmarPasswordInput = page.getByLabel('Confirmar contraseña');
        this.submitButton = page.getByRole('button', { name: 'Registrarse' });
    }

    async goto() {
        await this.page.goto('/register');
        await expect(this.heading).toBeVisible();
    }

    async fillForm(data: RegisterCustomerData) {
        await this.nombreInput.fill(data.nombre);
        await this.apellidoInput.fill(data.apellido);
        await this.paisInput.fill(data.pais);
        await this.emailInput.fill(data.email);
        await this.passwordInput.fill(data.password);
        await this.confirmarPasswordInput.fill(data.confirmarPassword);
    }

    async submit() {
        await this.submitButton.click();
    }

    async registerCustomer(data: RegisterCustomerData) {
        await this.goto();
        await this.fillForm(data);
        await this.submit();
    }
}
