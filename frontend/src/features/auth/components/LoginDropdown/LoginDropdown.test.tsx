import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { MOCK_LOGIN_EMAIL, MOCK_LOGIN_PASSWORD } from '@/test/msw/fixtures/auth';
import LoginDropdown from './LoginDropdown';

function renderLoginDropdown(onClose = vi.fn()) {
    return render(
        <MemoryRouter>
            <AppProviders>
                <LoginDropdown onClose={onClose} />
            </AppProviders>
        </MemoryRouter>
    );
}

describe('LoginDropdown', () => {
    it('inicia sesión exitosamente y cierra el dropdown', async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();
        renderLoginDropdown(onClose);

        await user.type(screen.getByLabelText('Correo electrónico'), MOCK_LOGIN_EMAIL);
        await user.type(screen.getByLabelText('Contraseña'), MOCK_LOGIN_PASSWORD);
        await user.click(screen.getByRole('button', { name: 'Entrar' }));

        await waitFor(() => {
            expect(onClose).toHaveBeenCalledTimes(1);
        });
    });

    it('muestra error con credenciales inválidas y alterna a ForgotPasswordForm', async () => {
        const user = userEvent.setup();
        renderLoginDropdown();

        await user.type(screen.getByLabelText('Correo electrónico'), 'invalido@example.com');
        await user.type(screen.getByLabelText('Contraseña'), 'bad-pass');
        await user.click(screen.getByRole('button', { name: 'Entrar' }));

        expect(await screen.findByText('Credenciales inválidas')).toBeInTheDocument();

        // Alternar a ForgotPasswordForm; tras un envío exitoso vuelve al formulario de login
        await user.click(screen.getByText('¿Olvidaste tu contraseña?'));
        await user.type(screen.getByLabelText('Correo electrónico'), MOCK_LOGIN_EMAIL);
        await user.click(screen.getByRole('button', { name: 'Enviar correo' }));

        expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    });
});
