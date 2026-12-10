import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import { createQueryWrapper } from '@/test/utils/createQueryWrapper';
import { ProductCard } from './ProductCard';
import { mockProduct } from '@/test/msw/fixtures/products';

vi.mock('@/app/providers', () => ({
    useAuth: () => ({ isAuthenticated: true, userRol: 'ROLE_CUSTOMER' }),
}));

vi.mock('@/app/providers/useAuth', () => ({
    useAuth: () => ({ isAuthenticated: true, userRol: 'ROLE_CUSTOMER' }),
}));

describe('Accesibilidad — ProductCard (Paso 2: Catálogo y Búsqueda)', () => {
    it('cumple con las normas de accesibilidad de axe-core con producto disponible', async () => {
        const { container } = render(
            <MemoryRouter>
                <ProductCard
                    product={mockProduct}
                    imageSrc="/img/laptop.jpg"
                    title="Laptop Pro 16"
                    description="Potente laptop para desarrollo"
                    price={1200}
                    stock={10}
                    onAddToCart={vi.fn()}
                    onAction={vi.fn()}
                    showFavorite={true}
                />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        const results = await axe(container);

        expect(results).toHaveNoViolations();
    });

    it('cumple con las normas de accesibilidad cuando el producto está agotado', async () => {
        const { container } = render(
            <MemoryRouter>
                <ProductCard
                    product={mockProduct}
                    imageSrc="/img/laptop.jpg"
                    title="Laptop Pro 16"
                    description="Potente laptop para desarrollo"
                    price={1200}
                    stock={0}
                    onAddToCart={vi.fn()}
                    onAction={vi.fn()}
                    showFavorite={true}
                />
            </MemoryRouter>,
            { wrapper: createQueryWrapper() }
        );

        const results = await axe(container);

        expect(results).toHaveNoViolations();
    });
});
