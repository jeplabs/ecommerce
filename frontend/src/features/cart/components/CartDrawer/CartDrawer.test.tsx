import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CartDrawer from './CartDrawer';

const mockUpdateQuantity = vi.fn();
const mockRemoveFromCart = vi.fn();
const mockShowError = vi.fn();
const mockNavigate = vi.fn();

let mockIsAuthenticated = true;
let mockCartState = {
    items: [
        {
            id: 1,
            productoId: 10,
            slug: 'laptop-pro',
            name: 'Laptop Pro 16',
            sku: 'LAP-16',
            price: 1200,
            quantity: 2,
            qty: 2,
            subtotal: 2400,
            imageUrl: '/img/laptop.jpg',
            altText: 'Laptop Pro 16',
        },
    ],
    cartTotal: 2400,
    isEmpty: false,
    loading: false,
    updateQuantity: mockUpdateQuantity,
    removeFromCart: mockRemoveFromCart,
    expiracion: null,
    segundosRestantes: null,
};

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('@/app/providers', () => ({
    useAuth: () => ({ isAuthenticated: mockIsAuthenticated }),
    useCart: () => mockCartState,
}));

vi.mock('@/stores', () => ({
    useToast: () => ({
        showError: mockShowError,
    }),
}));

describe('CartDrawer', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockIsAuthenticated = true;
        mockCartState = {
            items: [
                {
                    id: 1,
                    productoId: 10,
                    slug: 'laptop-pro',
                    name: 'Laptop Pro 16',
                    sku: 'LAP-16',
                    price: 1200,
                    quantity: 2,
                    qty: 2,
                    subtotal: 2400,
                    imageUrl: '/img/laptop.jpg',
                    altText: 'Laptop Pro 16',
                },
            ],
            cartTotal: 2400,
            isEmpty: false,
            loading: false,
            updateQuantity: mockUpdateQuantity,
            removeFromCart: mockRemoveFromCart,
            expiracion: null,
            segundosRestantes: null,
        };
    });

    it('no renderiza nada cuando isOpen es false', () => {
        const { container } = render(
            <MemoryRouter>
                <CartDrawer isOpen={false} onClose={vi.fn()} />
            </MemoryRouter>
        );
        expect(container.firstChild).toBeNull();
    });

    it('renderiza estado vacío y cierra con Escape o botón Cerrar', async () => {
        const user = userEvent.setup();
        mockCartState.isEmpty = true;
        mockCartState.items = [];
        const onClose = vi.fn();

        render(
            <MemoryRouter>
                <CartDrawer isOpen={true} onClose={onClose} />
            </MemoryRouter>
        );

        expect(screen.getByText('Tu carrito está vacío')).toBeInTheDocument();

        await user.keyboard('{Escape}');
        expect(onClose).toHaveBeenCalledTimes(1);

        await user.click(screen.getByRole('button', { name: 'Cerrar carrito' }));
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('permite actualizar cantidad, eliminar ítem y navegar a /checkout o /login', async () => {
        const user = userEvent.setup();
        mockUpdateQuantity
            .mockResolvedValueOnce({ success: false, error: 'Stock agotado' })
            .mockResolvedValueOnce({ success: true });
        mockRemoveFromCart.mockResolvedValueOnce({ success: true });
        const onClose = vi.fn();

        const { rerender } = render(
            <MemoryRouter>
                <CartDrawer isOpen={true} onClose={onClose} />
            </MemoryRouter>
        );

        await user.click(screen.getByRole('button', { name: 'Aumentar cantidad de Laptop Pro 16' }));
        await waitFor(() => {
            expect(mockUpdateQuantity).toHaveBeenCalledWith(1, 3);
            expect(mockShowError).toHaveBeenCalledWith('Stock agotado');
        });

        await user.click(screen.getByRole('button', { name: 'Disminuir cantidad de Laptop Pro 16' }));
        expect(mockUpdateQuantity).toHaveBeenCalledWith(1, 1);

        await user.click(screen.getByRole('button', { name: 'Eliminar Laptop Pro 16 del carrito' }));
        await waitFor(() => {
            expect(mockRemoveFromCart).toHaveBeenCalledWith(1);
            expect(mockShowError).toHaveBeenCalledWith('Producto eliminado del carrito');
        });

        // Checkout autenticado
        await user.click(screen.getByRole('button', { name: 'Proceder al Pago' }));
        expect(mockNavigate).toHaveBeenCalledWith('/checkout');

        // Checkout invitado
        mockIsAuthenticated = false;
        rerender(
            <MemoryRouter>
                <CartDrawer isOpen={true} onClose={onClose} />
            </MemoryRouter>
        );
        await user.click(screen.getByRole('button', { name: 'Iniciar Sesión para Comprar' }));
        expect(mockNavigate).toHaveBeenCalledWith('/login', { state: { from: '/checkout' } });
    });
});
