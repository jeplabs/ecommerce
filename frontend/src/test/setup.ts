import '@testing-library/jest-dom/vitest';
import * as axeMatchers from 'vitest-axe/matchers';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect } from 'vitest';

expect.extend(axeMatchers);
configure({ asyncUtilTimeout: 3000 });
import { resetDynamicAuthUsers } from './msw/fixtures/auth-registry';
import { resetDynamicAddresses } from './msw/fixtures/address-registry';
import { resetDynamicCart } from './msw/fixtures/cart-registry';
import { resetDynamicOrders } from './msw/fixtures/orders-registry';
import { resetDynamicProfile } from './msw/fixtures/profile-registry';
import { resetDynamicProducts } from './msw/fixtures/products-registry';
import { resetDynamicFavorites } from './msw/fixtures/favorites-registry';
import { resetDynamicUsers } from './msw/fixtures/users-registry';
import { resetDynamicPromotions } from './msw/fixtures/promotions-registry';
import { resetDynamicPromotionsEngine } from './msw/fixtures/promotions-engine-registry';
import { resetMockOrderIds } from './msw/fixtures/orders';
import { server } from './msw/server';
import { clearAuthTokens } from '@/lib/auth-token-store';
import { resetQueryClientCache } from '@/lib/react-query';
import { resetToastStore } from '@/stores/toast-store';
import { resetCartUiStore } from '@/features/cart/store/cart-ui-store';

beforeAll(() => {
    if (typeof Element.prototype.scrollTo !== 'function') {
        Element.prototype.scrollTo = () => {};
    }
    if (typeof Element.prototype.scrollIntoView !== 'function') {
        Element.prototype.scrollIntoView = () => {};
    }
    if (typeof window.scrollTo !== 'function') {
        window.scrollTo = () => {};
    }
    server.listen({ onUnhandledRequest: 'error' });
    resetDynamicAddresses();
    resetDynamicOrders();
    resetDynamicProfile();
    resetDynamicProducts();
    resetDynamicFavorites();
    resetDynamicUsers();
    resetDynamicPromotions();
    resetDynamicPromotionsEngine();
});

afterEach(() => {
    cleanup();
    server.resetHandlers();
    resetDynamicAuthUsers();
    resetDynamicCart();
    resetDynamicAddresses();
    resetDynamicOrders();
    resetDynamicProfile();
    resetDynamicProducts();
    resetDynamicFavorites();
    resetDynamicUsers();
    resetDynamicPromotions();
    resetDynamicPromotionsEngine();
    resetMockOrderIds();
    clearAuthTokens();
    resetQueryClientCache();
    resetToastStore();
    resetCartUiStore();
    localStorage.clear();
    sessionStorage.clear();
});

afterAll(() => {
    server.close();
});
