import { beforeEach, describe, expect, it } from 'vitest';
import { resetCartUiStore, useCartUiStore } from './cart-ui-store';

describe('cart-ui-store', () => {
    beforeEach(() => {
        resetCartUiStore();
    });

    it('abre, cierra y alterna el estado del drawer del carrito', () => {
        expect(useCartUiStore.getState().isCartOpen).toBe(false);

        useCartUiStore.getState().openCart();
        expect(useCartUiStore.getState().isCartOpen).toBe(true);

        useCartUiStore.getState().closeCart();
        expect(useCartUiStore.getState().isCartOpen).toBe(false);

        useCartUiStore.getState().toggleCart();
        expect(useCartUiStore.getState().isCartOpen).toBe(true);

        useCartUiStore.getState().toggleCart();
        expect(useCartUiStore.getState().isCartOpen).toBe(false);
    });
});
