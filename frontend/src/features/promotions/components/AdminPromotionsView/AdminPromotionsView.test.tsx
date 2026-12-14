import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { createAppQueryClient } from '@/lib/react-query';
import { setAccessToken } from '@/lib/auth-token-store';
import { server } from '@/test/msw/server';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { mockDynamicAdminProductsPage } from '@/test/msw/fixtures/products-registry';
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

    it('pagina productos del servidor en el modal y gestiona chips de productos seleccionados', async () => {
        const user = userEvent.setup();

        server.use(
            http.get('*/api/productos/admin', ({ request }) => {
                const url = new URL(request.url);
                const page = Number(url.searchParams.get('page') ?? 0);
                const nombre = url.searchParams.get('nombre') ?? undefined;
                const base = mockDynamicAdminProductsPage({ nombre, page: 0, size: 25 });
                return HttpResponse.json({
                    ...base,
                    number: page,
                    totalPages: 2,
                    totalElements: 40,
                });
            })
        );

        renderPromotionsView();

        await waitFor(() => expect(screen.getByText('Black Friday 2026')).toBeInTheDocument());
        await user.click(screen.getByRole('button', { name: /\+ Nueva Promoción/i }));

        await waitFor(() => expect(screen.getByText('Pág. 1 de 2')).toBeInTheDocument());

        const productCheckbox = await screen.findByLabelText(/Producto de prueba/i);
        await user.click(productCheckbox);

        const removeChipBtn = screen.getByRole('button', { name: 'Quitar Producto de prueba' });
        expect(removeChipBtn).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Siguiente' }));
        await waitFor(() => expect(screen.getByText('Pág. 2 de 2')).toBeInTheDocument());

        // El chip seleccionado sigue visible en la página 2 y permite deseleccionar
        await user.click(screen.getByRole('button', { name: 'Quitar Producto de prueba' }));
        expect(
            screen.queryByRole('button', { name: 'Quitar Producto de prueba' })
        ).not.toBeInTheDocument();
    });

    it('muestra herencia visual y poda categorías hijas, filtra categorías y advierte cuando el descuento queda bajo costo', async () => {
        const user = userEvent.setup();
        renderPromotionsView();

        await waitFor(() => expect(screen.getByText('Black Friday 2026')).toBeInTheDocument());
        await user.click(screen.getByRole('button', { name: /\+ Nueva Promoción/i }));

        // Primero marcar hija "Audio", luego padre "Electrónica": la hija debe podarse y quedar deshabilitada por herencia
        const audioCheckbox = (await screen.findByLabelText(/^Audio/i)) as HTMLInputElement;
        await user.click(audioCheckbox);
        expect(audioCheckbox.checked).toBe(true);

        const electronicaCheckbox = screen.getByLabelText(/^Electrónica$/i) as HTMLInputElement;
        await user.click(electronicaCheckbox);

        expect(screen.getByText('Incluida por Electrónica')).toBeInTheDocument();
        expect(audioCheckbox.disabled).toBe(true);
        expect(screen.getByText('Categorías (1)')).toBeInTheDocument();

        // Buscador de categorías
        const catSearch = screen.getByLabelText('Buscar categorías');
        await user.type(catSearch, 'Audio');
        expect(screen.queryByLabelText(/^Electrónica$/i)).not.toBeInTheDocument();
        await user.clear(catSearch);

        // Descuento alto (80%) dispara alerta de precio bajo costo en productos con precioCosto
        const percentInput = screen.getByLabelText(/Porcentaje de descuento/i);
        await user.clear(percentInput);
        await user.type(percentInput, '80');

        await waitFor(() => {
            expect(screen.getAllByText('⚠ Bajo costo').length).toBeGreaterThanOrEqual(1);
        });
    });
});
