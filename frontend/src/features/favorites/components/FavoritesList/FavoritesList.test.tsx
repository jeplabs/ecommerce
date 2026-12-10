import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockProduct } from '@/test/msw/fixtures/products';
import { FavoritesList } from './FavoritesList';

const mockNavigate = vi.fn();
const mockShowError = vi.fn();
const mockRemoveFavorite = vi.fn();
const mockReloadFavorites = vi.fn().mockResolvedValue(undefined);
const mockSetPage = vi.fn();

let mockFavoritesState = {
    favorites: [
        {
            id: 1,
            productId: mockProduct.id,
            nombre: mockProduct.nombre,
            slug: mockProduct.slug,
            precioVenta: mockProduct.precioVenta,
            imagenUrl: '/img/prod.jpg',
        },
    ],
    removeFavorite: mockRemoveFavorite,
    page: 0,
    setPage: mockSetPage,
    totalPages: 1,
    totalElements: 1,
    reloadFavorites: mockReloadFavorites,
};

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('@/features/favorites', () => ({
    useFavorites: () => mockFavoritesState,
}));

vi.mock('@/features/catalog', () => ({
    useProducts: () => ({ productos: [mockProduct] }),
    getMainProductImageUrl: () => '/img/main.jpg',
}));

vi.mock('@/stores', () => ({
    useToast: () => ({ showError: mockShowError }),
}));

describe('FavoritesList', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockFavoritesState = {
            favorites: [
                {
                    id: 1,
                    productId: mockProduct.id,
                    nombre: mockProduct.nombre,
                    slug: mockProduct.slug,
                    precioVenta: mockProduct.precioVenta,
                    imagenUrl: '/img/prod.jpg',
                },
            ],
            removeFavorite: mockRemoveFavorite,
            page: 0,
            setPage: mockSetPage,
            totalPages: 1,
            totalElements: 1,
            reloadFavorites: mockReloadFavorites,
        };
    });

    it('muestra estado vacío cuando no hay favoritos', () => {
        mockFavoritesState.favorites = [];
        mockFavoritesState.totalElements = 0;

        render(
            <MemoryRouter>
                <FavoritesList />
            </MemoryRouter>
        );

        expect(screen.getByText('Aún no tienes favoritos.')).toBeInTheDocument();
    });

    it('permite navegar al producto y quitar de favoritos', async () => {
        const user = userEvent.setup();
        mockRemoveFavorite.mockResolvedValueOnce(undefined);

        render(
            <MemoryRouter>
                <FavoritesList />
            </MemoryRouter>
        );

        expect(screen.getByText(mockProduct.nombre)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Ver producto' }));
        expect(mockNavigate).toHaveBeenCalledWith(`/producto/${mockProduct.slug}`);

        await user.click(screen.getByRole('button', { name: 'Quitar' }));
        await waitFor(() => {
            expect(mockRemoveFavorite).toHaveBeenCalledWith(mockProduct.id);
            expect(mockShowError).toHaveBeenCalledWith(
                `${mockProduct.nombre} eliminado de favoritos`
            );
        });
    });
});
