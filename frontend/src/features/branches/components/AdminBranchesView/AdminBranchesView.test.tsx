import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { createAppQueryClient } from '@/lib/react-query';
import { setAccessToken } from '@/lib/auth-token-store';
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
});
