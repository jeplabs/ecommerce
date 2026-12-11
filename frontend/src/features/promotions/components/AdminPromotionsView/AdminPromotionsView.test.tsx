import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { createAppQueryClient } from '@/lib/react-query';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { AdminPromotionsView } from './AdminPromotionsView';

function renderPromotionsView() {
    const queryClient = createAppQueryClient();
    return render(
        <MemoryRouter initialEntries={['/admin/promociones']}>
            <AppProviders queryClient={queryClient}>
                <AdminPromotionsView />
            </AppProviders>
        </MemoryRouter>
    );
}

describe('AdminPromotionsView', () => {
    beforeEach(() => {
        setAccessToken(mockAdminAuthTokenResponse.token);
        localStorage.setItem('rol', 'ROLE_ADMIN');
    });

    it('renderiza el listado de promociones, filtros por estado y cumple WCAG 2.1 AA', async () => {
        const user = userEvent.setup();
        const { container } = renderPromotionsView();

        await waitFor(() => expect(screen.getByText('Black Friday 2026')).toBeInTheDocument());
        expect(screen.getByText('Cyber Monday')).toBeInTheDocument();
        expect(screen.getByText('-15%')).toBeInTheDocument();

        const a11yResults = await axe(container);
        expect(a11yResults).toHaveNoViolations();

        await user.click(screen.getByRole('button', { name: 'Vigentes' }));
        await waitFor(() =>
            expect(screen.queryByText('Cyber Monday')).not.toBeInTheDocument()
        );
        expect(screen.getByText('Black Friday 2026')).toBeInTheDocument();
    });

    it('valida el formulario y permite crear una nueva promoción desde el modal', async () => {
        const user = userEvent.setup();
        renderPromotionsView();

        await waitFor(() => expect(screen.getByText('Black Friday 2026')).toBeInTheDocument());

        await user.click(screen.getByRole('button', { name: /\+ Nueva Promoción/i }));
        expect(screen.getByRole('heading', { name: 'Nueva promoción' })).toBeInTheDocument();

        // Intentar enviar vacío muestra errores de validación
        await user.click(screen.getByRole('button', { name: 'Crear promoción' }));
        expect(
            await screen.findByText(/Selecciona al menos un producto o una categoría/i)
        ).toBeInTheDocument();

        await user.type(screen.getByLabelText(/Nombre de la campaña/i), 'Promo Verano');
        const percentInput = screen.getByLabelText(/Porcentaje de descuento/i);
        await user.clear(percentInput);
        await user.type(percentInput, '25');
        await user.type(screen.getByLabelText(/Fecha y hora de inicio/i), '2026-06-01T00:00');
        await user.type(screen.getByLabelText(/Fecha y hora de fin/i), '2026-06-30T23:59');

        // Seleccionar una categoría del árbol y buscar + seleccionar un producto
        const categoryCheckbox = await screen.findByLabelText(/Electrónica/i);
        await user.click(categoryCheckbox);

        const productSearch = screen.getByLabelText(/Buscar productos/i);
        await user.type(productSearch, 'Producto de prueba');
        const productCheckbox = await screen.findByLabelText(/Producto de prueba/i);
        await user.click(productCheckbox);

        await user.click(screen.getByRole('button', { name: 'Crear promoción' }));

        await waitFor(() => expect(screen.getByText('Promo Verano')).toBeInTheDocument());
        expect(screen.getByText('-25%')).toBeInTheDocument();
    });

    it('permite editar una promoción existente y pausarla desde la tabla', async () => {
        const user = userEvent.setup();
        renderPromotionsView();

        await waitFor(() => expect(screen.getByText('Black Friday 2026')).toBeInTheDocument());

        await user.click(screen.getByRole('button', { name: 'Editar Black Friday 2026' }));
        expect(screen.getByRole('heading', { name: 'Editar promoción' })).toBeInTheDocument();

        const nameInput = screen.getByLabelText(/Nombre de la campaña/i);
        await user.clear(nameInput);
        await user.type(nameInput, 'Black Friday Extendido');

        await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        await waitFor(() => expect(screen.getByText('Black Friday Extendido')).toBeInTheDocument());

        await user.click(screen.getByRole('button', { name: 'Pausar Black Friday Extendido' }));
        await waitFor(() =>
            expect(
                screen.getByRole('button', { name: 'Activar Black Friday Extendido' })
            ).toBeInTheDocument()
        );
    });

    it('permite eliminar una promoción tras confirmar en el diálogo', async () => {
        const user = userEvent.setup();
        renderPromotionsView();

        await waitFor(() => expect(screen.getByText('Cyber Monday')).toBeInTheDocument());

        await user.click(screen.getByRole('button', { name: 'Eliminar Cyber Monday' }));
        expect(screen.getByRole('heading', { name: 'Eliminar promoción' })).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /^Eliminar$/i }));

        await waitFor(() =>
            expect(screen.queryByText('Cyber Monday')).not.toBeInTheDocument()
        );
    });
});
