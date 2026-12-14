import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { createAppQueryClient } from '@/lib';
import { server } from '@/test/msw/server';
import { PromoBannersGrid } from './PromoBannersGrid';

function renderGrid() {
    const queryClient = createAppQueryClient();
    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter>
                <PromoBannersGrid />
            </MemoryRouter>
        </QueryClientProvider>
    );
}

describe('PromoBannersGrid', () => {
    it('no renderiza nada si no hay banners de GRID_PROMO vigentes', async () => {
        server.use(http.get('*/api/banners', () => HttpResponse.json([])));

        const { container } = renderGrid();

        await waitFor(() => {
            expect(container.firstChild).toBeNull();
        });
    });

    it('renderiza banners promocionales con enlaces internos/externos, lazy loading y cumple WCAG 2.1 AA', async () => {
        server.use(
            http.get('*/api/banners', ({ request }) => {
                const url = new URL(request.url);
                if (url.searchParams.get('seccion') !== 'GRID_PROMO') {
                    return HttpResponse.json([]);
                }
                return HttpResponse.json([
                    {
                        id: 501,
                        seccion: 'GRID_PROMO',
                        titulo: 'Semana Gamer',
                        desktopUrl: 'https://cdn.example.com/gamer.webp',
                        mobileUrl: null,
                        linkUrl: '/categoria/gaming',
                        orden: 1,
                        activo: true,
                        fechaInicio: null,
                        fechaFin: null,
                        createdAt: '2026-01-01T00:00:00',
                        updatedAt: '2026-01-01T00:00:00',
                    },
                    {
                        id: 502,
                        seccion: 'GRID_PROMO',
                        titulo: 'Alianza Partner',
                        desktopUrl: 'https://cdn.example.com/partner.webp',
                        mobileUrl: 'https://cdn.example.com/partner-m.webp',
                        linkUrl: 'https://partner.example.com/promo',
                        orden: 2,
                        activo: true,
                        fechaInicio: null,
                        fechaFin: null,
                        createdAt: '2026-01-01T00:00:00',
                        updatedAt: '2026-01-01T00:00:00',
                    },
                ]);
            })
        );

        const { container } = renderGrid();

        const section = await screen.findByRole('region', { name: 'Campañas promocionales' });
        expect(section).toBeInTheDocument();

        const internalLink = screen.getByRole('link', { name: 'Semana Gamer' });
        expect(internalLink).toHaveAttribute('href', '/categoria/gaming');

        const externalLink = screen.getByRole('link', { name: 'Alianza Partner' });
        expect(externalLink).toHaveAttribute('href', 'https://partner.example.com/promo');
        expect(externalLink).toHaveAttribute('rel', 'noopener noreferrer');
        expect(externalLink).toHaveAttribute('target', '_blank');

        expect(screen.getByAltText('Semana Gamer')).toHaveAttribute('loading', 'lazy');

        const results = await axe(container);
        expect(results).toHaveNoViolations();
    });
});
