import { render, screen } from '@testing-library/react';
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { createAppQueryClient } from '@/lib/react-query';
import { mockCatalogProducts } from '@/test/msw/fixtures/products';
import { ProductSlider } from './ProductSlider';

describe('ProductSlider', () => {
    it('no renderiza nada si la lista de productos está vacía', () => {
        const queryClient = createAppQueryClient();
        const { container } = render(
            <MemoryRouter>
                <AppProviders queryClient={queryClient}>
                    <ProductSlider title="Ofertas" products={[]} />
                </AppProviders>
            </MemoryRouter>
        );
        expect(container.querySelector('section')).toBeNull();
        expect(screen.queryByRole('heading', { name: 'Ofertas' })).not.toBeInTheDocument();
    });

    it('renderiza el título, productos y permite desplazarse con los botones de navegación', async () => {
        const queryClient = createAppQueryClient();
        // Los botones de navegación usan hover/media-query CSS (pointer-events: none por defecto en JSDOM)
        const user = userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });
        const onAddToCart = vi.fn();
        const scrollToSpy = vi.spyOn(Element.prototype, 'scrollTo');

        render(
            <MemoryRouter>
                <AppProviders queryClient={queryClient}>
                    <ProductSlider
                        title="Productos destacados"
                        products={mockCatalogProducts}
                        onAddToCart={onAddToCart}
                    />
                </AppProviders>
            </MemoryRouter>
        );

        expect(screen.getByRole('heading', { name: 'Productos destacados' })).toBeInTheDocument();
        expect(screen.getByText(mockCatalogProducts[0]!.nombre)).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Ver siguientes' }));
        await user.click(screen.getByRole('button', { name: 'Ver anteriores' }));
        expect(scrollToSpy).toHaveBeenCalledTimes(2);
        scrollToSpy.mockRestore();
    });
});
