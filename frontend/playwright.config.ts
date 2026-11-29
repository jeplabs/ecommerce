import { defineConfig, devices } from '@playwright/test';

/**
 * Configuración oficial de Playwright 2026 para JEPLabs E-Commerce.
 * Incluye soporte multipaís (Guatemala GTQ / Chile CLP) y servidor web integrado con Vite.
 */
export default defineConfig({
    testDir: './e2e/specs',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 2 : undefined,
    reporter: [['list'], ['html', { open: 'never' }]],
    use: {
        baseURL: 'http://localhost:5173',
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        viewport: { width: 1280, height: 720 },
    },
    projects: [
        {
            name: 'e2e-gt',
            testIgnore: /.*multicountry-cl\.spec\.ts/,
            use: {
                ...devices['Desktop Chrome'],
            },
        },
        {
            name: 'e2e-cl',
            testMatch: /.*multicountry-cl\.spec\.ts/,
            use: {
                ...devices['Desktop Chrome'],
            },
        },
    ],
    webServer: {
        command: 'pnpm run dev',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
        timeout: 120 * 1000,
    },
});
