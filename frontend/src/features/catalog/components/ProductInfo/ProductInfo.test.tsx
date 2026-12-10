import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryWrapper } from '@/test/utils/createQueryWrapper';
import { mockProduct } from '@/test/msw/fixtures/products';
import { ProductInfo } from './ProductInfo';

const mockNavigate = vi.fn();
const mockShowSuccess = vi.fn();
const mockShowError = vi.fn();
const mockUseAuth = vi.fn(() => ({
    isAuthenticated: true,
    userRol: 'ROLE_CUSTOMER' as string | null,
}));

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('@/app/providers', () => ({
    useAuth: () => mockUseAuth(),
}));

vi.mock('@/app/providers/useAuth', () => ({
    useAuth: () => mockUseAuth(),
}));

vi.mock('@/stores', () => ({
    useToast: () => ({
        showSuccess: mockShowSuccess,
        showError: mockShowError,
    }),
}));

describe('ProductInfo', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseAuth.mockReturnValue({
            isAuthenticated: true,
            userRol: 'ROLE_CUSTOMER',
        });
    });

    it('permite ajustar cantidad y añadir al carrito como cliente autenticado', async () => {
        const user = userEvent.setup();
        const onAddToCart = vi.fn().mockResolvedValue({ success: true });

        render(
            <MemoryRouter>
                <ProductInfo
                    producto={{ ...mockProduct, stock: 5 }}
                    precioFormateado="Q99.99"
                    onAddToCart={onAddToCart}
                />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        await user.click(screen.getByRole('button', { name: 'Aumentar cantidad' }));
        await user.click(screen.getByRole('button', { name: 'Añadir al Carrito' }));

        await waitFor(() => {
            expect(onAddToCart).toHaveBeenCalledWith(mockProduct.id, 2);
            expect(mockShowSuccess).toHaveBeenCalledWith(`${mockProduct.nombre} agregado al carrito`);
        });
        expect(screen.getByRole('button', { name: /favoritos/i })).toBeInTheDocument();
    });

    it('redirige a /login si un usuario no autenticado intenta añadir al carrito', async () => {
        const user = userEvent.setup();
        const onAddToCart = vi.fn();
        mockUseAuth.mockReturnValue({
            isAuthenticated: false,
            userRol: null,
        });

        render(
            <MemoryRouter>
                <ProductInfo
                    producto={{ ...mockProduct, stock: 5 }}
                    precioFormateado="Q99.99"
                    onAddToCart={onAddToCart}
                />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        await user.click(screen.getByRole('button', { name: 'Añadir al Carrito' }));

        expect(mockNavigate).toHaveBeenCalledWith('/login');
        expect(onAddToCart).not.toHaveBeenCalled();
    });

    it('oculta selector de cantidad, Añadir al Carrito y Favoritos para ROLE_ADMIN y muestra atajo al panel Admin', async () => {
        const user = userEvent.setup();
        mockUseAuth.mockReturnValue({
            isAuthenticated: true,
            userRol: 'ROLE_ADMIN',
        });

        render(
            <MemoryRouter>
                <ProductInfo
                    producto={{ ...mockProduct, stock: 5 }}
                    precioFormateado="Q99.99"
                    onAddToCart={vi.fn()}
                />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        expect(screen.queryByRole('button', { name: 'Disminuir cantidad' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Aumentar cantidad' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Añadir al Carrito' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /favoritos/i })).not.toBeInTheDocument();

        const editBtn = screen.getByRole('button', { name: 'Editar producto en panel Admin' });
        expect(editBtn).toBeInTheDocument();

        await user.click(editBtn);
        expect(mockNavigate).toHaveBeenCalledWith(`/admin/products/edit/${mockProduct.id}`);
    });
});
