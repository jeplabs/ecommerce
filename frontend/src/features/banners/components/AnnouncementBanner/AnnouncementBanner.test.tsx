import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it } from 'vitest';
import { createAppQueryClient } from '@/lib';
import { server } from '@/test/msw/server';
import { AnnouncementBanner } from './AnnouncementBanner';

function renderAnnouncement() {
    const queryClient = createAppQueryClient();
    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter>
                <AnnouncementBanner />
            </MemoryRouter>
        </QueryClientProvider>
    );
}

describe('AnnouncementBanner', () => {
    beforeEach(() => {
        sessionStorage.clear();
    });

    it('no renderiza nada cuando no hay cintillos vigentes', async () => {
        server.use(
            http.get('*/api/banners', () => HttpResponse.json([]))
        );

        const { container } = renderAnnouncement();

        await waitFor(() => {
            expect(container.firstChild).toBeNull();
        });
    });

    it('renderiza el cintillo vigente, cumple WCAG 2.1 AA y permite ocultarlo persistiendo en sessionStorage', async () => {
        const user = userEvent.setup();
        server.use(
            http.get('*/api/banners', ({ request }) => {
                const url = new URL(request.url);
                if (url.searchParams.get('seccion') !== 'ANUNCIO_CINTILLO') {
                    return HttpResponse.json([]);
                }
                return HttpResponse.json([
                    {
                        id: 401,
                        seccion: 'ANUNCIO_CINTILLO',
                        titulo: 'Envío gratis sobre $50.000',
                        desktopUrl: 'https://cdn.example.com/cintillo-desktop.webp',
                        mobileUrl: 'https://cdn.example.com/cintillo-mobile.webp',
                        linkUrl: '/catalogo?enPromocion=true',
                        orden: 1,
                        activo: true,
                        fechaInicio: null,
                        fechaFin: null,
                        createdAt: '2026-01-01T00:00:00',
                        updatedAt: '2026-01-01T00:00:00',
                    },
                ]);
            })
        );

        const { container } = renderAnnouncement();

        const region = await screen.findByRole('region', { name: 'Anuncio promocional' });
        expect(region).toBeInTheDocument();

        const link = screen.getByRole('link', { name: 'Envío gratis sobre $50.000' });
        expect(link).toHaveAttribute('href', '/catalogo?enPromocion=true');

        const img = screen.getByAltText('Envío gratis sobre $50.000');
        expect(img).toHaveAttribute('src', 'https://cdn.example.com/cintillo-desktop.webp');

        const results = await axe(container);
        expect(results).toHaveNoViolations();

        await user.click(
            screen.getByRole('button', { name: 'Ocultar anuncio: Envío gratis sobre $50.000' })
        );

        expect(screen.queryByRole('region', { name: 'Anuncio promocional' })).not.toBeInTheDocument();
        expect(sessionStorage.getItem('jeplabs_dismissed_announcements')).toBe('[401]');
    });
});
