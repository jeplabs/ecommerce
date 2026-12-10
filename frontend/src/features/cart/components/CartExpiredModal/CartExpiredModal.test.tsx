import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CartExpiredModal from './CartExpiredModal';

const mockCloseExpiredModal = vi.fn();
const mockRestaurarCart = vi.fn();
const mockShowSuccess = vi.fn();
const mockShowError = vi.fn();

let mockCartState = {
    showExpiredModal: true,
    closeExpiredModal: mockCloseExpiredModal,
    restaurarCart: mockRestaurarCart,
    itemsNoRestaurados: [] as Array<{
        productoId: number;
        nombre: string;
        motivo: string;
        cantidadSolicitada?: number;
        cantidadRestaurada?: number;
    }>,
    loading: false,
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

describe('CartExpiredModal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockCartState = {
            showExpiredModal: true,
            closeExpiredModal: mockCloseExpiredModal,
            restaurarCart: mockRestaurarCart,
            itemsNoRestaurados: [],
            loading: false,
        };
    });

    it('no renderiza nada cuando showExpiredModal es false', () => {
        mockCartState.showExpiredModal = false;
        const { container } = render(<CartExpiredModal />);
        expect(container.firstChild).toBeNull();
    });

    it('renderiza el modal y permite cerrarlo desde el botón X o Continuar sin restaurar', async () => {
        const user = userEvent.setup();
        render(<CartExpiredModal />);

        expect(
            screen.getByRole('heading', { name: 'Tu carrito ha expirado por inactividad' })
        ).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
        expect(mockCloseExpiredModal).toHaveBeenCalledTimes(1);

        await user.click(screen.getByRole('button', { name: 'Continuar sin restaurar' }));
        expect(mockCloseExpiredModal).toHaveBeenCalledTimes(2);
    });

    it('restaura productos exitosamente sin ajustes y muestra toast de éxito', async () => {
        const user = userEvent.setup();
        mockRestaurarCart.mockResolvedValueOnce({
            success: true,
            itemsNoRestaurados: [],
        });

        render(<CartExpiredModal />);

        await user.click(screen.getByRole('button', { name: /Restaurar mis productos/i }));

        await waitFor(() => {
            expect(mockRestaurarCart).toHaveBeenCalledTimes(1);
            expect(mockShowSuccess).toHaveBeenCalledWith(
                'Tus productos han sido restaurados al carrito'
            );
        });
    });

    it('restaura con ajustes de disponibilidad, formatea todos los motivos y maneja error', async () => {
        const user = userEvent.setup();
        mockCartState.itemsNoRestaurados = [
            { productoId: 1, nombre: 'Prod A', motivo: 'SIN_STOCK' },
            {
                productoId: 2,
                nombre: 'Prod B',
                motivo: 'STOCK_PARCIAL',
                cantidadSolicitada: 3,
                cantidadRestaurada: 1,
            },
            { productoId: 3, nombre: 'Prod C', motivo: 'NO_DISPONIBLE' },
            { productoId: 4, nombre: 'Prod D', motivo: 'SIN_PRECIO' },
            { productoId: 5, nombre: 'Prod E', motivo: 'OTRO_MOTIVO' },
        ];

        mockRestaurarCart.mockResolvedValueOnce({
            success: true,
            itemsNoRestaurados: mockCartState.itemsNoRestaurados,
        });

        render(<CartExpiredModal />);

        expect(screen.getByText('Sin stock disponible')).toBeInTheDocument();
        expect(screen.getByText('Stock parcial (se restauraron 1 de 3)')).toBeInTheDocument();
        expect(screen.getByText('Producto no disponible')).toBeInTheDocument();
        expect(screen.getByText('Precio no vigente')).toBeInTheDocument();
        expect(screen.getByText('OTRO_MOTIVO')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /Restaurar mis productos/i }));

        await waitFor(() => {
            expect(mockShowSuccess).toHaveBeenCalledWith(
                'Carrito restaurado con ajustes de disponibilidad'
            );
        });

        // Simular fallo en restauración
        mockRestaurarCart.mockResolvedValueOnce({
            success: false,
            error: 'No se pudo restaurar el carrito',
        });

        await user.click(screen.getByRole('button', { name: /Restaurar mis productos/i }));

        await waitFor(() => {
            expect(mockShowError).toHaveBeenCalledWith('No se pudo restaurar el carrito');
        });
    });
});
