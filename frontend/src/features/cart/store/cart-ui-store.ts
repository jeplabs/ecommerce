import { create } from 'zustand';

/**
 * Estado UI del drawer del carrito (solo apertura/cierre).
 * La lógica de negocio (items, expiración 410 CARRITO_EXPIRADO, restauración)
 * permanece en CartProvider / useCartLogic (invariante 3.2).
 */
interface CartUiState {
    isCartOpen: boolean;
    openCart: () => void;
    closeCart: () => void;
    toggleCart: () => void;
}

export const useCartUiStore = create<CartUiState>((set) => ({
    isCartOpen: false,
    openCart: () => set({ isCartOpen: true }),
    closeCart: () => set({ isCartOpen: false }),
    toggleCart: () => set((s) => ({ isCartOpen: !s.isCartOpen })),
}));

export const resetCartUiStore = () => useCartUiStore.setState({ isCartOpen: false });
