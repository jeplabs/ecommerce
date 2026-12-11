import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { createAppQueryClient } from '@/lib/react-query';
import { clearAuthTokens, setAccessToken } from '@/lib/auth-token-store';
import { server } from '@/test/msw/server';
import AdminBranchesView from './AdminBranchesView';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { resetDynamicBranches } from '@/test/msw/fixtures/branches-registry';

function renderWithProviders(ui: ReactNode) {
    const queryClient = createAppQueryClient();
    return render(
        <MemoryRouter initialEntries={['/admin/sucursales']}>
            <AppProviders queryClient={queryClient}>{ui}</AppProviders>
        </MemoryRouter>
    );
}

function seedAdminToken() {
    setAccessToken(mockAdminAuthTokenResponse.token);
    localStorage.setItem('rol', 'ROLE_ADMIN');
}

describe('AdminBranchesView', () => {
    beforeEach(() => {
        resetDynamicBranches();
        seedAdminToken();
    });

    afterEach(() => {
        clearAuthTokens();
    });

    it('renderiza el título, estadísticas y la lista de sucursales', async () => {
        renderWithProviders(<AdminBranchesView />);

        expect(screen.getByRole('heading', { name: /Sucursales de retiro/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /\+ Nueva sucursal/i })).toBeInTheDocument();

        await waitFor(() => {
            expect(screen.getByText('Tienda Centro')).toBeInTheDocument();
            expect(screen.getByText('Tienda Zona 10')).toBeInTheDocument();
        });

        expect(screen.getByText(/Total:/i)).toBeInTheDocument();
    });

    it('abre el modal para crear sucursal al pulsar el botón', async () => {
        const user = userEvent.setup();
        renderWithProviders(<AdminBranchesView />);

        await waitFor(() => {
            expect(screen.getByText('Tienda Centro')).toBeInTheDocument();
        });

        const newBtn = screen.getByRole('button', { name: /\+ Nueva sucursal/i });
        await user.click(newBtn);

        expect(screen.getByRole('heading', { name: /Nueva sucursal de retiro/i })).toBeInTheDocument();
        expect(screen.getByLabelText(/Nombre de la sucursal/i)).toBeInTheDocument();

        // Cerrar modal
        const closeBtn = screen.getByRole('button', { name: /Cerrar modal/i });
        await user.click(closeBtn);

        expect(screen.queryByRole('heading', { name: /Nueva sucursal de retiro/i })).not.toBeInTheDocument();
    });

    it('abre el modal en modo edición al pulsar Editar', async () => {
        const user = userEvent.setup();
        renderWithProviders(<AdminBranchesView />);

        await waitFor(() => {
            expect(screen.getByText('Tienda Centro')).toBeInTheDocument();
        });

        const editBtn = screen.getByRole('button', { name: /Editar Tienda Centro/i });
        await user.click(editBtn);

        expect(screen.getByRole('heading', { name: /Editar sucursal/i })).toBeInTheDocument();
        const inputNombre = screen.getByLabelText(/Nombre de la sucursal/i) as HTMLInputElement;
        expect(inputNombre.value).toBe('Tienda Centro');
    });

    it('crea una nueva sucursal desde el modal y la muestra en la lista', async () => {
        const user = userEvent.setup();
        renderWithProviders(<AdminBranchesView />);

        await waitFor(() => {
            expect(screen.getByText('Tienda Centro')).toBeInTheDocument();
        });

        await user.click(screen.getByRole('button', { name: /\+ Nueva sucursal/i }));

        await user.type(screen.getByLabelText(/Nombre de la sucursal/i), 'Sucursal Norte');
        await user.type(screen.getByLabelText(/Dirección física/i), 'Av. Norte 123');
        await user.selectOptions(screen.getByLabelText(/Departamento|Región/i), 'Guatemala');
        await user.selectOptions(
            screen.getByLabelText(/Municipio|Comuna/i),
            'Ciudad de Guatemala'
        );
        await user.type(screen.getByLabelText(/Teléfono de contacto/i), '22223333');
        await user.type(screen.getByLabelText(/Horario de atención/i), 'Lun-Vie 9-18h');

        await user.click(screen.getByRole('button', { name: /Crear sucursal/i }));

        await waitFor(() => {
            expect(screen.getByText('Sucursal Norte')).toBeInTheDocument();
        });
    });

    it('edita una sucursal existente y permite desactivar (con confirm) y reactivar', async () => {
        const user = userEvent.setup();
        const confirmSpy = vi
            .spyOn(window, 'confirm')
            .mockReturnValueOnce(false)
            .mockReturnValueOnce(true);

        renderWithProviders(<AdminBranchesView />);

        await waitFor(() => {
            expect(screen.getByText('Tienda Centro')).toBeInTheDocument();
        });

        // Editar Tienda Centro
        await user.click(screen.getByRole('button', { name: /Editar Tienda Centro/i }));
        const inputNombre = screen.getByLabelText(/Nombre de la sucursal/i);
        await user.clear(inputNombre);
        await user.type(inputNombre, 'Tienda Centro Renovada');
        await user.click(screen.getByRole('button', { name: /Actualizar sucursal/i }));

        await waitFor(() => {
            expect(screen.getByText('Tienda Centro Renovada')).toBeInTheDocument();
        });

        // Desactivar: primero rechaza confirm, luego confirma
        const deactivateBtn = screen.getByRole('button', {
            name: /Desactivar Tienda Centro Renovada/i,
        });
        await user.click(deactivateBtn);
        expect(confirmSpy).toHaveBeenCalledTimes(1);

        await user.click(deactivateBtn);
        expect(confirmSpy).toHaveBeenCalledTimes(2);

        const activateBtn = await screen.findByRole('button', {
            name: /Activar Tienda Centro Renovada/i,
        });
        await user.click(activateBtn);

        await waitFor(() => {
            expect(
                screen.getByRole('button', { name: /Desactivar Tienda Centro Renovada/i })
            ).toBeInTheDocument();
        });

        confirmSpy.mockRestore();
    });

    it('muestra error al fallar creación de sucursal desde la API', async () => {
        const user = userEvent.setup();
        server.use(
            http.post('*/api/sucursales', () =>
                HttpResponse.json({ error: 'Sucursal duplicada' }, { status: 400 })
            )
        );

        renderWithProviders(<AdminBranchesView />);

        await waitFor(() => {
            expect(screen.getByText('Tienda Centro')).toBeInTheDocument();
        });

        await user.click(screen.getByRole('button', { name: /\+ Nueva sucursal/i }));
        await user.type(screen.getByLabelText(/Nombre de la sucursal/i), 'Duplicada');
        await user.type(screen.getByLabelText(/Dirección física/i), 'Calle 1');
        await user.selectOptions(screen.getByLabelText(/Departamento|Región/i), 'Guatemala');
        await user.selectOptions(
            screen.getByLabelText(/Municipio|Comuna/i),
            'Ciudad de Guatemala'
        );
        await user.type(screen.getByLabelText(/Teléfono de contacto/i), '22223333');
        await user.type(screen.getByLabelText(/Horario de atención/i), 'Lun-Vie');
        await user.click(screen.getByRole('button', { name: /Crear sucursal/i }));

        await waitFor(() => {
            expect(screen.getByRole('heading', { name: /Nueva sucursal de retiro/i })).toBeInTheDocument();
        });
    });
});
