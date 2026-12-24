import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/app/providers/useCheckout', () => ({
    useCheckout: vi.fn(),
}));
vi.mock('@/app/providers/useConfig', () => ({
    useConfig: vi.fn(() => ({ isChile: false, isGuatemala: true })),
}));

import { useCheckout } from '@/app/providers/useCheckout';
import { useConfig } from '@/app/providers/useConfig';
import PaymentStep from './PaymentStep';
import { makeCheckoutMock } from '@/test/checkoutMock';
import { mockShippingServices } from '@/test/msw/fixtures/shipping';
import { PAYMENT_METHODS } from '../../types';
import { formatCurrency } from '@/utils/format';

const useCheckoutMock = vi.mocked(useCheckout);
const useConfigMock = vi.mocked(useConfig);

describe('PaymentStep', () => {
    it('muestra el total y los métodos de pago disponibles según país', async () => {
        const user = userEvent.setup();
        const setPaymentMethod = vi.fn();
        useCheckoutMock.mockReturnValue(
            makeCheckoutMock({ orderTotal: 250, setPaymentMethod }) as never
        );
        render(<PaymentStep />);

        expect(screen.getByText(/Total a pagar:/)).toBeInTheDocument();
        expect(screen.getByText(formatCurrency(250))).toBeInTheDocument();
        // En Guatemala se muestra QPayPro y se oculta Webpay Plus:
        expect(screen.getByRole('button', { name: /QPayPro/ })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Webpay Plus/ })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Transferencia bancaria/ })).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /QPayPro/ }));
        expect(setPaymentMethod).toHaveBeenCalledWith(PAYMENT_METHODS.QPAYPRO);

        await user.click(screen.getByRole('button', { name: /Transferencia bancaria/ }));
        expect(setPaymentMethod).toHaveBeenCalledWith(PAYMENT_METHODS.BANK_TRANSFER);
    });

    it('muestra Webpay Plus cuando el país activo es Chile', async () => {
        const user = userEvent.setup();
        const setPaymentMethod = vi.fn();
        useConfigMock.mockReturnValue({ isChile: true, isGuatemala: false } as never);
        useCheckoutMock.mockReturnValue(
            makeCheckoutMock({ orderTotal: 250, setPaymentMethod }) as never
        );
        render(<PaymentStep />);
        expect(screen.getByRole('button', { name: /Webpay Plus/ })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /QPayPro/ })).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Webpay Plus/ }));
        expect(setPaymentMethod).toHaveBeenCalledWith(PAYMENT_METHODS.WEBPAY);
    });

    it('muestra contra entrega y su formulario', async () => {
        const user = userEvent.setup();
        const setPaymentMethod = vi.fn();
        useCheckoutMock.mockReturnValue(
            makeCheckoutMock({ setPaymentMethod }) as never
        );
        render(<PaymentStep />);

        const contra = screen.getByRole('button', { name: /Contra entrega/ });
        expect(contra).toBeInTheDocument();

        await user.click(contra);
        expect(setPaymentMethod).toHaveBeenCalledWith(PAYMENT_METHODS.CONTRA_ENTREGA);

        useCheckoutMock.mockReturnValue(
            makeCheckoutMock({
                paymentMethod: PAYMENT_METHODS.CONTRA_ENTREGA,
                setPaymentMethod,
            }) as never
        );
        render(<PaymentStep />);
        expect(screen.getByText(/El cobro se realiza al entregar el pedido/)).toBeInTheDocument();
    });

    it('oculta contra entrega y muestra la nota para envío express', () => {
        useCheckoutMock.mockReturnValue(
            makeCheckoutMock({
                selectedServicio: mockShippingServices[2],
            }) as never
        );
        render(<PaymentStep />);

        expect(screen.queryByRole('button', { name: /Contra entrega/ })).not.toBeInTheDocument();
        expect(screen.getByText('No aplica para contra entrega')).toBeInTheDocument();
    });

    it('muestra la nota de transferencia bancaria y su formulario', () => {
        useCheckoutMock.mockReturnValue(
            makeCheckoutMock({ paymentMethod: PAYMENT_METHODS.BANK_TRANSFER }) as never
        );
        render(<PaymentStep />);

        expect(screen.getByText(/Con transferencia el pedido queda pendiente/)).toBeInTheDocument();
        expect(screen.getByText(/Transfiere o deposita el monto total/)).toBeInTheDocument();
    });

    it('muestra la nota de redirección de Webpay', () => {
        useCheckoutMock.mockReturnValue(
            makeCheckoutMock({ paymentMethod: PAYMENT_METHODS.WEBPAY }) as never
        );
        render(<PaymentStep />);

        expect(
            screen.getByText(/Serás redirigido al sitio seguro de/)
        ).toBeInTheDocument();
        expect(
            screen.getByText(/Al confirmar serás redirigido al sitio seguro de/)
        ).toBeInTheDocument();
    });

    it('muestra la nota genérica para QPayPro', () => {
        useCheckoutMock.mockReturnValue(
            makeCheckoutMock({ paymentMethod: PAYMENT_METHODS.QPAYPRO }) as never
        );
        render(<PaymentStep />);

        expect(
            screen.getByText(/Al confirmar el pago se te redirigirá al sitio de QPayPro/i)
        ).toBeInTheDocument();
    });

    it('muestra badge de descuento y banner informativo cuando el método de pago tiene promoción activa', () => {
        useCheckoutMock.mockReturnValue(
            makeCheckoutMock({
                paymentMethod: PAYMENT_METHODS.BANK_TRANSFER,
                paymentPromotions: [
                    {
                        id: 801,
                        nombre: '5% Transferencia Bancaria',
                        descripcion: null,
                        metodoPagoCodigo: 'TRANSFERENCIA',
                        porcentajeDescuento: 5,
                        montoMinimoCompra: null,
                        montoMaximoDescuento: 15000,
                        fechaInicio: '2026-01-01T00:00:00',
                        fechaFin: '2026-12-31T23:59:59',
                        activa: true,
                        estadoVigencia: 'VIGENTE',
                        creadoAt: '2026-01-01T00:00:00',
                    },
                ],
            }) as never
        );
        render(<PaymentStep />);

        expect(screen.getByText('−5%')).toBeInTheDocument();
        expect(screen.getByText(/5% Transferencia Bancaria: −5% de descuento/i)).toBeInTheDocument();
    });
});
