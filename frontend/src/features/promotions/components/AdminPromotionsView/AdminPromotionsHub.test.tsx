import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { AppProviders } from '@/app/providers/AppProviders';
import { createAppQueryClient } from '@/lib/react-query';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import { AdminPromotionsView } from './AdminPromotionsView';

function renderHub(initialPath = '/admin/promociones/catalogo') {
    setAccessToken(mockAdminAuthTokenResponse.token);
    localStorage.setItem('rol', 'ROLE_ADMIN');
    const queryClient = createAppQueryClient();
    return render(
        <MemoryRouter initialEntries={[initialPath]}>
            <AppProviders queryClient={queryClient}>
                <AdminPromotionsView />
            </AppProviders>
        </MemoryRouter>
    );
}

describe('AdminPromotionsView — Hub Unificado (/admin/promociones/*)', () => {
    it('permite navegar entre Catálogo, Packs, Cupones y Medios de Pago y cumple WCAG 2.1 AA', async () => {
        const user = userEvent.setup();
        const { container } = renderHub('/admin/promociones/catalogo');

        expect(screen.getByRole('tab', { name: 'Catálogo' })).toHaveAttribute('aria-selected', 'true');

        // Cambiar a Packs
        await user.click(screen.getByRole('tab', { name: 'Packs y Combos' }));
        expect(await screen.findByText('Pack Pro Gamer')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '+ Nuevo Pack' })).toBeInTheDocument();

        // Cambiar a Cupones
        await user.click(screen.getByRole('tab', { name: 'Cupones y Reglas' }));
        expect(await screen.findByText(/BIENVENIDO10/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '+ Nuevo Cupón / Regla' })).toBeInTheDocument();

        // Cambiar a Medios de Pago
        await user.click(screen.getByRole('tab', { name: 'Medios de Pago' }));
        expect(await screen.findByText('5% OFF pagando con Transferencia')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '+ Nueva Promo de Pago' })).toBeInTheDocument();

        const results = await axe(container);
        expect(results.violations).toHaveLength(0);
    });

    it('permite crear una promoción de medio de pago desde su modal', async () => {
        const user = userEvent.setup();
        renderHub('/admin/promociones/medios-pago');

        await user.click(screen.getByRole('button', { name: '+ Nueva Promo de Pago' }));
        expect(
            screen.getByRole('heading', { name: 'Nueva Promoción de Medio de Pago' })
        ).toBeInTheDocument();

        await user.type(screen.getByLabelText(/Nombre de la promoción/i), '8% Webpay Cyber');
        await user.selectOptions(screen.getByLabelText(/Método de pago/i), 'WEBPAY');
        const pctInput = screen.getByLabelText(/Porcentaje de descuento/i);
        await user.clear(pctInput);
        await user.type(pctInput, '8');

        await user.click(screen.getByRole('button', { name: 'Crear promoción' }));

        await waitFor(() => expect(screen.getByText('8% Webpay Cyber')).toBeInTheDocument());
    });

    it('permite crear un cupón manual desde el modal de Cupones y Reglas', async () => {
        const user = userEvent.setup();
        renderHub('/admin/promociones/cupones');

        await user.click(screen.getByRole('button', { name: '+ Nuevo Cupón / Regla' }));
        expect(
            screen.getByRole('heading', { name: 'Nuevo Cupón o Regla Automática' })
        ).toBeInTheDocument();

        await user.type(screen.getByLabelText(/Código del cupón/i), 'CYBER20');
        await user.type(screen.getByLabelText(/Nombre de la campaña/i), 'Cyber 20% OFF');
        const valInput = screen.getByLabelText(/Porcentaje \(%\)/i);
        await user.clear(valInput);
        await user.type(valInput, '20');

        await user.click(screen.getByRole('button', { name: 'Crear cupón' }));

        await waitFor(() => expect(screen.getByText(/CYBER20/)).toBeInTheDocument());
    });
});
