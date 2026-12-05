import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ProductCard } from './ProductCard';
import { mockProduct } from '@/test/msw/fixtures/products';
import { useFavoritesStore } from '@/features/favorites';

const mockUseAuth = vi.fn(() => ({
    isAuthenticated: true,
    userRol: 'ROLE_CUSTOMER' as string | null,
}));

vi.mock('@/app/providers', () => ({
    useAuth: () => mockUseAuth(),
}));

describe('ProductCard (BPR)', () => {
    beforeEach(() => {
        mockUseAuth.mockReturnValue({
            isAuthenticated: true,
            userRol: 'ROLE_CUSTOMER',
        });
    });
    it('muestra badge y deshabilita agregar cuando no hay stock', () => {
        const onAddToCart = vi.fn();

        render(
            <ProductCard
                imageSrc="/img.png"
                title="Producto agotado"
                price={50}
                stock={0}
                onAddToCart={onAddToCart}
            />
        );

        expect(screen.getByRole('button', { name: 'Producto agotado agotado' })).toBeDisabled();
        expect(screen.getAllByText('Agotado').length).toBeGreaterThanOrEqual(1);
    });

    it('permite agregar al carrito cuando hay stock', async () => {
        const user = userEvent.setup();
        const onAddToCart = vi.fn();

        render(
            <ProductCard
                imageSrc="/img.png"
                title="Producto disponible"
                price={99}
                stock={5}
                onAddToCart={onAddToCart}
            />
        );

        await user.click(screen.getByRole('button', { name: /agregar producto disponible/i }));
        expect(onAddToCart).toHaveBeenCalledOnce();
    });

    it('renderiza botón de favoritos cuando se proporciona product y showFavorite es true', () => {
        useFavoritesStore.setState({ favoriteIds: new Set([mockProduct.id]) });

        render(
            <MemoryRouter>
                <ProductCard
                    product={mockProduct}
                    imageSrc="/img.png"
                    title={mockProduct.nombre}
                    price={mockProduct.precioVenta}
                    stock={mockProduct.stock}
                    showFavorite={true}
                />
            </MemoryRouter>
        );

        expect(screen.getByRole('button', { name: /quitar de favoritos/i })).toBeInTheDocument();
    });

    it('no renderiza botón de favoritos cuando showFavorite es false', () => {
        render(
            <MemoryRouter>
                <ProductCard
                    product={mockProduct}
                    imageSrc="/img.png"
                    title={mockProduct.nombre}
                    price={mockProduct.precioVenta}
                    stock={mockProduct.stock}
                    showFavorite={false}
                />
            </MemoryRouter>
        );

        expect(screen.queryByRole('button', { name: /favoritos/i })).not.toBeInTheDocument();
    });

    it('oculta botón Agregar y Favoritos para ROLE_ADMIN manteniendo visible Ver producto', () => {
        mockUseAuth.mockReturnValue({
            isAuthenticated: true,
            userRol: 'ROLE_ADMIN',
        });

        render(
            <MemoryRouter>
                <ProductCard
                    product={mockProduct}
                    imageSrc="/img.png"
                    title={mockProduct.nombre}
                    price={mockProduct.precioVenta}
                    stock={mockProduct.stock}
                    onAddToCart={vi.fn()}
                    onAction={vi.fn()}
                    showFavorite={true}
                />
            </MemoryRouter>
        );

        expect(
            screen.getByRole('button', { name: new RegExp(`Ver detalles de ${mockProduct.nombre}`, 'i') })
        ).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /agregar/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /favoritos/i })).not.toBeInTheDocument();
    });
});
