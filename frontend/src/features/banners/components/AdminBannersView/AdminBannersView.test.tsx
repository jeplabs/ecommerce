import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { createAppQueryClient } from '@/lib/react-query';
import { server } from '@/test/msw/server';
import AdminBannersView from './AdminBannersView';
import { resetDynamicBanners } from '@/test/msw/fixtures/banners-registry';
import { clearAuthTokens, setAccessToken } from '@/lib/auth-token-store';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';

function renderWithProviders(ui: ReactNode, initialEntry = '/admin/banners') {
    const queryClient = createAppQueryClient();
    return render(
        <MemoryRouter initialEntries={[initialEntry]}>
            <AppProviders queryClient={queryClient}>{ui}</AppProviders>
        </MemoryRouter>
    );
}

describe('AdminBannersView', () => {
    beforeEach(() => {
        resetDynamicBanners();
        setAccessToken(mockAdminAuthTokenResponse.token);
        localStorage.setItem('token', mockAdminAuthTokenResponse.token);
        localStorage.setItem('rol', 'ROLE_ADMIN');
    });

    afterEach(() => {
        clearAuthTokens();
    });

    it('renderiza título, estadísticas y los banners de prueba de MSW', async () => {
        renderWithProviders(<AdminBannersView />);

        expect(
            screen.getByRole('heading', { name: /gestión de banners del home/i })
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /\+ nuevo banner/i })).toBeInTheDocument();

        await waitFor(() => {
            expect(screen.getByText('Tecnología de Vanguardia')).toBeInTheDocument();
        });
        expect(screen.getByText('Audio & Auriculares Pro')).toBeInTheDocument();
        expect(screen.getByText(/total de banners:/i)).toBeInTheDocument();
        expect(screen.getByText(/activos en tienda:/i)).toBeInTheDocument();
    });

    it('crea un nuevo banner desde el modal y lo muestra en la tabla', async () => {
        const user = userEvent.setup();
        renderWithProviders(<AdminBannersView />);

        await waitFor(() => {
            expect(screen.getByText('Tecnología de Vanguardia')).toBeInTheDocument();
        });

        await user.click(screen.getByRole('button', { name: /\+ nuevo banner/i }));

        const dialog = screen.getByRole('dialog');
        expect(
            within(dialog).getByRole('heading', { name: /nuevo banner para home/i })
        ).toBeInTheDocument();

        await user.type(
            within(dialog).getByLabelText(/título descriptivo del banner/i),
            'Campaña Invierno 2026'
        );
        await user.type(
            within(dialog).getByLabelText(/imagen para escritorio/i),
            'https://cdn.example.com/invierno-desktop.webp'
        );
        await user.click(within(dialog).getByRole('button', { name: 'Crear banner' }));

        await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });
        expect(await screen.findByText('Campaña Invierno 2026')).toBeInTheDocument();
    });

    it('permite editar un banner existente desde el modal', async () => {
        const user = userEvent.setup();
        renderWithProviders(<AdminBannersView />);

        await waitFor(() => {
            expect(screen.getByText('Tecnología de Vanguardia')).toBeInTheDocument();
        });

        const editButtons = screen.getAllByRole('button', { name: /editar/i });
        await user.click(editButtons[0]!);

        const dialog = screen.getByRole('dialog');
        expect(within(dialog).getByRole('heading', { name: /editar banner/i })).toBeInTheDocument();

        const titleInput = within(dialog).getByLabelText(/título descriptivo del banner/i);
        await user.clear(titleInput);
        await user.type(titleInput, 'Tecnología Actualizada 2026');
        await user.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));

        await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });
        expect(await screen.findByText('Tecnología Actualizada 2026')).toBeInTheDocument();
    });

    it('permite cancelar y luego confirmar la eliminación de un banner', async () => {
        const user = userEvent.setup();
        renderWithProviders(<AdminBannersView />);

        await waitFor(() => {
            expect(screen.getByText('Tecnología de Vanguardia')).toBeInTheDocument();
        });

        // Abrir y cancelar
        const deleteButtons = screen.getAllByRole('button', { name: /eliminar/i });
        await user.click(deleteButtons[0]!);
        expect(screen.getByRole('heading', { name: 'Eliminar banner' })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Cancelar' }));
        expect(screen.queryByRole('heading', { name: 'Eliminar banner' })).not.toBeInTheDocument();

        // Abrir y confirmar eliminación definitiva
        await user.click(screen.getAllByRole('button', { name: /eliminar/i })[0]!);
        await user.click(screen.getByRole('button', { name: 'Eliminar definitivamente' }));

        await waitFor(() => {
            expect(screen.queryByText('Tecnología de Vanguardia')).not.toBeInTheDocument();
        });
    });

    it('muestra alerta de error cuando falla la carga de banners', async () => {
        server.use(
            http.get('*/api/banners/admin', () =>
                HttpResponse.json({ error: 'Error al obtener banners' }, { status: 500 })
            )
        );

        renderWithProviders(<AdminBannersView />);

        await waitFor(() => {
            expect(screen.getByRole('alert')).toBeInTheDocument();
        });
    });

    it('permite cambiar a la pestaña Cintillos de Anuncio y crear un cintillo en esa sección', async () => {
        const user = userEvent.setup();
        renderWithProviders(<AdminBannersView />);

        await waitFor(() => {
            expect(screen.getByText('Tecnología de Vanguardia')).toBeInTheDocument();
        });

        await user.click(screen.getByRole('tab', { name: 'Cintillos de Anuncio' }));
        expect(
            screen.getByRole('tab', { name: 'Cintillos de Anuncio' })
        ).toHaveAttribute('aria-selected', 'true');

        await user.click(screen.getByRole('button', { name: /\+ nuevo banner/i }));

        const dialog = screen.getByRole('dialog');
        expect(
            within(dialog).getByRole('heading', { name: /nuevo cintillo de anuncio/i })
        ).toBeInTheDocument();

        await user.type(
            within(dialog).getByLabelText(/título descriptivo del banner/i),
            'Despacho gratis hoy'
        );
        await user.type(
            within(dialog).getByLabelText(/imagen para escritorio/i),
            'https://cdn.example.com/cintillo.webp'
        );
        await user.click(within(dialog).getByRole('button', { name: 'Crear banner' }));

        await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });
        expect(await screen.findByText('Despacho gratis hoy')).toBeInTheDocument();
    });

    it('inicializa la pestaña activa desde la sub-ruta /admin/banners/grilla', async () => {
        renderWithProviders(<AdminBannersView />, '/admin/banners/grilla');

        expect(screen.getByRole('tab', { name: 'Grilla Promocional' })).toHaveAttribute(
            'aria-selected',
            'true'
        );
        expect(screen.getByRole('tab', { name: 'Carrusel Principal' })).toHaveAttribute(
            'aria-selected',
            'false'
        );
    });
});
