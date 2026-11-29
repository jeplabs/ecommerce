import { test as base, expect } from '@playwright/test';
import { ApiMockController } from './api-mock';
import {
    AdminOrdersPage,
    AdminProductsPage,
    AdminUsersPage,
    CartPage,
    CatalogPage,
    CheckoutPage,
    LoginPage,
    ProductDetailPage,
    ProfilePage,
    RegisterPage,
} from '../pages';

export interface AppFixtures {
    apiMock: ApiMockController;
    loginPage: LoginPage;
    registerPage: RegisterPage;
    catalogPage: CatalogPage;
    productDetailPage: ProductDetailPage;
    cartPage: CartPage;
    checkoutPage: CheckoutPage;
    profilePage: ProfilePage;
    adminProductsPage: AdminProductsPage;
    adminOrdersPage: AdminOrdersPage;
    adminUsersPage: AdminUsersPage;
}

/**
 * Fixture extendida de Playwright 2026:
 * - Configura automáticamente (`auto: true`) los mocks de red respaldados por los registries de MSW (`apiMock`).
 * - Inyecta Page Objects granulares por ruta/vista.
 */
export const test = base.extend<AppFixtures>({
    apiMock: [
        async ({ page }, use) => {
            const controller = new ApiMockController(page);
            await controller.setupRoutes();
            await use(controller);
        },
        { auto: true },
    ],
    loginPage: async ({ page }, use) => {
        await use(new LoginPage(page));
    },
    registerPage: async ({ page }, use) => {
        await use(new RegisterPage(page));
    },
    catalogPage: async ({ page }, use) => {
        await use(new CatalogPage(page));
    },
    productDetailPage: async ({ page }, use) => {
        await use(new ProductDetailPage(page));
    },
    cartPage: async ({ page }, use) => {
        await use(new CartPage(page));
    },
    checkoutPage: async ({ page }, use) => {
        await use(new CheckoutPage(page));
    },
    profilePage: async ({ page }, use) => {
        await use(new ProfilePage(page));
    },
    adminProductsPage: async ({ page }, use) => {
        await use(new AdminProductsPage(page));
    },
    adminOrdersPage: async ({ page }, use) => {
        await use(new AdminOrdersPage(page));
    },
    adminUsersPage: async ({ page }, use) => {
        await use(new AdminUsersPage(page));
    },
});

export { expect };
