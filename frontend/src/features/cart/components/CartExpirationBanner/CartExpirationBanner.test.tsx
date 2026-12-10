import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCartUiStore } from '../../store/cart-ui-store';
import CartExpirationBanner from './CartExpirationBanner';

const mockRenovarCart = vi.fn();
const mockShowSuccess = vi.fn();
const mockShowError = vi.fn();

let mockCartState = {
    expiracion: {
        expiraAt: '2026-12-31T23:59:59',
        segundosRestantes: 300,
        ttlTotalSegundos: 1800,
        avisoSegundosAntes: 600,
        carritoAnteriorExpirado: false,
    } as {
        expiraAt: string;
        segundosRestantes: number;
        ttlTotalSegundos: number;
        avisoSegundosAntes: number;
        carritoAnteriorExpirado: boolean;
    } | null,
    renovarCart: mockRenovarCart,
    loading: false,
    isEmpty: false,
};

vi.mock('@/app/providers', () => ({
    useCart: () => mockCartState,
}));

vi.mock('@/stores', () => ({
    useToast: () => ({
        showSuccess: mockShowSuccess,
        showError: mockShowError,
    }),
}));

describe('CartExpirationBanner', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockCartState = {
            expiracion: {
                expiraAt: '2026-12-31T23:59:59',
                segundosRestantes: 300,
                ttlTotalSegundos: 1800,
                avisoSegundosAntes: 600,
                carritoAnteriorExpirado: false,
            },
            renovarCart: mockRenovarCart,
            loading: false,
            isEmpty: false,
        };
        useCartUiStore.setState({ segundosRestantes: 300 });
    });

    it('no renderiza nada si el carrito está vacío o si falta mucho tiempo para el aviso', () => {
        mockCartState.isEmpty = true;
        const { container, rerender } = render(<CartExpirationBanner />);
        expect(container.firstChild).toBeNull();

        mockCartState.isEmpty = false;
        act(() => {
            useCartUiStore.setState({ segundosRestantes: 1200 }); // > 600 avisoSegundosAntes
        });
        rerender(<CartExpirationBanner />);
        expect(container.firstChild).toBeNull();
    });

    it('muestra el temporizador en estado warning y critical, y permite extender el tiempo', async () => {
        const user = userEvent.setup();
        mockRenovarCart.mockResolvedValueOnce({ success: true });

        const { rerender } = render(<CartExpirationBanner />);

        expect(screen.getByText('05:00')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Extender tiempo/i }));

        await waitFor(() => {
            expect(mockRenovarCart).toHaveBeenCalledTimes(1);
            expect(mockShowSuccess).toHaveBeenCalledWith('Tiempo de carrito extendido');
        });

        // Estado crítico (<= 180s) y fallo al renovar
        act(() => {
            useCartUiStore.setState({ segundosRestantes: 95 });
        });
        mockRenovarCart.mockResolvedValueOnce({
            success: false,
            error: 'No se pudo extender el carrito',
        });

        rerender(<CartExpirationBanner />);
        expect(screen.getByText('01:35')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Extender tiempo/i }));

        await waitFor(() => {
            expect(mockShowError).toHaveBeenCalledWith('No se pudo extender el carrito');
        });
    });
});
