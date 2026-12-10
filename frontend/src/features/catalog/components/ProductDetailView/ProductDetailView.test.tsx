import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { mockProduct } from '@/test/msw/fixtures/products';
import { ProductDetailView } from './ProductDetailView';

describe('ProductDetailView', () => {
    it('muestra estado de producto no encontrado y permite volver al inicio', async () => {
        const user = userEvent.setup();
        const onBackHome = vi.fn();

        render(
            <MemoryRouter>
                <AppProviders>
                    <ProductDetailView slug="slug-inexistente-999" onBackHome={onBackHome} />
                </AppProviders>
            </MemoryRouter>
        );

        expect(await screen.findByText(/Producto no encontrado/i)).toBeInTheDocument();

        const backBtn = screen.getByRole('button', { name: /Volver/i });
        await user.click(backBtn);
        expect(onBackHome).toHaveBeenCalledTimes(1);
    });

    it('carga y renderiza la ficha completa del producto por slug', async () => {
        render(
            <MemoryRouter>
                <AppProviders>
                    <ProductDetailView slug={mockProduct.slug} onBackHome={vi.fn()} />
                </AppProviders>
            </MemoryRouter>
        );

        expect(
            await screen.findByRole('heading', { name: mockProduct.nombre })
        ).toBeInTheDocument();
        expect(screen.getByText(`SKU: ${mockProduct.sku}`)).toBeInTheDocument();
    });
});
