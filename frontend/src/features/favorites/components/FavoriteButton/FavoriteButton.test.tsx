import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockProduct } from '@/test/msw/fixtures/products';
import { FavoriteButton } from './FavoriteButton';

const mockNavigate = vi.fn();
const mockShowSuccess = vi.fn();
const mockShowError = vi.fn();
const mockToggleFavorite = vi.fn();
let mockIsFav = false;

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

vi.mock('@/stores', () => ({
    useToast: () => ({
        showSuccess: mockShowSuccess,
        showError: mockShowError,
    }),
}));

vi.mock('../../hooks/useFavorites', () => ({
    useIsProductFavorite: () => mockIsFav,
    useToggleFavorite: () => mockToggleFavorite,
}));

describe('FavoriteButton', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockIsFav = false;
        mockUseAuth.mockReturnValue({
            isAuthenticated: true,
            userRol: 'ROLE_CUSTOMER',
        });
    });

    it('no renderiza nada cuando el usuario es ROLE_ADMIN', () => {
        mockUseAuth.mockReturnValue({
            isAuthenticated: true,
            userRol: 'ROLE_ADMIN',
        });

        const { container } = render(
            <MemoryRouter>
                <FavoriteButton product={mockProduct} />
            </MemoryRouter>
        );

        expect(container.firstChild).toBeNull();
    });

    it('redirige a /login si el usuario no está autenticado', async () => {
        const user = userEvent.setup();
        mockUseAuth.mockReturnValue({
            isAuthenticated: false,
            userRol: null,
        });

        render(
            <MemoryRouter>
                <FavoriteButton product={mockProduct} />
            </MemoryRouter>
        );

        await user.click(screen.getByRole('button', { name: 'Añadir a favoritos' }));

        expect(mockNavigate).toHaveBeenCalledWith('/login');
        expect(mockToggleFavorite).not.toHaveBeenCalled();
    });

    it('agrega y quita de favoritos mostrando los toasts correspondientes', async () => {
        const user = userEvent.setup();
        mockToggleFavorite
            .mockResolvedValueOnce({ success: true, added: true })
            .mockResolvedValueOnce({ success: true, added: false })
            .mockResolvedValueOnce({ success: false, error: 'Error de red' });

        render(
            <MemoryRouter>
                <FavoriteButton product={mockProduct} />
            </MemoryRouter>
        );

        const btn = screen.getByRole('button', { name: 'Añadir a favoritos' });

        await user.click(btn);
        await waitFor(() => {
            expect(mockShowSuccess).toHaveBeenCalledWith(`${mockProduct.nombre} agregado a favoritos`);
        });

        await user.click(btn);
        await waitFor(() => {
            expect(mockShowError).toHaveBeenCalledWith(`${mockProduct.nombre} eliminado de favoritos`);
        });

        await user.click(btn);
        await waitFor(() => {
            expect(mockShowError).toHaveBeenCalledWith('Error de red');
        });
    });
});
