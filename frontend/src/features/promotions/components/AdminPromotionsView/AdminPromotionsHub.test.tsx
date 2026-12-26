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

        // Editar, pausar y eliminar la promoción creada
        const editBtns = screen.getAllByRole('button', { name: 'Editar' });
        await user.click(editBtns[0]!);
        expect(
            screen.getByRole('heading', { name: 'Editar Promoción de Medio de Pago' })
        ).toBeInTheDocument();
        const nameInput = screen.getByLabelText(/Nombre de la promoción/i);
        await user.clear(nameInput);
        await user.type(nameInput, '8% Webpay Actualizada');
        await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        await waitFor(() => expect(screen.getByText('8% Webpay Actualizada')).toBeInTheDocument());

        const pauseBtns = screen.getAllByRole('button', { name: 'Pausar' });
        await user.click(pauseBtns[0]!);
        await waitFor(() =>
            expect(screen.getAllByRole('button', { name: 'Activar' }).length).toBeGreaterThan(0)
        );

        const deleteBtns = screen.getAllByRole('button', { name: 'Eliminar' });
        await user.click(deleteBtns[0]!);
        expect(
            screen.getByRole('heading', { name: 'Eliminar promoción de pago' })
        ).toBeInTheDocument();
        const confirmDeleteBtns = screen.getAllByRole('button', { name: 'Eliminar' });
        await user.click(confirmDeleteBtns[confirmDeleteBtns.length - 1]!);
        await waitFor(() =>
            expect(screen.queryByText('8% Webpay Actualizada')).not.toBeInTheDocument()
        );
    });

    it('permite crear, editar, pausar y eliminar un cupón desde el panel de Cupones y Reglas', async () => {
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

        // Editar el primer cupón
        await user.click(screen.getAllByRole('button', { name: 'Editar' })[0]!);
        expect(screen.getByRole('heading', { name: 'Editar Cupón / Regla' })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        await waitFor(() =>
            expect(screen.queryByRole('heading', { name: 'Editar Cupón / Regla' })).not.toBeInTheDocument()
        );

        // Pausar y eliminar el cupón
        await user.click(screen.getAllByRole('button', { name: 'Pausar' })[0]!);
        await waitFor(() =>
            expect(screen.getAllByRole('button', { name: 'Activar' }).length).toBeGreaterThan(0)
        );

        const initialCount = screen.getAllByRole('button', { name: 'Eliminar' }).length;
        await user.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]!);
        expect(screen.getByRole('heading', { name: 'Eliminar cupón / regla' })).toBeInTheDocument();
        const couponConfirmBtns = screen.getAllByRole('button', { name: 'Eliminar' });
        await user.click(couponConfirmBtns[couponConfirmBtns.length - 1]!);
        await waitFor(() =>
            expect(screen.getAllByRole('button', { name: 'Eliminar' }).length).toBe(
                initialCount - 1
            )
        );
    });

    it('permite crear, validar mínimo de unidades, editar, pausar y eliminar un Pack', async () => {
        const user = userEvent.setup();
        renderHub('/admin/promociones/packs');

        expect(await screen.findByText('Pack Pro Gamer')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: '+ Nuevo Pack' }));
        expect(screen.getByRole('heading', { name: 'Nuevo Pack Promocional' })).toBeInTheDocument();

        await user.type(screen.getByLabelText(/Nombre del pack/i), 'Pack Oficina Total');

        // Intentar enviar sin productos muestra alerta de mínimo 2 unidades
        await user.click(screen.getByRole('button', { name: 'Crear pack' }));
        expect(
            await screen.findByText(/Un pack debe incluir al menos 2 unidades totales/i)
        ).toBeInTheDocument();

        // Esperar catálogo del servidor y agregar 2 productos
        const addButtons = await screen.findAllByRole('button', { name: '+ Agregar' });
        await user.click(addButtons[0]!);
        await user.click(addButtons[1]!);

        await user.click(screen.getByRole('button', { name: 'Crear pack' }));
        await waitFor(() => expect(screen.getByText('Pack Oficina Total')).toBeInTheDocument());

        // Editar el primer pack
        await user.click(screen.getAllByRole('button', { name: 'Editar' })[0]!);
        expect(screen.getByRole('heading', { name: 'Editar Pack' })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        await waitFor(() =>
            expect(screen.queryByRole('heading', { name: 'Editar Pack' })).not.toBeInTheDocument()
        );

        // Pausar y eliminar
        await user.click(screen.getAllByRole('button', { name: 'Pausar' })[0]!);
        await waitFor(() =>
            expect(screen.getAllByRole('button', { name: 'Activar' }).length).toBeGreaterThan(0)
        );

        const packsBeforeDelete = screen.getAllByRole('button', { name: 'Eliminar' }).length;
        await user.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]!);
        expect(screen.getByRole('heading', { name: 'Eliminar pack' })).toBeInTheDocument();
        const couponConfirmBtns = screen.getAllByRole('button', { name: 'Eliminar' });
        await user.click(couponConfirmBtns[couponConfirmBtns.length - 1]!);
        await waitFor(() =>
            expect(screen.getAllByRole('button', { name: 'Eliminar' }).length).toBe(
                packsBeforeDelete - 1
            )
        );
    });
});
