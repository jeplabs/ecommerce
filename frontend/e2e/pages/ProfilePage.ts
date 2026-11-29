import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Page Object Model (POM) para el Perfil del Cliente (`/profile/*`).
 */
export class ProfilePage {
    readonly heading: Locator;
    readonly tablist: Locator;
    readonly personalDataSection: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { name: 'Mi cuenta', level: 1 });
        this.tablist = page.getByRole('tablist', { name: 'Secciones del perfil' });
        this.personalDataSection = page.getByLabel('Datos personales');
    }

    async goto(subpath = '') {
        await this.page.goto(subpath ? `/profile/${subpath}` : '/profile');
    }

    async selectTab(name: string) {
        await this.page.getByRole('tab', { name }).click();
    }

    async expectActiveTab(name: string) {
        await expect(this.page.getByRole('tab', { name })).toHaveAttribute(
            'aria-selected',
            'true'
        );
    }
}
