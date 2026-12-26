import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CartView from './CartView';

const mockUpdateQuantity = vi.fn();
const mockRemoveFromCart = vi.fn();
const mockClearCart = vi.fn();
const mockApplyCoupon = vi.fn();
const mockRemoveCoupon = vi.fn();
const mockShowSuccess = vi.fn();
const mockShowError = vi.fn();

let mockCartState: Record<string, unknown> = {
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
    couponLoading: false,
    updateQuantity: mockUpdateQuantity,
    removeFromCart: mockRemoveFromCart,
    clearCart: mockClearCart,
    applyCoupon: mockApplyCoupon,
    removeCoupon: mockRemoveCoupon,
    expiracion: null,
    segundosRestantes: null,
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

describe('CartView', () => {
    beforeEach(() => {
        vi.clearAllMocks();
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
            couponLoading: false,
            updateQuantity: mockUpdateQuantity,
            removeFromCart: mockRemoveFromCart,
            clearCart: mockClearCart,
            applyCoupon: mockApplyCoupon,
            removeCoupon: mockRemoveCoupon,
            expiracion: null,
            segundosRestantes: null,
        };
    });

    it('muestra estado vacío cuando no hay productos', () => {
        mockCartState.isEmpty = true;
        mockCartState.items = [];

        render(
            <MemoryRouter>
                <CartView onProceedToCheckout={vi.fn()} />
            </MemoryRouter>
        );

        expect(screen.getByText('Tu carrito está vacío.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Ver productos' })).toHaveAttribute(
            'href',
            '/catalogo'
        );
    });

    it('permite aumentar/disminuir cantidad, eliminar producto, vaciar carrito y proceder al pago', async () => {
        const user = userEvent.setup();
        const onProceed = vi.fn();
        mockUpdateQuantity.mockResolvedValue({ success: true });
        mockRemoveFromCart.mockResolvedValue({ success: true });
        mockClearCart.mockResolvedValue({ success: true });

        render(
            <MemoryRouter>
                <CartView onProceedToCheckout={onProceed} />
            </MemoryRouter>
        );

        await user.click(screen.getByRole('button', { name: 'Aumentar cantidad de Laptop Pro 16' }));
        await waitFor(() => {
            expect(mockUpdateQuantity).toHaveBeenCalledWith(1, 3);
            expect(mockShowSuccess).toHaveBeenCalledWith('Cantidad actualizada');
        });

        await user.click(screen.getByRole('button', { name: 'Disminuir cantidad de Laptop Pro 16' }));
        await waitFor(() => {
            expect(mockUpdateQuantity).toHaveBeenCalledWith(1, 1);
        });

        await user.click(screen.getByRole('button', { name: 'Eliminar Laptop Pro 16 del carrito' }));
        await waitFor(() => {
            expect(mockRemoveFromCart).toHaveBeenCalledWith(1);
            expect(mockShowError).toHaveBeenCalledWith('Producto eliminado del carrito');
        });

        await user.click(screen.getByRole('button', { name: 'Vaciar carrito' }));
        await waitFor(() => {
            expect(mockClearCart).toHaveBeenCalledTimes(1);
            expect(mockShowSuccess).toHaveBeenCalledWith('Carrito limpiado');
        });

        await user.click(screen.getByRole('button', { name: 'Proceder al pago' }));
        expect(onProceed).toHaveBeenCalledTimes(1);
    });

    it('muestra toasts de error cuando fallan updateQuantity, removeFromCart o clearCart', async () => {
        const user = userEvent.setup();
        mockUpdateQuantity.mockResolvedValueOnce({
            success: false,
            error: 'Sin stock suficiente',
        });
        mockRemoveFromCart.mockResolvedValueOnce({
            success: false,
            error: 'No se pudo eliminar',
        });
        mockClearCart.mockResolvedValueOnce({
            success: false,
            error: 'No se pudo limpiar',
        });

        render(
            <MemoryRouter>
                <CartView onProceedToCheckout={vi.fn()} />
            </MemoryRouter>
        );

        await user.click(screen.getByRole('button', { name: 'Aumentar cantidad de Laptop Pro 16' }));
        await waitFor(() => expect(mockShowError).toHaveBeenCalledWith('Sin stock suficiente'));

        await user.click(screen.getByRole('button', { name: 'Eliminar Laptop Pro 16 del carrito' }));
        await waitFor(() => expect(mockShowError).toHaveBeenCalledWith('No se pudo eliminar'));

        await user.click(screen.getByRole('button', { name: 'Vaciar carrito' }));
        await waitFor(() => expect(mockShowError).toHaveBeenCalledWith('No se pudo limpiar'));
    });

    it('muestra barra de envío gratis, desglose de ahorros y permite aplicar o quitar cupón', async () => {
        const user = userEvent.setup();
        mockApplyCoupon.mockResolvedValue({ success: true });
        mockRemoveCoupon.mockResolvedValue({ success: true });

        mockCartState = {
            ...mockCartState,
            subtotalSinDescuentos: 2600,
            descuentoCatalogo: 100,
            descuentoPacks: 50,
            packsAplicados: [
                { packId: 501, nombre: 'Pack Gamer', combosAplicados: 1, montoAhorro: 50 },
            ],
            beneficioAplicado: {
                cuponId: 701,
                codigo: 'BIENVENIDO10',
                nombre: '10% Bienvenida',
                automatico: false,
                tipoBeneficio: 'PORCENTAJE',
                valor: 10,
                montoDescuento: 50,
                otorgaEnvioGratis: false,
                incluyeEnvioExpress: false,
            },
            descuentoCupon: 50,
            tieneEnvioGratisPromocional: false,
            montoFaltanteEnvioGratis: 600,
            cartTotal: 2400,
        };

        render(
            <MemoryRouter>
                <CartView onProceedToCheckout={vi.fn()} />
            </MemoryRouter>
        );

        expect(screen.getByRole('progressbar', { name: 'Progreso para envío gratis' })).toBeInTheDocument();
        expect(screen.getByText(/Te faltan/i)).toBeInTheDocument();
        expect(screen.getByText(/Descuento catálogo/i)).toBeInTheDocument();
        expect(screen.getByText(/Ahorro en packs/i)).toBeInTheDocument();
        expect(screen.getByText(/Pack Gamer/i)).toBeInTheDocument();
        expect(screen.getByText('BIENVENIDO10')).toBeInTheDocument();

        // Quitar cupón manual
        await user.click(screen.getByRole('button', { name: 'Quitar cupón aplicado' }));
        await waitFor(() => expect(mockRemoveCoupon).toHaveBeenCalledTimes(1));

        // Abrir disclosure y aplicar otro cupón
        await user.click(screen.getByText(/Cambiar código de descuento/i));
        await user.type(screen.getByLabelText('Código de descuento'), 'verano15');
        await user.click(screen.getByRole('button', { name: 'Aplicar' }));
        await waitFor(() => expect(mockApplyCoupon).toHaveBeenCalledWith('VERANO15'));

        // Error al aplicar cupón inválido y error al quitar cupón
        mockApplyCoupon.mockResolvedValueOnce({ success: false, error: 'Cupón expirado' });
        await user.type(screen.getByLabelText('Código de descuento'), 'EXPIRADO');
        await user.click(screen.getByRole('button', { name: 'Aplicar' }));
        expect(await screen.findByText('Cupón expirado')).toBeInTheDocument();
        expect(mockShowError).toHaveBeenCalledWith('Cupón expirado');

        mockRemoveCoupon.mockResolvedValueOnce({ success: false, error: 'Error al quitar cupón' });
        await user.click(screen.getByRole('button', { name: 'Quitar cupón aplicado' }));
        await waitFor(() => expect(mockShowError).toHaveBeenCalledWith('Error al quitar cupón'));
    });
});
