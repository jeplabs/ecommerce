import type { ReactNode } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProviders, ProfileProvider } from '@/app/providers';
import { createAppQueryClient } from '@/lib/react-query';
import { clearAuthTokens, setAccessToken } from '@/lib/auth-token-store';
import { server } from '@/test/msw/server';
import { mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import {
    MOCK_ORDER_PENDING_ID,
    getDynamicOrdersPage,
    resetDynamicOrders,
} from '@/test/msw/fixtures/orders-registry';
import OrdersTab from './OrdersTab';

function renderOrdersTab(initialEntry = '/profile/ordenes') {
    const queryClient = createAppQueryClient();
    function Wrapper({ children }: { children: ReactNode }) {
        return (
            <MemoryRouter initialEntries={[initialEntry]}>
                <AppProviders queryClient={queryClient}>
                    <ProfileProvider>
                        <Routes>
                            <Route path="/profile/ordenes" element={children} />
                            <Route path="/profile/ordenes/:id" element={children} />
                        </Routes>
                    </ProfileProvider>
                </AppProviders>
            </MemoryRouter>
        );
    }

    return render(<OrdersTab />, { wrapper: Wrapper });
}

describe('OrdersTab', () => {
    beforeEach(() => {
        resetDynamicOrders();
        setAccessToken(mockAuthTokenResponse.token);
        localStorage.setItem('has_session', '1');
    });

    afterEach(() => {
        clearAuthTokens();
    });

    it('lista pedidos, abre el modal de detalle, cancela una orden pendiente y cierra el modal', async () => {
        const user = userEvent.setup();
        renderOrdersTab();

        expect(await screen.findByText(`#${MOCK_ORDER_PENDING_ID}`)).toBeInTheDocument();

        const detailBtns = screen.getAllByRole('button', { name: 'Ver detalle' });
        await user.click(detailBtns[0]!);

        expect(await screen.findByRole('dialog')).toBeInTheDocument();

        const cancelBtn = screen.getByRole('button', { name: /Cancelar pedido/i });
        await user.click(cancelBtn);

        await waitFor(() => {
            expect(screen.getByText('Pedido cancelado')).toBeInTheDocument();
        });

        await user.click(
            within(screen.getByRole('dialog')).getByRole('button', { name: 'Cerrar detalle' })
        );
        await waitFor(() => {
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });
    });

    it('soporta paginación de pedidos y maneja ruta de detalle inválida', async () => {
        const user = userEvent.setup();

        server.use(
            http.get('*/api/ordenes', ({ request }) => {
                const url = new URL(request.url);
                const page = Number(url.searchParams.get('page') ?? 0);
                const base = getDynamicOrdersPage(0, 10);
                return HttpResponse.json({
                    ...base,
                    number: page,
                    totalPages: 2,
                    totalElements: 15,
                });
            })
        );

        renderOrdersTab('/profile/ordenes/invalido');

        await waitFor(() => {
            expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
        });

        await user.click(screen.getByRole('button', { name: 'Siguiente' }));
        await waitFor(() => {
            expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
        });

        await user.click(screen.getByRole('button', { name: 'Anterior' }));
        await waitFor(() => {
            expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
        });
    });
});
