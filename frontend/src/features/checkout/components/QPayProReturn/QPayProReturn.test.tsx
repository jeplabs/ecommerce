import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { API_URL } from '@/config';
import { setAccessToken } from '@/lib/auth-token-store';
import { mockAuthTokenResponse } from '@/test/msw/fixtures/auth';
import {
    addDynamicOrder,
    findDynamicOrder,
    MOCK_ORDER_PENDING_ID,
} from '@/test/msw/fixtures/orders-registry';
import { server } from '@/test/msw/server';
import { QPayProReturnView } from '../QPayProReturnView';

function renderQPayProReturn(path: string) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <AppProviders>
                <Routes>
                    <Route path="/checkout/qpaypro/retorno" element={<QPayProReturnView />} />
                    <Route path="/checkout/success" element={<div>SUCCESS_OK</div>} />
                    <Route path="/profile/ordenes" element={<div>ORDENES_OK</div>} />
                    <Route path="/checkout" element={<div>CHECKOUT_OK</div>} />
                    <Route path="/login" element={<div>LOGIN_OK</div>} />
                </Routes>
            </AppProviders>
        </MemoryRouter>
    );
}

function seedSession() {
    setAccessToken(mockAuthTokenResponse.token);
    localStorage.setItem('token', mockAuthTokenResponse.token);
    localStorage.setItem('rol', 'ROLE_CUSTOMER');
}

describe('QPayProReturn', () => {
    beforeEach(() => {
        sessionStorage.clear();
    });

    it('muestra error cuando falta la referencia de la orden', async () => {
        seedSession();

        renderQPayProReturn('/checkout/qpaypro/retorno');

        expect(
            await screen.findByText('Error al verificar el pago')
        ).toBeInTheDocument();
        expect(screen.getByText('Falta la referencia de la orden.')).toBeInTheDocument();
    });

    it('procesa el retorno exitoso y navega a /checkout/success cuando la orden está confirmada', async () => {
        seedSession();
        const pending = findDynamicOrder(MOCK_ORDER_PENDING_ID);
        if (pending) {
            addDynamicOrder({
                ...pending,
                estado: 'CONFIRMADA',
            });
        }

        renderQPayProReturn(
            `/checkout/qpaypro/retorno?ordenId=${MOCK_ORDER_PENDING_ID}&status=success`
        );

        expect(
            await screen.findByText('SUCCESS_OK', {}, { timeout: 5000 })
        ).toBeInTheDocument();
    });

    it('muestra estado rechazado cuando la orden está CANCELADA', async () => {
        seedSession();
        const pending = findDynamicOrder(MOCK_ORDER_PENDING_ID);
        if (pending) {
            addDynamicOrder({
                ...pending,
                estado: 'CANCELADA',
            });
        }

        renderQPayProReturn(
            `/checkout/qpaypro/retorno?ordenId=${MOCK_ORDER_PENDING_ID}&error=Tarjeta%20declinada`
        );

        expect(await screen.findByText('Pago no aprobado')).toBeInTheDocument();
        expect(screen.getByText('Tarjeta declinada')).toBeInTheDocument();
    });

    it('redirige a /login si obtenerOrden devuelve 401 y muestra error si devuelve 500', async () => {
        seedSession();

        server.use(
            http.get(`${API_URL}/api/ordenes/${MOCK_ORDER_PENDING_ID}`, () =>
                HttpResponse.json({ mensaje: 'No autorizado' }, { status: 401 })
            )
        );

        const { unmount } = renderQPayProReturn(
            `/checkout/qpaypro/retorno?ordenId=${MOCK_ORDER_PENDING_ID}`
        );

        expect(await screen.findByText('LOGIN_OK')).toBeInTheDocument();
        unmount();

        seedSession();
        server.use(
            http.get(`${API_URL}/api/ordenes/${MOCK_ORDER_PENDING_ID}`, () =>
                HttpResponse.json({ mensaje: 'Fallo interno' }, { status: 500 })
            )
        );

        renderQPayProReturn(`/checkout/qpaypro/retorno?ordenId=${MOCK_ORDER_PENDING_ID}`);
        expect(await screen.findByText('Error al verificar el pago')).toBeInTheDocument();
    });

    it('permite reintentar el pago con QPayPro o manejar error al reintentar', async () => {
        seedSession();
        const locationAssignSpy = vi.fn();
        vi.stubGlobal('location', { ...window.location, assign: locationAssignSpy });

        renderQPayProReturn(
            `/checkout/qpaypro/retorno?ordenId=${MOCK_ORDER_PENDING_ID}&status=failure`
        );

        const retryBtn = await screen.findByRole('button', {
            name: /Intentar pagar nuevamente con QPayPro/i,
        });

        // Primero probamos error al iniciar QPayPro
        server.use(
            http.post(`${API_URL}/api/pagos/qpaypro/${MOCK_ORDER_PENDING_ID}/iniciar`, () =>
                HttpResponse.json({ mensaje: 'Pasarela no disponible' }, { status: 502 })
            )
        );

        fireEvent.click(retryBtn);
        expect(await screen.findByText('Pasarela no disponible')).toBeInTheDocument();

        // Ahora reintento exitoso
        server.resetHandlers();
        fireEvent.click(
            screen.getByRole('button', { name: /Intentar pagar nuevamente con QPayPro/i })
        );

        await waitFor(() => {
            expect(
                screen.getByText(/Redirigiendo al sitio seguro de QPayPro/i)
            ).toBeInTheDocument();
        });

        vi.unstubAllGlobals();
    });

    it('permite cambiar método de pago a transferencia bancaria desde la pantalla de recuperación', async () => {
        seedSession();
        server.use(
            http.patch(`${API_URL}/api/ordenes/${MOCK_ORDER_PENDING_ID}/metodo-pago`, () => {
                const pending = findDynamicOrder(MOCK_ORDER_PENDING_ID)!;
                return HttpResponse.json({
                    ...pending,
                    metodoPago: 'TRANSFERENCIA',
                });
            })
        );

        renderQPayProReturn(
            `/checkout/qpaypro/retorno?ordenId=${MOCK_ORDER_PENDING_ID}&status=failure`
        );

        const transferBtn = await screen.findByRole('button', {
            name: /Pagar con transferencia bancaria/i,
        });
        fireEvent.click(transferBtn);

        expect(await screen.findByText('SUCCESS_OK')).toBeInTheDocument();
    });

    it('permite modificar el pedido (cancela orden, restaura ítems al carrito y navega a /checkout)', async () => {
        seedSession();

        renderQPayProReturn(
            `/checkout/qpaypro/retorno?ordenId=${MOCK_ORDER_PENDING_ID}&status=failure`
        );

        const modifyBtn = await screen.findByRole('button', {
            name: /Modificar pedido/i,
        });
        fireEvent.click(modifyBtn);

        expect(await screen.findByText('CHECKOUT_OK')).toBeInTheDocument();
    });

    it('permite cancelar el pedido desde recuperación y navegar a /profile/ordenes', async () => {
        seedSession();

        renderQPayProReturn(
            `/checkout/qpaypro/retorno?ordenId=${MOCK_ORDER_PENDING_ID}&status=failure`
        );

        const cancelBtn = await screen.findByRole('button', {
            name: 'Cancelar pedido',
        });
        fireEvent.click(cancelBtn);

        expect(await screen.findByText('ORDENES_OK')).toBeInTheDocument();
    });
});
