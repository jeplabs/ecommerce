import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CheckoutReservationBanner from './CheckoutReservationBanner';
import { CartContext, type CartContextValue } from '@/app/providers/cart-context';
import { useCartUiStore } from '@/features/cart';
import { useToastStore } from '@/stores/toast-store';

function createMockCart(overrides: Partial<CartContextValue> = {}): CartContextValue {
    return {
        items: [
            {
                id: 1,
                productoId: 1,
                slug: 'prod-1',
                sku: 'SKU-1',
                name: 'Prod 1',
                price: 10,
                quantity: 1,
                qty: 1,
                subtotal: 10,
                imageUrl: 'https://example.com/prod.jpg',
                altText: 'Prod 1',
            },
        ],
        loading: false,
        couponLoading: false,
        error: null,
        cartCount: 1,
        cartTotal: 10,
        subtotalSinDescuentos: 10,
        descuentoCatalogo: 0,
        descuentoPacks: 0,
        packsAplicados: [],
        beneficioAplicado: null,
        descuentoCupon: 0,
        tieneEnvioGratisPromocional: false,
        motivoEnvioGratis: null,
        montoFaltanteEnvioGratis: null,
        avisoPromocion: null,
        isEmpty: false,
        expiracion: {
            expiraAt: new Date(Date.now() + 600000).toISOString(),
            segundosRestantes: 600,
            ttlTotalSegundos: 3600,
            avisoSegundosAntes: 600,
            carritoAnteriorExpirado: false,
        },
        showExpiredModal: false,
        closeExpiredModal: vi.fn(),
        itemsNoRestaurados: [],
        addToCart: vi.fn(),
        addPackToCart: vi.fn(),
        applyCoupon: vi.fn(),
        removeCoupon: vi.fn(),
        updateQuantity: vi.fn(),
        removeFromCart: vi.fn(),
        clearCart: vi.fn(),
        renovarCart: vi.fn().mockResolvedValue({ success: true }),
        restaurarCart: vi.fn().mockResolvedValue({ success: true, itemsNoRestaurados: [] }),
        refreshCart: vi.fn(),
        ...overrides,
    };
}

describe('CheckoutReservationBanner', () => {
    it('retorna null si el carrito está vacío o no hay expiración', () => {
        const cart = createMockCart({ isEmpty: true, items: [] });
        const { container } = render(
            <CartContext.Provider value={cart}>
                <CheckoutReservationBanner />
            </CartContext.Provider>
        );
        expect(container.firstChild).toBeNull();
    });

    it('renderiza el tiempo restante en formato mm:ss', () => {
        useCartUiStore.setState({ segundosRestantes: 450 });
        const cart = createMockCart();
        render(
            <CartContext.Provider value={cart}>
                <CheckoutReservationBanner />
            </CartContext.Provider>
        );
        expect(screen.getByText(/07:30/)).toBeInTheDocument();
    });

    it('muestra el botón de extender cuando está en el umbral de advertencia', () => {
        useCartUiStore.setState({ segundosRestantes: 300 });
        const cart = createMockCart();
        render(
            <CartContext.Provider value={cart}>
                <CheckoutReservationBanner />
            </CartContext.Provider>
        );
        expect(screen.getByRole('button', { name: /extender/i })).toBeInTheDocument();
    });

    it('llama a renovarCart y muestra toast de éxito al pulsar extender', async () => {
        useCartUiStore.setState({ segundosRestantes: 300 });
        const cart = createMockCart();
        const showSuccessSpy = vi.spyOn(useToastStore.getState(), 'showSuccess');

        render(
            <CartContext.Provider value={cart}>
                <CheckoutReservationBanner />
            </CartContext.Provider>
        );

        const btn = screen.getByRole('button', { name: /extender/i });
        fireEvent.click(btn);

        await waitFor(() => {
            expect(cart.renovarCart).toHaveBeenCalledTimes(1);
            expect(showSuccessSpy).toHaveBeenCalledWith('Reserva extendida exitosamente');
        });
        showSuccessSpy.mockRestore();
    });
});

