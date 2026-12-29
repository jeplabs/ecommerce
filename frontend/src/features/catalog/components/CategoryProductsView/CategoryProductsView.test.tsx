import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { CategoryProductsView } from './CategoryProductsView';
import { mockCategories } from '@/test/msw/fixtures/categories';
import { mockProduct } from '@/test/msw/fixtures/products';

vi.mock('@/features/catalog', async (importOriginal) => {
    const mod = await importOriginal<typeof import('@/features/catalog')>();
    return {
        ...mod,
        useCategorias: () => ({
            arbolCategorias: mockCategories,
        }),
    };
});

vi.mock('../../hooks/useProductosByCategory', () => ({
    useProductosByCategory: () => ({
        productos: [mockProduct],
        facets: undefined,
        loading: false,
        error: null,
        paginaActual: 1,
        setPaginaActual: vi.fn(),
        totalPaginas: 1,
        totalElementos: 1,
    }),
}));

vi.mock('../ProductCatalog/ProductCatalog', () => ({
    ProductCatalog: () => <div data-testid="category-product-catalog">Category Product Catalog Mock</div>,
}));

vi.mock('./PacksCategoryShowcase', () => ({
    PacksCategoryShowcase: () => (
        <div data-testid="packs-category-showcase">Packs Category Showcase Mock</div>
    ),
}));

describe('CategoryProductsView (BPR)', () => {
    it('renderiza título de categoría y grilla de productos', () => {
        render(
            <MemoryRouter>
                <CategoryProductsView slugPath="electronica/audio" segmentos={['electronica', 'audio']} />
            </MemoryRouter>
        );

        expect(screen.getByRole('heading', { level: 1, name: 'Audio' })).toBeInTheDocument();
        expect(screen.getByTestId('category-product-catalog')).toBeInTheDocument();
        expect(screen.queryByTestId('packs-category-showcase')).not.toBeInTheDocument();
    });

    it('en packs-y-kits muestra pestañas segmentadas entre Packs promocionales y Kits de fábrica sin apilarlos', async () => {
        const user = userEvent.setup();

        render(
            <MemoryRouter>
                <CategoryProductsView
                    slugPath="ofertas-y-mas/ofertas/packs-y-kits"
                    segmentos={['ofertas-y-mas', 'ofertas', 'packs-y-kits']}
                />
            </MemoryRouter>
        );

        const packsTab = screen.getByRole('tab', { name: /Packs promocionales/i });
        const kitsTab = screen.getByRole('tab', { name: /Kits de fábrica/i });

        expect(packsTab).toHaveAttribute('aria-selected', 'true');
        expect(kitsTab).toHaveAttribute('aria-selected', 'false');
        expect(screen.getByTestId('packs-category-showcase')).toBeInTheDocument();
        expect(screen.queryByTestId('category-product-catalog')).not.toBeInTheDocument();

        await user.click(kitsTab);

        expect(kitsTab).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByTestId('category-product-catalog')).toBeInTheDocument();
        expect(screen.queryByTestId('packs-category-showcase')).not.toBeInTheDocument();
    });
});
