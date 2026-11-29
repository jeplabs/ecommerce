import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { API_URL } from '@/config';
import { server } from '@/test/msw/server';
import ForgotPasswordForm from './ForgotPasswordForm';

describe('ForgotPasswordForm', () => {
    it('envía solicitud de recuperación exitosa y permite volver al login', async () => {
        const user = userEvent.setup();
        const onBack = vi.fn();
        const onSuccess = vi.fn();

        render(<ForgotPasswordForm onBack={onBack} onSuccess={onSuccess} />);

        await user.type(screen.getByLabelText('Correo electrónico'), 'cliente@example.com');
        await user.click(screen.getByRole('button', { name: 'Enviar correo' }));

        expect(await screen.findByText(/Revisa tu bandeja de entrada/i)).toBeInTheDocument();
        expect(onSuccess).toHaveBeenCalledTimes(1);

        await user.click(screen.getByRole('button', { name: 'Volver al login' }));
        expect(onBack).toHaveBeenCalledTimes(1);
    });

    it('muestra error si falla la solicitud y lo limpia al escribir', async () => {
        const user = userEvent.setup();
        server.use(
            http.post(`${API_URL}/api/auth/forgot-password`, () =>
                HttpResponse.json({ mensaje: 'Servicio de correo no disponible' }, { status: 500 })
            )
        );

        render(<ForgotPasswordForm onBack={vi.fn()} />);

        const emailInput = screen.getByLabelText('Correo electrónico');
        await user.type(emailInput, 'cliente@example.com');
        await user.click(screen.getByRole('button', { name: 'Enviar correo' }));

        expect(await screen.findByText('Servicio de correo no disponible')).toBeInTheDocument();

        await user.type(emailInput, 'x');

        await waitFor(() => {
            expect(
                screen.queryByText('Servicio de correo no disponible')
            ).not.toBeInTheDocument();
        });
    });
});
