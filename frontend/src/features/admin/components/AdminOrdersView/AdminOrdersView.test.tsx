import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { clearAuthTokens, setAccessToken } from '@/lib/auth-token-store';
import { createAppQueryClient } from '@/lib/react-query';
import { server } from '@/test/msw/server';
import { mockAdminAuthTokenResponse } from '@/test/msw/fixtures/auth';
import {
    MOCK_ORDER_PENDING_ID,
    MOCK_ORDER_SHIPPED_ID,
    getDynamicOrdersAdminPage,
    resetDynamicOrders,
} from '@/test/msw/fixtures/orders-registry';
import AdminOrdersView from './AdminOrdersView';

function renderWithProviders(ui: ReactNode) {
    const queryClient = createAppQueryClient();
    return render(
        <MemoryRouter initialEntries={['/admin/orders']}>
            <AppProviders queryClient={queryClient}>{ui}</AppProviders>
        </MemoryRouter>
    );
}

describe('AdminOrdersView', () => {
    beforeEach(() => {
        resetDynamicOrders();
        setAccessToken(mockAdminAuthTokenResponse.token);
        localStorage.setItem('token', mockAdminAuthTokenResponse.token);
        localStorage.setItem('rol', 'ROLE_ADMIN');
    });

    afterEach(() => {
        clearAuthTokens();
    });

    it('carga la lista de pedidos, filtra por estado y permite ver detalle', async () => {
        renderWithProviders(<AdminOrdersView />);

        expect(
            screen.getByRole('heading', { name: 'Historial de pedidos' })
        ).toBeInTheDocument();

        await waitFor(() => {
            expect(
                screen.getByLabelText(`Cambiar estado del pedido ${MOCK_ORDER_PENDING_ID}`)
            ).toBeInTheDocument();
        });
        expect(
            screen.getByLabelText(`Cambiar estado del pedido ${MOCK_ORDER_SHIPPED_ID}`)
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                (_, el) => el?.tagName === 'P' && /pedidos? en total/i.test(el.textContent ?? '')
            )
        ).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Filtrar por estado'), {
            target: { value: 'ENVIADA' },
        });

        await waitFor(() => {
            expect(
                screen.queryByLabelText(`Cambiar estado del pedido ${MOCK_ORDER_PENDING_ID}`)
            ).not.toBeInTheDocument();
        });
        expect(
            screen.getByLabelText(`Cambiar estado del pedido ${MOCK_ORDER_SHIPPED_ID}`)
        ).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Ver detalle' }));

        await waitFor(() => {
            expect(screen.getByRole('dialog')).toBeInTheDocument();
        });
    });

    it('permite cambiar el estado de una orden pendiente y guardarlo', async () => {
        renderWithProviders(<AdminOrdersView />);

        const selectEstado = (await screen.findByLabelText(
            `Cambiar estado del pedido ${MOCK_ORDER_PENDING_ID}`
        )) as HTMLSelectElement;

        fireEvent.change(selectEstado, { target: { value: 'CONFIRMADA' } });
        expect(selectEstado.value).toBe('CONFIRMADA');

        await waitFor(() => {
            const currentRow = screen
                .getByLabelText(`Cambiar estado del pedido ${MOCK_ORDER_PENDING_ID}`)
                .closest('tr');
            expect(within(currentRow!).getByRole('button', { name: 'Guardar' })).not.toBeDisabled();
        });

        const currentRow = screen
            .getByLabelText(`Cambiar estado del pedido ${MOCK_ORDER_PENDING_ID}`)
            .closest('tr');
        fireEvent.click(within(currentRow!).getByRole('button', { name: 'Guardar' }));

        await waitFor(() => {
            expect(
                (
                    screen.getByLabelText(
                        `Cambiar estado del pedido ${MOCK_ORDER_PENDING_ID}`
                    ) as HTMLSelectElement
                ).value
            ).toBe('CONFIRMADA');
        });
    });

    it('solicita confirmación al cancelar un pedido y respeta la respuesta del admin', async () => {
        const user = userEvent.setup();
        const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);

        renderWithProviders(<AdminOrdersView />);

        const selectEstado = (await screen.findByLabelText(
            `Cambiar estado del pedido ${MOCK_ORDER_PENDING_ID}`
        )) as HTMLSelectElement;

        await user.selectOptions(selectEstado, 'CANCELADA');

        const row = selectEstado.closest('tr')!;
        const saveBtn = within(row).getByRole('button', { name: 'Guardar' });

        // Primer intento: admin cancela el diálogo confirm -> sigue habilitado Guardar (no persiste)
        await user.click(saveBtn);
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(saveBtn).not.toBeDisabled();

        // Segundo intento: admin confirma -> se guarda el estado CANCELADA
        await user.click(saveBtn);
        expect(confirmSpy).toHaveBeenCalledTimes(2);

        await waitFor(() => {
            expect(
                within(
                    screen
                        .getByLabelText(`Cambiar estado del pedido ${MOCK_ORDER_PENDING_ID}`)
                        .closest('tr')!
                ).getByRole('button', { name: 'Guardar' })
            ).toBeDisabled();
        });

        confirmSpy.mockRestore();
    });

    it('muestra paginación cuando hay múltiples páginas y permite navegar entre ellas', async () => {
        const user = userEvent.setup();

        server.use(
            http.get('*/api/ordenes/admin', ({ request }) => {
                const url = new URL(request.url);
                const page = Number(url.searchParams.get('page') ?? 0);
                const base = getDynamicOrdersAdminPage(0, 10);
                return HttpResponse.json({
                    ...base,
                    number: page,
                    totalPages: 2,
                    totalElements: 15,
                });
            })
        );

        renderWithProviders(<AdminOrdersView />);

        await waitFor(() => {
            expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
        });

        const prevBtn = screen.getByRole('button', { name: 'Anterior' });
        const nextBtn = screen.getByRole('button', { name: 'Siguiente' });
        expect(prevBtn).toBeDisabled();
        expect(nextBtn).not.toBeDisabled();

        await user.click(nextBtn);
        await waitFor(() => {
            expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
        });

        await user.click(screen.getByRole('button', { name: 'Anterior' }));
        await waitFor(() => {
            expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
        });
    });
});
