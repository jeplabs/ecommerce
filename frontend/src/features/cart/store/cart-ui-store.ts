import { create } from 'zustand';

/**
 * Estado UI y de alta frecuencia del carrito:
 * - Apertura/cierre del drawer (`isCartOpen`).
 * - Cuenta regresiva de expiración (`segundosRestantes`), aislada aquí para que el tick
 *   de 1 segundo solo re-renderice los banners de reserva y no todo el árbol de `CartContext`.
 */
interface CartUiState {
    isCartOpen: boolean;
    segundosRestantes: number | null;
    openCart: () => void;
    closeCart: () => void;
    toggleCart: () => void;
    setSegundosRestantes: (seconds: number | null) => void;
}

export const useCartUiStore = create<CartUiState>((set) => ({
    isCartOpen: false,
    segundosRestantes: null,
    openCart: () => set({ isCartOpen: true }),
    closeCart: () => set({ isCartOpen: false }),
    toggleCart: () => set((s) => ({ isCartOpen: !s.isCartOpen })),
    setSegundosRestantes: (segundosRestantes) => set({ segundosRestantes }),
}));

/** Selector atómico para el temporizador de expiración (re-renderiza solo al cambiar el segundo). */
export function useCartCountdown(): number | null {
    return useCartUiStore((state) => state.segundosRestantes);
}

export const resetCartUiStore = () =>
    useCartUiStore.setState({ isCartOpen: false, segundosRestantes: null });
