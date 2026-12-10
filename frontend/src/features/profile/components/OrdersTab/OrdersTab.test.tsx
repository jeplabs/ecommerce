import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppProviders, ProfileProvider } from '@/app/providers';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import {
    MOCK_ORDER_PENDING_ID,
    resetDynamicOrders,
} from '@/test/msw/fixtures/orders-registry';
import OrdersTab from './OrdersTab';

function renderOrdersTab(initialEntry = '/profile/ordenes') {
    function Wrapper({ children }: { children: ReactNode }) {
        return (
            <MemoryRouter initialEntries={[initialEntry]}>
                <AppProviders>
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

    it('lista pedidos, abre el modal de detalle y cancela una orden pendiente', async () => {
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
    });
});
